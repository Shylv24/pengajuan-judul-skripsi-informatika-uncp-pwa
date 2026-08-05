<script setup lang="ts">
import { computed, defineAsyncComponent, onActivated, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import SectionWayfinder from '@/components/SectionWayfinder.vue'
import AdminMobileTabs from './AdminMobileTabs.vue'
import AdminStatsOverview from './AdminStatsOverview.vue'

const AdminVerification = defineAsyncComponent(() => import('./AdminVerification.vue'))
const AdminPayments = defineAsyncComponent(() => import('./AdminPayments.vue'))
const AdminSchedules = defineAsyncComponent(() => import('./AdminSchedules.vue'))
const AdminRules = defineAsyncComponent(() => import('./AdminRules.vue'))
const AdminFormFields = defineAsyncComponent(() => import('./AdminFormFields.vue'))
const AdminWritingGuides = defineAsyncComponent(() => import('./AdminWritingGuides.vue'))
const AdminNotifications = defineAsyncComponent(() => import('./AdminNotifications.vue'))
const AdminStudents = defineAsyncComponent(() => import('./AdminStudents.vue'))
const AdminSupervisors = defineAsyncComponent(() => import('./AdminSupervisors.vue'))
import {
  adjacentAdminTab,
  getAdminTabItem,
  parseAdminTab,
  type AdminTab,
  ADMIN_NAV_ITEMS,
} from './adminNav'
import { useShellChrome } from '@/composables/useShellChrome'
import { useAdminNavStore } from '@/stores/adminNav'
import { countPendingVerificationRequests } from '@/lib/supabase/verification'
import { loadAdminDashboardStats, type AdminDashboardStats } from '@/lib/supabase/adminStats'

defineOptions({ name: 'AdminDashboard' })

const router = useRouter()
const route = useRoute()
const chrome = useShellChrome()
const adminNav = useAdminNavStore()
const { tab, pendingCount } = storeToRefs(adminNav)

const stats = ref<AdminDashboardStats | null>(null)
const statsLoading = ref(true)

const currentItem = computed(() => getAdminTabItem(tab.value))
const tabIndex = computed(() => ADMIN_NAV_ITEMS.findIndex((item) => item.id === tab.value) + 1)
const prevTab = computed(() => adjacentAdminTab(tab.value, -1))
const nextTab = computed(() => adjacentAdminTab(tab.value, 1))
const prevLabel = computed(() => (prevTab.value ? getAdminTabItem(prevTab.value).label : null))
const nextLabel = computed(() => (nextTab.value ? getAdminTabItem(nextTab.value).label : null))

function syncChrome() {
  chrome.setChrome({
    title: currentItem.value.label,
    subtitle: 'Panel Admin · pengaturan sistem pengajuan',
    showLogout: true,
  })
}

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
  adminNav.setTab(target)
}

function goPrev() {
  if (prevTab.value) adminNav.setTab(prevTab.value)
}

function goNext() {
  if (nextTab.value) adminNav.setTab(nextTab.value)
}

onMounted(() => {
  const parsed = parseAdminTab(route.query.tab)
  if (parsed) adminNav.setTab(parsed)
  else syncTabToUrl(tab.value)
  void refreshPendingCount()
  void loadStats()
})

onActivated(syncChrome)

watch(tab, (t) => {
  syncTabToUrl(t)
  syncChrome()
  if (t === 'verification') void refreshPendingCount()
  if (t === 'overview') void loadStats()
})

watch(
  () => route.query.tab,
  (q) => {
    const parsed = parseAdminTab(q)
    if (parsed && parsed !== tab.value) adminNav.setTab(parsed)
  },
)
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-4 xl:max-w-7xl">
    <AdminMobileTabs :pending-count="pendingCount" />

    <SectionWayfinder
      :section="'Panel Admin'"
      :title="currentItem.label"
      :index="tabIndex"
      :total="ADMIN_NAV_ITEMS.length"
      :prev-label="prevLabel"
      :next-label="nextLabel"
      @prev="goPrev"
      @next="goNext"
    />

    <Transition
      name="shell-content-fade"
      mode="out-in"
    >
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
      <AdminPayments
        v-else-if="tab === 'payments'"
        key="payments"
        @updated="onVerificationUpdated"
      />
      <AdminSchedules
        v-else-if="tab === 'schedules'"
        key="schedules"
      />
      <AdminRules
        v-else-if="tab === 'rules'"
        key="rules"
      />
      <AdminFormFields
        v-else-if="tab === 'form'"
        key="form"
      />
      <AdminWritingGuides
        v-else-if="tab === 'guides'"
        key="guides"
      />
      <AdminNotifications
        v-else-if="tab === 'notifications'"
        key="notifications"
      />
      <AdminStudents
        v-else-if="tab === 'students'"
        key="students"
      />
      <AdminSupervisors
        v-else
        key="supervisors"
      />
    </Transition>
  </div>
</template>
