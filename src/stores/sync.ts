import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getLocalDraft, listDirtyDrafts, recordDraftSync, saveLocalDraft, type LocalDraft } from '@/lib/db'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { getCurrentAcademicPeriod, getProposalByClientId, writeProposalDraft } from '@/lib/supabase/proposals'
import type { Proposal } from '@/lib/supabase/types'
import { isUuid } from '@/lib/uuid'
import { useAuthStore } from './auth'

export const useSyncStore = defineStore('sync', () => {
  const online = ref(navigator.onLine)
  const syncing = ref(false)
  const pendingCount = ref(0)
  const auth = useAuthStore()
  const writes = new Map<string, Promise<Proposal | null>>()
  const openDrafts = new Set<string>()

  async function refreshPending() {
    const studentId = auth.userId
    const pending = studentId ? await listDirtyDrafts(studentId) : []
    if (auth.userId === studentId) pendingCount.value = pending.length
  }

  async function writeDraft(draft: LocalDraft): Promise<Proposal | null> {
    if (draft.student_id !== auth.userId || !isUuid(draft.client_id)) return null
    if (draft.conflict || !online.value) return null
    if (!draft.dirty) return getProposalByClientId(draft.client_id)
    let { academic_year_id, academic_period_id } = draft
    const { concentration } = draft
    if (!concentration) return null
    if (!academic_year_id || !academic_period_id) {
      const period = await getCurrentAcademicPeriod().catch(() => null)
      if (!period) return null
      academic_year_id = period.academic_year_id
      academic_period_id = period.id
      draft = { ...draft, academic_year_id, academic_period_id }
      await saveLocalDraft(draft).catch(() => {})
    }

    const fields = {
      concentration,
      research_theme: draft.research_theme,
      research_location: draft.research_location,
      proposed_title: draft.proposed_title,
      problem_statement: draft.problem_statement,
      proposed_solution: draft.proposed_solution,
      extra_answers: draft.extra_answers ?? {},
    }
    const identity = {
      client_id: draft.client_id,
      student_id: draft.student_id,
      academic_year_id,
      academic_period_id,
    }
    let saved = await writeProposalDraft(fields, identity, draft.server_version)
    if (!saved) {
      const current = await getProposalByClientId(draft.client_id)
      // A retry after a lost response can find the intended content already persisted.
      const { extra_answers, ...coreFields } = fields
      if (current && ['draft', 'revision_required'].includes(current.status) &&
        current.student_id === identity.student_id && current.academic_period_id === academic_period_id &&
        Object.entries(coreFields).every(([key, value]) => current[key as keyof typeof coreFields] === value)) {
        const actualAnswers = current.extra_answers ?? {}
        const expectedAnswers = Object.entries(extra_answers)
        if (Object.keys(actualAnswers).length === expectedAnswers.length &&
          expectedAnswers.every(([key, value]) => actualAnswers[key] === value)) saved = current
      }
    }
    await recordDraftSync(draft, saved)
    return saved
  }

  async function syncDraft(clientId: string): Promise<Proposal | null> {
    const precedingWrite = writes.get(clientId)
    const write = (async () => {
      await precedingWrite?.catch(() => null)
      const latest = await getLocalDraft(clientId)
      return latest ? writeDraft(latest) : null
    })()
    writes.set(clientId, write)
    try {
      return await write
    } finally {
      if (writes.get(clientId) === write) writes.delete(clientId)
    }
  }

  function openDraft(clientId: string) {
    openDrafts.add(clientId)
  }

  function closeDraft(clientId: string) {
    openDrafts.delete(clientId)
    if (online.value) void flush()
  }

  async function flush() {
    const studentId = auth.userId
    if (!online.value || syncing.value || !studentId) return
    syncing.value = true
    try {
      const dirty = await listDirtyDrafts(studentId)
      dirty.sort((a, b) => String(a.updated_at ?? '').localeCompare(String(b.updated_at ?? '')))
      const CONCURRENCY = 4
      let cursor = 0
      while (cursor < dirty.length) {
        const batch = dirty.slice(cursor, cursor + CONCURRENCY)
        cursor += CONCURRENCY
        await Promise.allSettled(
          batch.map(async (draft) => {
            if (openDrafts.has(draft.client_id)) return
            try {
              await syncDraft(draft.client_id)
            } catch (err) {
              // Leave dirty for the next attempt (e.g. transient network).
              console.warn('Sync failed for draft', draft.client_id, formatSupabaseError(err))
            }
          }),
        )
      }
    } catch (error) {
      console.warn('Draft queue could not be read:', formatSupabaseError(error))
    } finally {
      syncing.value = false
      await refreshPending().catch(() => {})
    }
  }

  function setOnline(value: boolean) {
    online.value = value
    if (value) void flush()
  }

  return { online, syncing, pendingCount, refreshPending, syncDraft, openDraft, closeDraft, flush, setOnline }
})
