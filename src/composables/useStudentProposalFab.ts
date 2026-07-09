import { computed, onUnmounted, ref, type Ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useStudentNavStore } from '@/stores/studentNav'
import { buildChecklist } from '@/composables/useEligibility'
import type { Proposal } from '@/lib/supabase/types'

const ACTIVE_STATUSES = ['draft', 'submitted', 'under_review', 'revision_required'] as const

export function useStudentProposalGate(proposals: Ref<Proposal[]>) {
  const auth = useAuthStore()

  const eligible = computed(() => buildChecklist(auth.profile).every((c) => c.ok))
  const hasActive = computed(() =>
    proposals.value.some((p) => ACTIVE_STATUSES.includes(p.status as (typeof ACTIVE_STATUSES)[number])),
  )
  const hasApproved = computed(() =>
    proposals.value.some((p) => p.status === 'approved' || p.status === 'completed'),
  )
  const canCreate = computed(() => eligible.value && !hasActive.value && !hasApproved.value)

  const disabledHint = computed(() => {
    if (!eligible.value) {
      return 'Lengkapi verifikasi kelayakan terlebih dahulu untuk mengajukan judul.'
    }
    if (hasApproved.value) {
      return 'Anda sudah memiliki judul yang disetujui pada tahun akademik ini.'
    }
    if (hasActive.value) {
      return 'Anda masih memiliki pengajuan yang sedang berjalan.'
    }
    return ''
  })

  return { eligible, hasActive, hasApproved, canCreate, disabledHint }
}

/** Registers the center-nav "Ajukan" FAB while enabled and the host view is mounted. */
export function useStudentProposalFab(
  proposals: Ref<Proposal[]>,
  enabled: Ref<boolean> = ref(true),
) {
  const router = useRouter()
  const studentNav = useStudentNavStore()
  const { canCreate, disabledHint } = useStudentProposalGate(proposals)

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
