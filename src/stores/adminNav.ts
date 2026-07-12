import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { AdminTab } from '@/features/admin/adminNav'

/** Shared admin dashboard tab + badge state (sidebar lives in AppShell). */
export const useAdminNavStore = defineStore('adminNav', () => {
  const tab = ref<AdminTab>('overview')
  const pendingCount = ref(0)

  function setTab(next: AdminTab) {
    tab.value = next
  }

  function setPendingCount(count: number) {
    pendingCount.value = count
  }

  return { tab, pendingCount, setTab, setPendingCount }
})
