<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Search, ChevronRight, Pencil } from 'lucide-vue-next'
import { buildChecklist } from '@/composables/useEligibility'
import { searchStudents } from '@/lib/supabase/profiles'
import { CONCENTRATION_LABELS, type Profile } from '@/lib/supabase/types'
import StudentEditModal from './StudentEditModal.vue'

const students = ref<Profile[]>([])
const loading = ref(true)
const query = ref('')
const totalHint = ref(0)
const editing = ref<Profile | null>(null)
const modalOpen = ref(false)

let debounceTimer: ReturnType<typeof setTimeout> | null = null

const eligibilityById = computed(() => {
  const map = new Map<string, { ok: number; total: number; verified: boolean }>()
  for (const s of students.value) {
    const items = buildChecklist(s)
    map.set(s.id, {
      ok: items.filter((i) => i.ok).length,
      total: items.length,
      verified: Boolean(s.eligibility_verified_at),
    })
  }
  return map
})

function eligibilitySummary(s: Profile): { ok: number; total: number; verified: boolean } {
  return (
    eligibilityById.value.get(s.id) ?? {
      ok: 0,
      total: 0,
      verified: Boolean(s.eligibility_verified_at),
    }
  )
}

function openEdit(s: Profile) {
  editing.value = s
  modalOpen.value = true
}

function onSaved(updated: Profile) {
  const idx = students.value.findIndex((x) => x.id === updated.id)
  if (idx >= 0) students.value[idx] = updated
}

async function load(q = '') {
  loading.value = true
  try {
    students.value = await searchStudents(q, { limit: 80 })
    if (!q) totalHint.value = students.value.length
  } finally {
    loading.value = false
  }
}

watch(query, (q) => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    void load(q)
  }, 300)
})

onMounted(() => void load())
onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
})
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 class="text-headline-md text-primary">Data mahasiswa</h2>
        <p class="text-body-sm text-on-surface-variant">
          Menampilkan {{ students.length }} mahasiswa
          <span v-if="query.trim()">untuk pencarian</span>
          <span v-else-if="totalHint">(maks. 80 per halaman)</span>
          — klik baris untuk mengedit kelayakan.
        </p>
      </div>
      <div class="relative w-full sm:max-w-xs">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-outline"
          :stroke-width="1.75"
        />
        <input
          v-model="query"
          type="search"
          placeholder="Cari nama / NIM / angkatan…"
          class="h-10 w-full rounded-xl border border-outline-variant bg-surface pl-10 pr-3 text-body-sm focus:border-secondary focus:ring-2 focus:ring-secondary"
        />
      </div>
    </div>

    <div v-if="loading" class="space-y-2">
      <div
        v-for="i in 5"
        :key="i"
        class="h-12 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <!-- Desktop table -->
    <div
      v-else-if="students.length"
      class="hidden overflow-hidden rounded-xl border border-secondary/25 bg-surface lg:block"
    >
      <div class="scrollbar-hide overflow-x-auto">
        <table class="w-full text-left text-body-sm">
          <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
            <tr>
              <th class="px-4 py-3 font-medium">Mahasiswa</th>
              <th class="px-4 py-3 font-medium">NIM</th>
              <th class="px-4 py-3 font-medium">Angkatan</th>
              <th class="px-4 py-3 font-medium">SKS / Sem</th>
              <th class="px-4 py-3 font-medium">Kelayakan</th>
              <th class="px-4 py-3 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant/40">
            <tr
              v-for="s in students"
              :key="s.id"
              class="cursor-pointer hover:bg-surface-container-lowest/80"
              @click="openEdit(s)"
            >
              <td class="px-4 py-3">
                <p class="font-semibold text-primary">{{ s.full_name || '—' }}</p>
                <p v-if="s.concentration" class="text-caption text-on-surface-variant">
                  {{ CONCENTRATION_LABELS[s.concentration] }}
                </p>
              </td>
              <td class="px-4 py-3 text-on-surface-variant">{{ s.nim || '—' }}</td>
              <td class="px-4 py-3 text-on-surface-variant">{{ s.cohort_year ?? '—' }}</td>
              <td class="px-4 py-3 text-on-surface-variant">
                {{ s.total_sks }} / sem {{ s.current_semester }}
              </td>
              <td class="px-4 py-3">
                <span
                  v-if="eligibilitySummary(s).verified"
                  class="rounded-full bg-secondary-container px-2 py-0.5 text-caption font-semibold text-on-secondary-container"
                >
                  Terverifikasi
                </span>
                <span
                  v-else
                  class="rounded-full bg-surface-container-high px-2 py-0.5 text-caption font-semibold text-on-surface-variant"
                >
                  {{ eligibilitySummary(s).ok }}/{{ eligibilitySummary(s).total }} syarat
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-label-sm font-semibold text-secondary hover:bg-secondary-container/40"
                  @click.stop="openEdit(s)"
                >
                  <Pencil class="h-3.5 w-3.5" :stroke-width="2" />
                  Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Mobile compact list -->
    <ul v-if="!loading && students.length" class="space-y-2 lg:hidden">
      <li v-for="s in students" :key="s.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-xl border border-secondary/25 bg-surface px-3 py-3 text-left active:scale-[0.99] motion-reduce:transform-none"
          @click="openEdit(s)"
        >
          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold text-primary">{{ s.full_name }}</p>
            <p class="truncate text-caption text-on-surface-variant">
              {{ s.nim || 'Tanpa NIM' }}
              <span v-if="s.cohort_year"> · Angkatan {{ s.cohort_year }}</span>
            </p>
            <p class="mt-1 text-caption text-outline">
              SKS {{ s.total_sks }} · Sem {{ s.current_semester }}
              <span v-if="eligibilitySummary(s).verified"> · Terverifikasi</span>
            </p>
          </div>
          <ChevronRight class="h-5 w-5 shrink-0 text-outline" :stroke-width="1.75" />
        </button>
      </li>
    </ul>

    <p v-else-if="!loading" class="py-10 text-center text-body-sm text-on-surface-variant">
      Tidak ada mahasiswa yang cocok.
    </p>

    <StudentEditModal
      :open="modalOpen"
      :student="editing"
      @close="modalOpen = false"
      @saved="onSaved"
    />
  </div>
</template>
