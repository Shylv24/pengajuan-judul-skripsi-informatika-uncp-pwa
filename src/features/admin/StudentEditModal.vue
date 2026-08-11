<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { X, Save } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import AppSelect from '@/components/AppSelect.vue'
import { updateProfile } from '@/lib/supabase/profiles'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { CONCENTRATION_LABELS, type Concentration, type Profile } from '@/lib/supabase/types'

const props = defineProps<{
  open: boolean
  student: Profile | null
}>()

const emit = defineEmits<{ close: []; saved: [Profile] }>()

const draft = ref<Profile | null>(null)
const saving = ref(false)
const error = ref('')

const concentrationOptions = Object.entries(CONCENTRATION_LABELS) as [Concentration, string][]

const currentYear = new Date().getFullYear()
const cohortOptions = computed(() => {
  const years: number[] = []
  for (let y = currentYear; y >= currentYear - 12; y--) years.push(y)
  return years
})

const cohortSelectOptions = computed(() => [
  { value: null, label: '—' },
  ...cohortOptions.value.map((y) => ({ value: y, label: String(y) })),
])

const concentrationSelectOptions = computed(() => [
  { value: null, label: '—' },
  ...concentrationOptions.map(([val, label]) => ({ value: val, label })),
])

const fieldClass =
  'mt-1 h-10 w-full rounded-lg border border-outline-variant bg-surface px-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary'

watch(
  () => props.student,
  (s) => {
    draft.value = s ? { ...s } : null
    error.value = ''
  },
  { immediate: true },
)

function close() {
  if (!saving.value) emit('close')
}

async function save() {
  if (!draft.value) return
  error.value = ''
  saving.value = true
  try {
    const s = draft.value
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
    emit('saved', { ...s })
    emit('close')
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && draft"
      class="fixed inset-0 z-50 flex items-end justify-center bg-primary/40 p-0 sm:items-center sm:p-4 dark:bg-black/60"
      role="dialog"
      aria-modal="true"
      :aria-label="`Edit ${draft.full_name}`"
      @click.self="close"
    >
      <div
        class="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-secondary/25 bg-surface shadow-xl sm:rounded-2xl"
      >
        <div class="flex items-center justify-between border-b border-secondary/20 px-4 py-3">
          <div class="min-w-0 pr-2">
            <h2 class="truncate text-headline-md text-primary">
              {{ draft.full_name }}
            </h2>
            <p class="truncate text-caption text-on-surface-variant">
              {{ draft.nim || draft.email }}
            </p>
          </div>
          <button
            type="button"
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
            aria-label="Tutup"
            @click="close"
          >
            <X
              class="h-5 w-5"
              :stroke-width="2"
            />
          </button>
        </div>

        <form
          class="scrollbar-hide max-h-[min(70dvh,32rem)] space-y-4 overflow-y-auto px-4 py-4"
          @submit.prevent="save"
        >
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label class="text-label-sm text-on-surface-variant">
              NIM
              <input
                v-model="draft.nim"
                type="text"
                :class="fieldClass"
              >
            </label>
            <label class="text-label-sm text-on-surface-variant">
              No. HP
              <input
                v-model="draft.phone"
                type="text"
                :class="fieldClass"
              >
            </label>
            <AppSelect
              v-if="draft"
              v-model="draft.cohort_year"
              label="Angkatan"
              :options="cohortSelectOptions"
            />
            <AppSelect
              v-if="draft"
              v-model="draft.concentration"
              label="Konsentrasi"
              :options="concentrationSelectOptions"
            />
            <label class="text-label-sm text-on-surface-variant">
              Total SKS
              <input
                v-model.number="draft.total_sks"
                type="number"
                min="0"
                :class="fieldClass"
              >
            </label>
            <label class="text-label-sm text-on-surface-variant">
              Semester
              <input
                v-model.number="draft.current_semester"
                type="number"
                min="1"
                :class="fieldClass"
              >
            </label>
          </div>

          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div
              class="flex items-center justify-between rounded-xl border border-outline-variant/50 px-3 py-2.5"
            >
              <span class="text-body-sm">PDK selesai</span>
              <AppToggle v-model="draft.pdk_completed" />
            </div>
            <div
              class="flex items-center justify-between rounded-xl border border-outline-variant/50 px-3 py-2.5"
            >
              <span class="text-body-sm">Registrasi aktif</span>
              <AppToggle v-model="draft.is_registered_current_semester" />
            </div>
          </div>

          <p
            v-if="error"
            class="text-caption text-error"
            role="alert"
          >
            {{ error }}
          </p>
        </form>

        <div class="border-t border-secondary/20 px-4 py-3">
          <AppButton
            type="button"
            block
            size="lg"
            :loading="saving"
            @click="save"
          >
            <Save
              class="h-4 w-4"
              :stroke-width="2"
            />
            Simpan Perubahan
          </AppButton>
        </div>
      </div>
    </div>
  </Teleport>
</template>
