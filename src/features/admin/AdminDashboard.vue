<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { CalendarDays, SlidersHorizontal, Users, GraduationCap, ClipboardCheck } from 'lucide-vue-next'
import type { FunctionalComponent } from 'vue'
import AppShell from '@/components/AppShell.vue'
import AdminSchedules from './AdminSchedules.vue'
import AdminRules from './AdminRules.vue'
import AdminStudents from './AdminStudents.vue'
import AdminSupervisors from './AdminSupervisors.vue'
import AdminVerification from './AdminVerification.vue'
import { countPendingVerificationRequests } from '@/lib/supabase/verification'

type Tab = 'verification' | 'schedules' | 'rules' | 'students' | 'supervisors'

const tab = ref<Tab>('verification')
const pendingCount = ref(0)

const tabs: { id: Tab; label: string; icon: FunctionalComponent }[] = [
  { id: 'verification', label: 'Verifikasi', icon: ClipboardCheck },
  { id: 'schedules', label: 'Jadwal', icon: CalendarDays },
  { id: 'rules', label: 'Kriteria', icon: SlidersHorizontal },
  { id: 'students', label: 'Mahasiswa', icon: Users },
  { id: 'supervisors', label: 'Dosen', icon: GraduationCap },
]

async function refreshPendingCount() {
  try {
    pendingCount.value = await countPendingVerificationRequests()
  } catch {
    pendingCount.value = 0
  }
}

onMounted(refreshPendingCount)

watch(tab, (t) => {
  if (t === 'verification') void refreshPendingCount()
})
</script>

<template>
  <AppShell title="Beranda Admin" subtitle="Pengaturan sistem pengajuan" nav="admin" show-logout>
    <div class="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
      <button
        v-for="t in tabs"
        :key="t.id"
        class="relative flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-label-sm transition-colors"
        :class="
          tab === t.id
            ? 'bg-secondary font-bold text-on-secondary shadow-sm'
            : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-variant'
        "
        @click="tab = t.id"
      >
        <component :is="t.icon" class="h-4 w-4" :stroke-width="2" />
        {{ t.label }}
        <span
          v-if="t.id === 'verification' && pendingCount > 0"
          class="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
        >
          {{ pendingCount > 9 ? '9+' : pendingCount }}
        </span>
      </button>
    </div>

    <Transition name="route-fade" mode="out-in">
      <AdminVerification
        v-if="tab === 'verification'"
        key="verification"
        @updated="refreshPendingCount"
      />
      <AdminSchedules v-else-if="tab === 'schedules'" key="schedules" />
      <AdminRules v-else-if="tab === 'rules'" key="rules" />
      <AdminStudents v-else-if="tab === 'students'" key="students" />
      <AdminSupervisors v-else key="supervisors" />
    </Transition>
  </AppShell>
</template>
