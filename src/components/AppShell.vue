<script setup lang="ts">
import { computed, provide, ref, useSlots, watch } from 'vue'
import { ArrowLeft, GraduationCap } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BottomNav from './BottomNav.vue'
import StudentSidebar from './StudentSidebar.vue'
import KaprodiSidebar from './KaprodiSidebar.vue'
import AdminSidebar from '@/features/admin/AdminSidebar.vue'
import type { UserRole } from '@/lib/supabase/types'
import { useStudentProposalFab } from '@/composables/useStudentProposalFab'
import { useMobileKeyboard } from '@/composables/useMobileKeyboard'
import { getCurrentAcademicPeriodId } from '@/lib/supabase/proposals'
import { useStudentProposalsStore } from '@/stores/studentProposals'
import { STUDENT_FAB_KEY } from '@/composables/studentFabContext'
import { useStudentNavStore } from '@/stores/studentNav'
import { storeToRefs } from 'pinia'

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    back?: boolean
    backTo?: string
    showLogout?: boolean
    nav?: UserRole | null
  }>(),
  { back: false, showLogout: false, nav: null },
)

const auth = useAuthStore()
const router = useRouter()
const slots = useSlots()
const studentNav = useStudentNavStore()
const { fab: studentFabState } = storeToRefs(studentNav)

const isStudentShell = computed(() => props.nav === 'student')
const hasActions = computed(() => Boolean(slots.actions))
const hasNav = computed(() => Boolean(props.nav))

const studentProposalsStore = useStudentProposalsStore()
const { proposals: studentProposals, ready: studentProposalsReady } =
  storeToRefs(studentProposalsStore)
const enableStudentFab = computed(() => props.nav === 'student')
const currentPeriodId = ref<string | null>(null)
const { canCreate, disabledHint } = useStudentProposalFab(
  studentProposals,
  enableStudentFab,
  currentPeriodId,
)
const proposalsReady = studentProposalsReady

provide(STUDENT_FAB_KEY, { canCreate, disabledHint, proposalsReady, proposals: studentProposals })

watch(
  () => [auth.userId, auth.role, props.nav] as const,
  async ([userId, role, nav], _, onCleanup) => {
    let active = true
    onCleanup(() => { active = false })
    if (!userId || role !== 'student') {
      studentProposalsStore.clear()
      currentPeriodId.value = null
      return
    }
    if (nav !== 'student') return
    const [period] = await Promise.all([
      getCurrentAcademicPeriodId().catch(() => null),
      studentProposalsStore.load(userId).catch(() => []),
    ])
    if (active) currentPeriodId.value = period
  },
  { immediate: true },
)

const { keyboardOpen } = useMobileKeyboard()

const mainPadding = computed(() => {
  if (keyboardOpen.value) return 'pb-4 lg:pb-8'
  if (hasActions.value && hasNav.value) return 'pb-40'
  if (hasActions.value) return 'pb-28'
  if (hasNav.value) {
    if (isStudentShell.value) {
      const mobilePad = studentFabState.value.visible ? 'pb-[6.5rem]' : 'pb-[4.75rem]'
      return `${mobilePad} lg:pb-8`
    }
    return 'pb-[4.75rem] lg:pb-8'
  }
  return 'pb-8'
})

const contentWidth = computed(() => {
  if (isStudentShell.value) return 'max-w-3xl lg:max-w-4xl'
  if (props.nav === 'admin') return 'max-w-3xl lg:max-w-none'
  if (props.nav === 'kaprodi') return 'max-w-3xl lg:max-w-5xl'
  return 'max-w-3xl'
})

const mainHorizontalPad = computed(() => {
  if (props.nav === 'admin') return 'px-4 lg:px-6 xl:px-8'
  return 'px-4'
})

function goBack() {
  if (props.backTo) {
    router.push({ name: props.backTo })
  } else if (window.history.length > 1) {
    router.back()
  } else {
    router.push('/beranda')
  }
}
</script>

<template>
  <div class="flex min-h-dvh bg-background">
    <StudentSidebar v-if="isStudentShell" />
    <KaprodiSidebar v-if="nav === 'kaprodi'" />
    <AdminSidebar v-if="nav === 'admin'" />

    <div class="flex min-w-0 flex-1 flex-col">
      <a
        href="#shell-main"
        class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-70 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-primary"
      >
        Langsung ke konten
      </a>
      <header
        class="sticky top-0 z-30 shrink-0 border-b border-outline-variant bg-surface"
      >
        <div
          class="mx-auto flex h-16 items-center justify-between gap-3 px-4"
          :class="contentWidth"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <button
              v-if="back"
              class="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-variant/60 active:scale-95"
              aria-label="Kembali"
              @click="goBack"
            >
              <ArrowLeft
                class="h-5 w-5"
                :stroke-width="2"
              />
            </button>
            <span
              v-else
              class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-container text-on-primary dark:text-on-primary-container lg:hidden"
            >
              <GraduationCap
                class="h-5 w-5"
                :stroke-width="1.75"
              />
            </span>
            <div class="min-w-0">
              <h1 class="truncate text-headline-md text-primary">
                {{ title }}
              </h1>
              <p
                v-if="subtitle"
                class="truncate text-label-sm text-on-surface-variant"
              >
                {{ subtitle }}
              </p>
            </div>
          </div>

          <!-- Page-specific actions only; Notifikasi / Profil / Keluar live in the sidebar (lg+) -->
          <div
            id="shell-header-actions"
            class="flex shrink-0 items-center gap-1"
          >
            <slot name="header-actions" />
          </div>
        </div>
      </header>

      <main
        id="shell-main"
        tabindex="-1"
        class="shell-main mx-auto w-full min-w-0 flex-1 overflow-x-clip py-5"
        :class="[contentWidth, mainPadding, mainHorizontalPad]"
      >
        <slot />
      </main>

      <div
        v-if="hasActions"
        class="shell-actions-bar fixed inset-x-0 z-40 border-t border-outline-variant bg-surface transition-transform duration-200 motion-reduce:transition-none"
        :class="[
          hasNav
            ? isStudentShell
              ? 'bottom-[4.75rem] lg:bottom-0'
              : 'bottom-14 lg:bottom-0'
            : 'bottom-0 pb-safe',
          keyboardOpen ? 'max-lg:translate-y-full max-lg:opacity-0 max-lg:pointer-events-none' : '',
        ]"
      >
        <div
          class="mx-auto w-full px-4 py-3"
          :class="contentWidth"
        >
          <slot name="actions" />
        </div>
      </div>

      <BottomNav
        v-if="nav"
        :role="nav"
      />
    </div>
  </div>
</template>
