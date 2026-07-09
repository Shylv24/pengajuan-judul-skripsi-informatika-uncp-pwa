<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { ArrowLeft, GraduationCap, LogOut } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import BottomNav from './BottomNav.vue'
import type { UserRole } from '@/lib/supabase/types'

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

const hasActions = computed(() => Boolean(slots.actions))
const hasNav = computed(() => Boolean(props.nav))

const mainPadding = computed(() => {
  if (hasActions.value && hasNav.value) return 'pb-40'
  if (hasActions.value) return 'pb-28'
  if (hasNav.value) return 'pb-24'
  return 'pb-8'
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
  await auth.signOut()
  router.push({ name: 'login' })
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-background">
    <header
      class="sticky top-0 z-40 border-b border-secondary/50 bg-surface/95 backdrop-blur-md"
    >
      <div class="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4">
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
            class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-container text-on-primary"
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

        <div class="flex shrink-0 items-center gap-1">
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

    <main class="mx-auto w-full max-w-3xl flex-1 px-4 py-5" :class="mainPadding">
      <slot />
    </main>

    <div
      v-if="hasActions"
      class="fixed inset-x-0 z-40 border-t border-secondary/50 bg-surface/95 backdrop-blur-md"
      :class="hasNav ? 'bottom-14' : 'bottom-0 pb-safe'"
    >
      <div class="mx-auto w-full max-w-3xl px-4 py-3">
        <slot name="actions" />
      </div>
    </div>

    <BottomNav v-if="nav" :role="nav" />
  </div>
</template>
