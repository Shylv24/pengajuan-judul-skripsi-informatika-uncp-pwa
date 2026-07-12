<script setup lang="ts">
import { computed, ref, provide, useSlots, watch } from 'vue'
import { ArrowLeft, GraduationCap, LogOut } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BottomNav from './BottomNav.vue'
import StudentSidebar from './StudentSidebar.vue'
import AdminSidebar from '@/features/admin/AdminSidebar.vue'
import StaffHeaderActions from './StaffHeaderActions.vue'
import type { UserRole } from '@/lib/supabase/types'
import type { Proposal } from '@/lib/supabase/types'
import { loginRouteNameForRole } from '@/lib/staffPortal'
import { listMyProposals } from '@/lib/supabase/proposals'
import { useStudentProposalFab } from '@/composables/useStudentProposalFab'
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
const isStaffShell = computed(() => props.nav === 'kaprodi' || props.nav === 'admin')
const hasActions = computed(() => Boolean(slots.actions))
const hasNav = computed(() => Boolean(props.nav))

const studentProposals = ref<Proposal[]>([])
const studentProposalsLoading = ref(false)
const enableStudentFab = computed(() => props.nav === 'student')
const { canCreate, disabledHint } = useStudentProposalFab(studentProposals, enableStudentFab)
const proposalsReady = computed(() => !studentProposalsLoading.value)

provide(STUDENT_FAB_KEY, { canCreate, disabledHint, proposalsReady, proposals: studentProposals })

watch(
  () => [auth.userId, props.nav] as const,
  async ([userId, nav]) => {
    if (nav !== 'student' || !userId) {
      studentProposals.value = []
      studentProposalsLoading.value = false
      return
    }
    studentProposalsLoading.value = true
    try {
      studentProposals.value = await listMyProposals(userId)
    } finally {
      studentProposalsLoading.value = false
    }
  },
  { immediate: true },
)

const mainPadding = computed(() => {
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

async function logout() {
  const role = auth.role
  await auth.signOut()
  router.push({ name: loginRouteNameForRole(role) })
}
</script>

<template>
  <div class="flex min-h-dvh bg-background">
    <!-- Reserve collapsed rail width; actual sidebar is fixed so it stays while scrolling -->
    <div
      v-if="isStudentShell || nav === 'admin'"
      class="hidden w-[4.75rem] shrink-0 lg:block"
      aria-hidden="true"
    />

    <StudentSidebar v-if="isStudentShell" />
    <AdminSidebar v-if="nav === 'admin'" />

    <div class="flex min-w-0 flex-1 flex-col overflow-x-hidden">
      <header
        class="sticky top-0 z-30 border-b border-secondary/50 bg-surface/95 backdrop-blur-md"
      >
        <div
          class="mx-auto flex h-16 items-center justify-between gap-3 px-4"
          :class="contentWidth"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <button
              v-if="back"
              class="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-variant/60 active:scale-95"
              aria-label="Kembali"
              @click="goBack"
            >
              <ArrowLeft class="h-5 w-5" :stroke-width="2" />
            </button>
            <span
              v-else
              class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-container text-on-primary lg:hidden"
            >
              <GraduationCap class="h-5 w-5" :stroke-width="1.75" />
            </span>
            <div class="min-w-0">
              <h1 class="truncate text-headline-md text-primary">{{ title }}</h1>
              <p v-if="subtitle" class="truncate text-label-sm text-on-surface-variant">
                {{ subtitle }}
              </p>
            </div>
          </div>

          <div id="shell-header-actions" class="flex shrink-0 items-center gap-1">
            <StaffHeaderActions v-if="isStaffShell" class="hidden lg:flex" />
            <slot name="header-actions" />
            <button
              v-if="showLogout"
              class="flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-variant/60 active:scale-95"
              aria-label="Keluar"
              @click="logout"
            >
              <LogOut class="h-5 w-5" :stroke-width="1.75" />
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto w-full flex-1 py-5" :class="[contentWidth, mainPadding, mainHorizontalPad]">
        <slot />
      </main>

      <div
        v-if="hasActions"
        class="fixed inset-x-0 z-40 border-t border-secondary/50 bg-surface/95 backdrop-blur-md"
        :class="
          hasNav
            ? isStudentShell
              ? 'bottom-[4.75rem] lg:bottom-0'
              : 'bottom-14 lg:bottom-0'
            : 'bottom-0 pb-safe'
        "
      >
        <div class="mx-auto w-full px-4 py-3" :class="contentWidth">
          <slot name="actions" />
        </div>
      </div>

      <BottomNav v-if="nav" :role="nav" />
    </div>
  </div>
</template>
