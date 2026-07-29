<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import { useAuthStore } from '@/stores/auth'
import { applyShellMetaFromRoute, useShellChrome } from '@/composables/useShellChrome'
import type { UserRole } from '@/lib/supabase/types'

defineOptions({ name: 'TabShellLayout' })

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { title, subtitle, showLogout } = useShellChrome()

const nav = computed<UserRole | null>(() => {
  const role = auth.role
  if (!role) return null
  if (role === 'student' || role === 'kaprodi' || role === 'admin') return role
  return null
})

function shellMetaFor(name: typeof route.name) {
  if (!name || typeof name !== 'string') return {}
  const resolved = router.resolve({ name })
  const leaf = resolved.matched[resolved.matched.length - 1]
  return leaf?.meta ?? {}
}

function syncChromeFromRoute(name: typeof route.name) {
  const meta = shellMetaFor(name)
  applyShellMetaFromRoute({
    shellTitle: meta.shellTitle as string | undefined,
    shellSubtitle: meta.shellSubtitle as string | undefined,
    shellLogout: meta.shellLogout as boolean | undefined,
  })
}

const shellTitle = computed(() => {
  if (title.value) return title.value
  const meta = shellMetaFor(route.name)
  const metaTitle = meta.shellTitle
  if (typeof metaTitle === 'string' && metaTitle !== '__dynamic__') return metaTitle
  return 'UNCP Skripsi'
})

watch(
  () => route.name,
  (name) => {
    syncChromeFromRoute(name)
  },
  { immediate: true },
)
</script>

<template>
  <AppShell
    :title="shellTitle"
    :subtitle="subtitle"
    :nav="nav"
    :show-logout="showLogout"
  >
    <RouterView v-slot="{ Component: Child }">
      <div class="shell-page-host">
        <!-- Keyed component inside keep-alive: cache tab views without wrapping Transition
             (wrapping Transition breaks caching; mode="out-in" deadlocks leaving Profile). -->
        <keep-alive :max="8">
          <component
            :is="Child"
            v-if="Child"
            :key="route.name"
            class="shell-tab-pane"
          />
        </keep-alive>
      </div>
    </RouterView>
  </AppShell>
</template>
