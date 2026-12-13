<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, LogOut, User } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useNotificationStore } from '@/stores/notifications'
import { loginRouteNameForRole } from '@/lib/staffPortal'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'
import ConfirmModal from '@/components/ConfirmModal.vue'

const { showLinks, showLogout } = withDefaults(
  defineProps<{
    /** Show Notifikasi + Profil links (admin/kaprodi). Student already has these in main nav. */
    showLinks?: boolean
    showLogout?: boolean
  }>(),
  { showLinks: true, showLogout: true },
)

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const notifications = useNotificationStore()
const { unreadCount } = storeToRefs(notifications)

const activeKey = computed(() => {
  if (route.name === 'notifications') return 'notifications'
  if (route.name === 'profile') return 'profile'
  return ''
})

function isActive(name: string): boolean {
  return activeKey.value === name
}

const showLogoutConfirm = ref(false)
const logoutBusy = ref(false)

async function logout() {
  if (logoutBusy.value) return
  logoutBusy.value = true
  try {
    const role = auth.role
    await auth.signOut()
    showLogoutConfirm.value = false
    await router.push({ name: loginRouteNameForRole(role) })
  } finally {
    logoutBusy.value = false
  }
}
</script>

<template>
  <div class="desktop-sidebar__account">
    <NavSlidingHighlight
      v-if="showLinks"
      :active-key="activeKey"
      variant="secondary-container"
      class="flex flex-col gap-0.5"
    >
      <RouterLink
        data-nav-key="notifications"
        :to="{ name: 'notifications' }"
        title="Notifikasi"
        class="desktop-sidebar__item"
        :class="
          isActive('notifications')
            ? 'font-semibold text-on-secondary-container'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <span class="relative shrink-0">
          <Bell
            class="h-5 w-5"
            :stroke-width="isActive('notifications') ? 2.25 : 1.75"
          />
          <span
            v-if="unreadCount > 0"
            class="absolute -right-1 -top-1 z-30 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error"
          >
            {{ unreadCount > 9 ? '9+' : unreadCount }}
          </span>
        </span>
        <span class="desktop-sidebar__item-label">Notifikasi</span>
      </RouterLink>
      <RouterLink
        data-nav-key="profile"
        :to="{ name: 'profile' }"
        title="Profil"
        class="desktop-sidebar__item"
        :class="
          isActive('profile')
            ? 'font-semibold text-on-secondary-container'
            : 'text-on-surface-variant hover:text-on-surface'
        "
      >
        <User
          class="h-5 w-5 shrink-0"
          :stroke-width="isActive('profile') ? 2.25 : 1.75"
        />
        <span class="desktop-sidebar__item-label">Profil</span>
      </RouterLink>
    </NavSlidingHighlight>

    <button
      v-if="showLogout"
      type="button"
      title="Keluar"
      class="desktop-sidebar__item w-full text-on-surface-variant hover:text-error disabled:opacity-50"
      aria-label="Keluar"
      :disabled="logoutBusy"
      @click="showLogoutConfirm = true"
    >
      <LogOut
        class="h-5 w-5 shrink-0"
        :stroke-width="1.75"
      />
      <span class="desktop-sidebar__item-label">Keluar</span>
    </button>

    <ConfirmModal
      :open="showLogoutConfirm"
      title="Keluar dari akun?"
      confirm-label="Keluar"
      variant="danger"
      :loading="logoutBusy"
      @confirm="logout"
      @cancel="showLogoutConfirm = false"
    >
      Anda akan keluar dari sesi ini dan kembali ke halaman masuk.
    </ConfirmModal>
  </div>
</template>
