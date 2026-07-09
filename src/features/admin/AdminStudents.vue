<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Search, Save } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import { listStudents, updateProfile } from '@/lib/supabase/profiles'
import { CONCENTRATION_LABELS, type Concentration, type Profile } from '@/lib/supabase/types'

const students = ref<Profile[]>([])
const loading = ref(true)
const savingId = ref<string | null>(null)
const query = ref('')

const concentrationOptions = Object.entries(CONCENTRATION_LABELS) as [Concentration, string][]

const currentYear = new Date().getFullYear()
const cohortOptions = computed(() => {
  const years: number[] = []
  for (let y = currentYear; y >= currentYear - 12; y--) years.push(y)
  return years
})

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return students.value
  return students.value.filter(
    (x) =>
      x.full_name.toLowerCase().includes(q) ||
      (x.nim ?? '').includes(query.value.trim()) ||
      String(x.cohort_year ?? '').includes(q),
  )
})

const fieldClass =
  'mt-0.5 h-10 w-full rounded-lg border border-secondary bg-surface px-2.5 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

async function load() {
  loading.value = true
  try {
    students.value = await listStudents()
  } finally {
    loading.value = false
  }
}

async function save(s: Profile) {
  savingId.value = s.id
  try {
    await updateProfile(s.id, {
      nim: s.nim,
      phone: s.phone,
      cohort_year: s.cohort_year,
      concentration: s.concentration,
      total_sks: Number(s.total_sks),
      current_semester: Number(s.current_semester),
      pdk_completed: s.pdk_completed,
      is_registered_current_semester: s.is_registered_current_semester,
    })
  } finally {
    savingId.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <p class="text-body-sm text-on-surface-variant">
      Kelola data kelayakan mahasiswa (angkatan, konsentrasi, SKS, semester, PDK, registrasi).
    </p>

    <div class="relative">
      <Search
        class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
        :stroke-width="1.75"
      />
      <input
        v-model="query"
        type="search"
        placeholder="Cari nama / NIM / angkatan…"
        class="h-11 w-full rounded-xl border border-secondary bg-surface pl-11 pr-3 text-body-sm text-on-surface placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary"
      />
    </div>

    <div v-if="loading" class="space-y-3">
      <div
        v-for="i in 3"
        :key="i"
        class="h-52 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul v-else-if="filtered.length" class="space-y-3">
      <li
        v-for="s in filtered"
        :key="s.id"
        class="rounded-2xl border border-secondary/20 bg-surface p-4 shadow-sm"
      >
        <p class="text-body-md font-semibold text-primary">{{ s.full_name || s.email }}</p>
        <p v-if="s.cohort_year" class="text-caption text-on-surface-variant">
          Angkatan {{ s.cohort_year }}
        </p>
        <div class="mt-3 grid grid-cols-2 gap-3">
          <label class="text-label-sm text-on-surface-variant">
            NIM
            <input v-model="s.nim" type="text" :class="fieldClass" />
          </label>
          <label class="text-label-sm text-on-surface-variant">
            No. HP
            <input v-model="s.phone" type="text" :class="fieldClass" />
          </label>
          <label class="text-label-sm text-on-surface-variant">
            Angkatan
            <select v-model.number="s.cohort_year" :class="fieldClass">
              <option :value="null">—</option>
              <option v-for="y in cohortOptions" :key="y" :value="y">{{ y }}</option>
            </select>
          </label>
          <label class="text-label-sm text-on-surface-variant">
            Konsentrasi
            <select v-model="s.concentration" :class="fieldClass">
              <option :value="null">—</option>
              <option v-for="[val, label] in concentrationOptions" :key="val" :value="val">
                {{ label }}
              </option>
            </select>
          </label>
          <label class="text-label-sm text-on-surface-variant">
            Total SKS
            <input v-model.number="s.total_sks" type="number" :class="fieldClass" />
          </label>
          <label class="text-label-sm text-on-surface-variant">
            Semester
            <input v-model.number="s.current_semester" type="number" :class="fieldClass" />
          </label>
        </div>
        <div class="mt-3 space-y-2">
          <div class="flex items-center justify-between rounded-xl bg-surface-container-low/60 px-3 py-2">
            <span class="text-body-sm text-on-surface">PDK selesai</span>
            <AppToggle v-model="s.pdk_completed" />
          </div>
          <div class="flex items-center justify-between rounded-xl bg-surface-container-low/60 px-3 py-2">
            <span class="text-body-sm text-on-surface">Registrasi aktif</span>
            <AppToggle v-model="s.is_registered_current_semester" />
          </div>
        </div>
        <AppButton class="mt-3" variant="ghost" :loading="savingId === s.id" @click="save(s)">
          <Save class="h-4 w-4" :stroke-width="1.75" /> Simpan
        </AppButton>
      </li>
    </ul>

    <p v-else class="py-8 text-center text-body-sm text-on-surface-variant">
      Tidak ada mahasiswa yang cocok.
    </p>
  </div>
</template>
