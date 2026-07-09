<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AdminSidebar from './AdminSidebar.vue'
import AdminMobileTabs from './AdminMobileTabs.vue'
import AdminStatsOverview from './AdminStatsOverview.vue'
import AdminVerification from './AdminVerification.vue'
import AdminSchedules from './AdminSchedules.vue'
import AdminRules from './AdminRules.vue'
import AdminStudents from './AdminStudents.vue'
import AdminSupervisors from './AdminSupervisors.vue'
import { parseAdminTab, type AdminTab } from './adminNav'
import { countPendingVerificationRequests } from '@/lib/supabase/verification'
import { loadAdminDashboardStats, type AdminDashboardStats } from '@/lib/supabase/adminStats'

defineOptions({ name: 'AdminDashboard' })

const router = useRouter()
const route = useRoute()

const tab = ref<AdminTab>(parseAdminTab(route.query.tab) ?? 'overview')
const pendingCount = ref(0)
const stats = ref<AdminDashboardStats | null>(null)
const statsLoading = ref(true)

async function refreshPendingCount() {
  try {
    pendingCount.value = await countPendingVerificationRequests()
  } catch {
    pendingCount.value = 0
  }
}

async function loadStats() {
  statsLoading.value = true
  try {
    stats.value = await loadAdminDashboardStats()
    pendingCount.value = stats.value.pendingVerification
  } catch {
    stats.value = null
  } finally {
    statsLoading.value = false
  }
}

function syncTabToUrl(next: AdminTab) {
  if (route.query.tab === next) return
  router.replace({ query: { ...route.query, tab: next } })
}

function onVerificationUpdated() {
  void refreshPendingCount()
  if (tab.value === 'overview') void loadStats()
}

function navigateFromStats(target: AdminTab) {
  tab.value = target
}

onMounted(() => {
  syncTabToUrl(tab.value)
  void refreshPendingCount()
  void loadStats()
})

watch(tab, (t) => {
  syncTabToUrl(t)
  if (t === 'verification') void refreshPendingCount()
  if (t === 'overview') void loadStats()
})

watch(
  () => route.query.tab,
  (q) => {
    const parsed = parseAdminTab(q)
    if (parsed && parsed !== tab.value) tab.value = parsed
  },
)
</script>

<template>
  <div class="flex min-h-0 flex-col gap-4 lg:-mx-4 lg:flex-row lg:gap-0 xl:-mx-8">
    <AdminSidebar v-model:tab="tab" :pending-count="pendingCount" />

    <div class="min-w-0 flex-1 space-y-4 lg:px-4 xl:px-8">
      <AdminMobileTabs v-model:tab="tab" :pending-count="pendingCount" />

      <Transition name="shell-content-fade" mode="out-in">
        <AdminStatsOverview
          v-if="tab === 'overview'"
          key="overview"
          :stats="stats"
          :loading="statsLoading"
          @navigate="navigateFromStats"
        />
        <AdminVerification
          v-else-if="tab === 'verification'"
          key="verification"
          @updated="onVerificationUpdated"
        />
        <AdminSchedules v-else-if="tab === 'schedules'" key="schedules" />
        <AdminRules v-else-if="tab === 'rules'" key="rules" />
        <AdminStudents v-else-if="tab === 'students'" key="students" />
        <AdminSupervisors v-else key="supervisors" />
      </Transition>
    </div>
  </div>
</template>
