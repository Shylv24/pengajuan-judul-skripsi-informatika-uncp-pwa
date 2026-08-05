import { ref } from 'vue'
import { checkEligibility, isSubmissionDayOpen } from '@/lib/supabase/profiles'
import { listMyPaymentRecords } from '@/lib/supabase/payments'
import type { EligibilityResult, Profile } from '@/lib/supabase/types'

export interface EligibilityCheckItem {
  label: string
  short: string
  value: string
  ok: boolean
  detail?: string
}

/**
 * Client-side mirror of the DB rules for immediate UI feedback. The database
 * trigger (`check_student_eligibility`) remains the source of truth on submit.
 *
 * `paymentRecordExists` toggles the "Pembayaran registrasi" item which is the
 * preferred registration source when `use_payment_import` rule is active.
 * Falls back to the legacy `is_registered_current_semester` flag otherwise.
 */
export function buildChecklist(
  profile: Profile | null,
  opts?: { paymentRecordExists?: boolean },
): EligibilityCheckItem[] {
  if (!profile) return []
  const paymentOk =
    opts?.paymentRecordExists === true || profile.is_registered_current_semester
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
      short: 'Pembayaran',
      label: 'Pembayaran registrasi semester aktif',
      value: paymentOk ? 'Lunas' : 'Belum',
      ok: paymentOk,
      detail: opts?.paymentRecordExists === true ? 'Import pembayaran' : undefined,
    },
  ]
}

export function useEligibility() {
  const result = ref<EligibilityResult | null>(null)
  const submissionOpen = ref<boolean | null>(null)
  const paymentRecordExists = ref<boolean>(false)
  const loading = ref(false)

  async function refresh(studentId: string, studentNim?: string | null) {
    loading.value = true
    try {
      const fetchPayments = studentNim ? listMyPaymentRecords() : Promise.resolve([])
      const [elig, open, payments] = await Promise.all([
        checkEligibility(studentId),
        isSubmissionDayOpen(),
        fetchPayments,
      ])
      result.value = elig
      submissionOpen.value = open
      paymentRecordExists.value = payments.length > 0
    } finally {
      loading.value = false
    }
  }

  return { result, submissionOpen, paymentRecordExists, loading, refresh }
}
