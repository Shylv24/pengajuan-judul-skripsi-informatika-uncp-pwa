import { computed, onMounted, onUnmounted, ref, type Ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useStudentNavStore } from '@/stores/studentNav'
import { buildChecklist } from '@/composables/useEligibility'
import { listRules } from '@/lib/supabase/schedules'
import type { EligibilityRule, Proposal } from '@/lib/supabase/types'

const ACTIVE_STATUSES = ['draft', 'submitted', 'under_review', 'revision_required'] as const

export function useStudentProposalGate(
  proposals: Ref<Proposal[]>,
  currentPeriodId: Ref<string | null> = ref(null),
) {
  const auth = useAuthStore()
  const rules = ref<EligibilityRule[]>([])

  // Fetch the active rule set once so the FAB gate honours admin-disabled
  // rules (e.g. when `min_sks` is inactive, a student with <130 SKS must
  // still be able to create a proposal — the DB trigger is the final gate
  // on submit, but the FAB should not pre-emptively block them).
  onMounted(async () => {
    try {
      rules.value = await listRules()
    } catch {
      rules.value = []
    }
  })

  const periodProposals = computed(() => {
    if (!currentPeriodId.value) return proposals.value
    return proposals.value.filter((p) => p.academic_period_id === currentPeriodId.value)
  })

  const eligible = computed(() =>
    buildChecklist(auth.profile, { rules: rules.value }).every((c) => c.ok),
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
  const { canCreate, disabledHint } = useStudentProposalGate(proposals, currentPeriodId)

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
