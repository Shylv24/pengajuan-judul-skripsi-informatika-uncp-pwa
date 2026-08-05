import { ref } from 'vue'
import { checkEligibility, isSubmissionDayOpen } from '@/lib/supabase/profiles'
import { listMyPaymentRecords } from '@/lib/supabase/payments'
import { listRules } from '@/lib/supabase/schedules'
import type { EligibilityResult, EligibilityRule, Profile } from '@/lib/supabase/types'

export interface EligibilityCheckItem {
  label: string
  short: string
  value: string
  ok: boolean
  detail?: string
}

function ruleValue(rule: EligibilityRule | undefined): string | null {
  return rule && rule.is_active ? rule.rule_value : null
}

function ruleActive(rule: EligibilityRule | undefined): boolean {
  return Boolean(rule && rule.is_active)
}

/**
 * Client-side mirror of the DB rules for immediate UI feedback. The database
 * trigger (`check_student_eligibility`) remains the source of truth on submit.
 *
 * Behaviour:
 *   - Rules passed via `opts.rules` are honoured: inactive rules are omitted
 *     entirely so the student only sees what is actually enforced.
 *   - Numeric rules (`min_sks`, `min_semester`) use their configured value as
 *     the threshold; boolean rules (`require_pdk`, `require_registration`)
 *     contribute a check item only when active.
 *   - The registration item renders as "Pembayaran registrasi" when
 *     `use_payment_import` is active (preferred source: payment_records, with
 *     fallback to the legacy profile flag) and as "Registrasi semester aktif"
 *     otherwise.
 *   - When `opts.rules` is omitted the legacy hardcoded defaults are used so
 *     callers that do not fetch rules (e.g. quick FAB gate) keep working.
 */
export function buildChecklist(
  profile: Profile | null,
  opts?: { rules?: EligibilityRule[]; paymentRecordExists?: boolean },
): EligibilityCheckItem[] {
  if (!profile) return []
  const rules = opts?.rules
  const hasRules = Boolean(rules && rules.length > 0)

  const items: EligibilityCheckItem[] = []

  // SKS — active numeric rule (or legacy default 130 when rules unavailable).
  const minSksRule = rules?.find((r) => r.rule_key === 'min_sks')
  const minSks = hasRules
    ? (ruleValue(minSksRule) !== null ? Number(ruleValue(minSksRule)) : null)
    : 130
  if (minSks !== null) {
    const threshold = Number.isFinite(minSks) && minSks > 0 ? minSks : 130
    items.push({
      short: 'SKS',
      label: `SKS minimal ${threshold}`,
      value: `${profile.total_sks}/${threshold}`,
      ok: profile.total_sks >= threshold,
      detail: `${profile.total_sks}/${threshold}`,
    })
  }

  // Semester — active numeric rule (or legacy default 7).
  const minSemRule = rules?.find((r) => r.rule_key === 'min_semester')
  const minSem = hasRules
    ? (ruleValue(minSemRule) !== null ? Number(ruleValue(minSemRule)) : null)
    : 7
  if (minSem !== null) {
    const threshold = Number.isFinite(minSem) && minSem > 0 ? minSem : 7
    items.push({
      short: 'Semester',
      label: `Minimal semester ${threshold}`,
      value: `${profile.current_semester}`,
      ok: profile.current_semester >= threshold,
      detail: `Semester ${profile.current_semester}`,
    })
  }

  // PDK — active boolean rule (or legacy default required).
  const pdkRule = rules?.find((r) => r.rule_key === 'require_pdk')
  const pdkRequired = hasRules ? ruleActive(pdkRule) : true
  if (pdkRequired) {
    items.push({
      short: 'PDK',
      label: 'Praktek Dunia Kerja (PDK) selesai',
      value: profile.pdk_completed ? 'Lulus' : 'Belum',
      ok: profile.pdk_completed,
    })
  }

  // Registration — only when require_registration is active (or legacy default).
  const regRule = rules?.find((r) => r.rule_key === 'require_registration')
  const regRequired = hasRules ? ruleActive(regRule) : true
  if (regRequired) {
    const payRule = rules?.find((r) => r.rule_key === 'use_payment_import')
    const usePayment = hasRules ? ruleActive(payRule) : false
    const paymentOk =
      opts?.paymentRecordExists === true || profile.is_registered_current_semester
    if (usePayment) {
      items.push({
        short: 'Pembayaran',
        label: 'Pembayaran registrasi semester aktif',
        value: paymentOk ? 'Lunas' : 'Belum',
        ok: paymentOk,
        detail: opts?.paymentRecordExists === true ? 'Import pembayaran' : undefined,
      })
    } else {
      items.push({
        short: 'Registrasi',
        label: 'Registrasi semester aktif',
        value: profile.is_registered_current_semester ? 'Aktif' : 'Belum',
        ok: profile.is_registered_current_semester,
      })
    }
  }

  return items
}

export function useEligibility() {
  const result = ref<EligibilityResult | null>(null)
  const submissionOpen = ref<boolean | null>(null)
  const paymentRecordExists = ref<boolean>(false)
  const rules = ref<EligibilityRule[]>([])
  const loading = ref(false)

  async function refresh(studentId: string, studentNim?: string | null) {
    loading.value = true
    try {
      const fetchPayments = studentNim ? listMyPaymentRecords() : Promise.resolve([])
      const [elig, open, payments, ruleRows] = await Promise.all([
        checkEligibility(studentId),
        isSubmissionDayOpen(),
        fetchPayments,
        listRules().catch(() => [] as EligibilityRule[]),
      ])
      result.value = elig
      submissionOpen.value = open
      paymentRecordExists.value = payments.length > 0
      rules.value = ruleRows
    } finally {
      loading.value = false
    }
  }

  return { result, submissionOpen, paymentRecordExists, rules, loading, refresh }
}