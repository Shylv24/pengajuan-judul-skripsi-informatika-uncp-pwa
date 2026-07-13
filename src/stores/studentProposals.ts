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
  let inflight: Promise<Proposal[]> | null = null

  const ready = computed(() => loadedForUserId.value !== null && !loading.value)

  async function load(userId: string, opts?: { force?: boolean }): Promise<Proposal[]> {
    if (!userId) {
      clear()
      return []
    }

    if (!opts?.force && loadedForUserId.value === userId && !loading.value) {
      return proposals.value
    }

    if (inflight && loadedForUserId.value === userId && !opts?.force) {
      return inflight
    }

    loadedForUserId.value = userId
    loading.value = true
    inflight = listMyProposals(userId)
      .then((rows) => {
        proposals.value = rows
        return rows
      })
      .finally(() => {
        loading.value = false
        inflight = null
      })

    return inflight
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
