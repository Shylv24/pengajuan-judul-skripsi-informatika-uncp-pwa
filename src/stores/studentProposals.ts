import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { listMyProposals } from '@/lib/supabase/proposals'
import type { Proposal } from '@/lib/supabase/types'

/**
 * Shared student proposal cache with in-flight dedupe.
 * Prevents AppShell + notifications + dashboard from hammering listMyProposals.
 */
export const useStudentProposalsStore = defineStore('studentProposals', () => {
  const proposals = ref<Proposal[]>([])
  const loading = ref(false)
  const loadedForUserId = ref<string | null>(null)
  let inflight: { userId: string; request: Promise<Proposal[]> } | null = null

  const ready = computed(() => loadedForUserId.value !== null && !loading.value)

  async function load(userId: string, opts?: { force?: boolean }): Promise<Proposal[]> {
    if (!userId) {
      clear()
      return []
    }

    if (!opts?.force && inflight?.userId === userId) return inflight.request
    if (!opts?.force && loadedForUserId.value === userId) return proposals.value
    if (loadedForUserId.value !== userId) {
      loadedForUserId.value = null
      proposals.value = []
    }
    loading.value = true
    const request = listMyProposals(userId)
      .then((rows) => {
        if (inflight?.request === request) {
          proposals.value = rows
          loadedForUserId.value = userId
        }
        return rows
      })
      .finally(() => {
        if (inflight?.request === request) {
          loading.value = false
          inflight = null
        }
      })
    inflight = { userId, request }
    return request
  }

  function clear() {
    proposals.value = []
    loadedForUserId.value = null
    loading.value = false
    inflight = null
  }

  function replace(rows: Proposal[]) {
    proposals.value = rows
  }

  return { proposals, loading, loadedForUserId, ready, load, clear, replace }
})
