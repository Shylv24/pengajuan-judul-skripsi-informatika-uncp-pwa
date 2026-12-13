import { computed, onUnmounted, ref, type Ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useStudentNavStore } from '@/stores/studentNav'
import { buildChecklist } from '@/composables/useEligibility'
import { listMyPaymentRecords } from '@/lib/supabase/payments'
import { listRules } from '@/lib/supabase/schedules'
import type { EligibilityRule, Proposal } from '@/lib/supabase/types'

const ACTIVE_STATUSES = ['draft', 'submitted', 'under_review', 'revision_required'] as const

export function useStudentProposalGate(
  proposals: Ref<Proposal[]>,
  currentPeriodId: Ref<string | null> = ref(null),
  enabled: Ref<boolean> = ref(true),
) {
  const auth = useAuthStore()
  const rules = ref<EligibilityRule[]>([])
  const paymentRecordExists = ref(false)

  // Fetch active rules & payment status only when mounted for a student shell.
  watch(
    () => [enabled.value, auth.userId, auth.profile?.nim] as const,
    async ([active, userId, nim], _, onCleanup) => {
      let alive = true
      onCleanup(() => { alive = false })
      if (!active || !userId) {
        rules.value = []
        paymentRecordExists.value = false
        return
      }
      const [loadedRules, payments] = await Promise.all([
        listRules().catch(() => [] as EligibilityRule[]),
        nim ? listMyPaymentRecords().catch(() => []) : Promise.resolve([]),
      ])
      if (!alive) return
      rules.value = loadedRules
      paymentRecordExists.value = Boolean(
        nim && payments.some((r) => r.nim.toUpperCase() === nim.toUpperCase()),
      )
    },
    { immediate: true },
  )

  const periodProposals = computed(() => {
    if (!currentPeriodId.value) return proposals.value
    return proposals.value.filter((p) => p.academic_period_id === currentPeriodId.value)
  })

  const eligible = computed(
    () =>
      Boolean(auth.profile) &&
      buildChecklist(auth.profile, {
        rules: rules.value,
        paymentRecordExists: paymentRecordExists.value,
      }).every((c) => c.ok),
  )
  const hasActive = computed(() =>
    periodProposals.value.some((p) =>
      ACTIVE_STATUSES.includes(p.status as (typeof ACTIVE_STATUSES)[number]),
    ),
  )
  const hasApproved = computed(() =>
    periodProposals.value.some((p) => p.status === 'approved' || p.status === 'completed'),
  )
  const canCreate = computed(
    () => Boolean(currentPeriodId.value) && eligible.value && !hasActive.value && !hasApproved.value,
  )

  const disabledHint = computed(() => {
    if (!currentPeriodId.value) {
      return 'Semester berjalan belum diatur. Hubungi admin prodi.'
    }
    if (!eligible.value) {
      return 'Lengkapi verifikasi kelayakan terlebih dahulu untuk mengajukan judul.'
    }
    if (hasApproved.value) {
      return 'Anda sudah memiliki judul yang disetujui pada semester ini.'
    }
    if (hasActive.value) {
      return 'Anda masih memiliki pengajuan yang sedang berjalan pada semester ini.'
    }
    return ''
  })

  return { eligible, hasActive, hasApproved, canCreate, disabledHint, periodProposals }
}

/** Registers the center-nav "Ajukan" FAB while enabled and the host view is mounted. */
export function useStudentProposalFab(
  proposals: Ref<Proposal[]>,
  enabled: Ref<boolean> = ref(true),
  currentPeriodId: Ref<string | null> = ref(null),
) {
  const router = useRouter()
  const studentNav = useStudentNavStore()
  const { canCreate, disabledHint } = useStudentProposalGate(proposals, currentPeriodId, enabled)

  function createNew() {
    router.push({ name: 'proposal-form', params: { clientId: crypto.randomUUID() } })
  }

  function syncFab() {
    if (!enabled.value) {
      studentNav.clearFab()
      return
    }
    studentNav.setFab({
      disabled: !canCreate.value,
      hint: disabledHint.value,
      action: createNew,
    })
  }

  watch([canCreate, disabledHint, enabled], syncFab, { immediate: true })
  onUnmounted(() => studentNav.clearFab())

  return { canCreate, disabledHint, createNew }
}
