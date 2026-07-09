import { ref } from 'vue'
import { checkEligibility, isSubmissionDayOpen } from '@/lib/supabase/profiles'
import type { EligibilityResult, Profile } from '@/lib/supabase/types'

export interface EligibilityCheckItem {
  label: string
  short: string
  value: string
  ok: boolean
  detail?: string
}

// Client-side mirror of the DB rules for immediate UI feedback. The database
// trigger remains the source of truth on submit.
export function buildChecklist(profile: Profile | null): EligibilityCheckItem[] {
  if (!profile) return []
  return [
    {
      short: 'SKS',
      label: 'SKS minimal 130',
      value: `${profile.total_sks}/130`,
      ok: profile.total_sks >= 130,
      detail: `${profile.total_sks}/130`,
    },
    {
      short: 'Semester',
      label: 'Minimal semester 7',
      value: `${profile.current_semester}`,
      ok: profile.current_semester >= 7,
      detail: `Semester ${profile.current_semester}`,
    },
    {
      short: 'PDK',
      label: 'Praktek Dunia Kerja (PDK) selesai',
      value: profile.pdk_completed ? 'Lulus' : 'Belum',
      ok: profile.pdk_completed,
    },
    {
      short: 'Registrasi',
      label: 'Registrasi semester aktif',
      value: profile.is_registered_current_semester ? 'Aktif' : 'Belum',
      ok: profile.is_registered_current_semester,
    },
  ]
}

export function useEligibility() {
  const result = ref<EligibilityResult | null>(null)
  const submissionOpen = ref<boolean | null>(null)
  const loading = ref(false)

  async function refresh(studentId: string) {
    loading.value = true
    try {
      const [elig, open] = await Promise.all([
        checkEligibility(studentId),
        isSubmissionDayOpen(),
      ])
      result.value = elig
      submissionOpen.value = open
    } finally {
      loading.value = false
    }
  }

  return { result, submissionOpen, loading, refresh }
}
