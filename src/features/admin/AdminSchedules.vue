<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CalendarClock, Info, CalendarCheck } from 'lucide-vue-next'
import AppToggle from '@/components/AppToggle.vue'
import { getCurrentAcademicYearId } from '@/lib/supabase/proposals'
import { listSchedules, setScheduleDay } from '@/lib/supabase/schedules'

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const yearId = ref<string | null>(null)
const active = ref<Set<number>>(new Set())
const loading = ref(true)
const saving = ref<number | null>(null)

const activeCount = computed(() => active.value.size)

async function load() {
  loading.value = true
  try {
    yearId.value = await getCurrentAcademicYearId()
    if (yearId.value) {
      const rows = await listSchedules(yearId.value)
      active.value = new Set(rows.filter((r) => r.is_active).map((r) => r.day_of_week))
    }
  } finally {
    loading.value = false
  }
}

async function toggle(day: number) {
  if (!yearId.value) return
  saving.value = day
  const nextActive = !active.value.has(day)
  try {
    await setScheduleDay(yearId.value, day, nextActive)
    if (nextActive) active.value.add(day)
    else active.value.delete(day)
    active.value = new Set(active.value)
  } finally {
    saving.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <!-- Status card -->
    <section class="flex items-center gap-3 rounded-2xl border border-secondary/20 bg-surface p-4 shadow-sm">
      <div class="flex h-11 w-11 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
        <CalendarClock class="h-6 w-6" :stroke-width="1.75" />
      </div>
      <div>
        <h3 class="text-headline-md text-on-surface">Jadwal Pengajuan</h3>
        <p class="text-body-sm text-on-surface-variant">
          {{ activeCount }} hari aktif dalam seminggu.
        </p>
      </div>
    </section>

    <div v-if="loading" class="space-y-2">
      <div
        v-for="i in 7"
        :key="i"
        class="h-14 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <p v-else-if="!yearId" class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container">
      Tahun akademik aktif belum diatur.
    </p>

    <ul v-else class="space-y-2">
      <li
        v-for="(name, idx) in DAYS"
        :key="idx"
        class="flex items-center justify-between rounded-xl border border-secondary/20 bg-surface px-4 py-3"
      >
        <span class="flex items-center gap-2.5">
          <CalendarCheck
            class="h-5 w-5"
            :class="active.has(idx) ? 'text-secondary' : 'text-outline'"
            :stroke-width="1.75"
          />
          <span class="text-body-md font-medium text-on-surface">{{ name }}</span>
        </span>
        <AppToggle
          :model-value="active.has(idx)"
          :disabled="saving === idx"
          @update:model-value="toggle(idx)"
        />
      </li>
    </ul>

    <section class="flex items-start gap-3 rounded-2xl border border-tertiary-container/20 bg-tertiary-fixed-dim/15 p-4">
      <Info class="mt-0.5 h-5 w-5 shrink-0 text-on-tertiary-container" :stroke-width="2" />
      <p class="text-body-sm italic text-on-surface-variant">
        Perubahan jadwal langsung berdampak pada akses mahasiswa saat melakukan pengajuan judul.
      </p>
    </section>
  </div>
</template>
