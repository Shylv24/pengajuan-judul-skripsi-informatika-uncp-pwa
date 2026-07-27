import { defineStore } from 'pinia'
import { ref } from 'vue'
import { listDirtyDrafts, markSynced, removeInvalidDrafts, type LocalDraft } from '@/lib/db'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { upsertProposal } from '@/lib/supabase/proposals'
import { isUuid } from '@/lib/uuid'

export const useSyncStore = defineStore('sync', () => {
  const online = ref(navigator.onLine)
  const syncing = ref(false)
  const pendingCount = ref(0)

  async function refreshPending() {
    await removeInvalidDrafts()
    pendingCount.value = (await listDirtyDrafts()).length
  }

  function draftToPayload(d: LocalDraft) {
    return {
      client_id: d.client_id,
      student_id: d.student_id,
      academic_year_id: d.academic_year_id ?? undefined,
      academic_period_id: d.academic_period_id ?? undefined,
      concentration: d.concentration ?? undefined,
      research_theme: d.research_theme,
      research_location: d.research_location,
      proposed_title: d.proposed_title,
      problem_statement: d.problem_statement,
      proposed_solution: d.proposed_solution,
      extra_answers: d.extra_answers ?? {},
      status: d.status,
    }
  }

  // Flush all dirty local drafts to Supabase. Idempotent via client_id upsert.
  async function flush() {
    if (!online.value || syncing.value) return
    syncing.value = true
    try {
      const dirty = await listDirtyDrafts()
      for (const draft of dirty) {
        if (!isUuid(draft.client_id)) continue
        // Only sync drafts bound to the current academic period (otherwise skip).
        if (!draft.academic_period_id || !draft.concentration) continue
        try {
          await upsertProposal(draftToPayload(draft))
          await markSynced(draft.client_id)
        } catch (err) {
          // Leave dirty for the next attempt (e.g. transient network).
          console.warn('Sync failed for draft', draft.client_id, formatSupabaseError(err))
        }
      }
    } finally {
      syncing.value = false
      await refreshPending()
    }
  }

  function setOnline(value: boolean) {
    online.value = value
    if (value) void flush()
  }

  return { online, syncing, pendingCount, refreshPending, flush, setOnline }
})
