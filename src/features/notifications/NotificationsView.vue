<script setup lang="ts">
import { onActivated } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCircle2, FilePen, XCircle, Info, BellOff } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useNotificationStore, type NotificationItem, type NotificationKind } from '@/stores/notifications'
import { relativeTime } from '@/lib/format'
import AppButton from '@/components/AppButton.vue'

defineOptions({ name: 'NotificationsView' })

const auth = useAuthStore()
const router = useRouter()
const notifications = useNotificationStore()
const { items, loading, error, unreadCount } = storeToRefs(notifications)

const kindStyle: Record<NotificationKind, { icon: typeof Info; iconClass: string }> = {
  success: { icon: CheckCircle2, iconClass: 'bg-secondary-container text-on-secondary-container' },
  revision: {
    icon: FilePen,
    iconClass: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  },
  error: { icon: XCircle, iconClass: 'bg-error-container text-on-error-container' },
  info: { icon: Info, iconClass: 'bg-surface-container-high text-on-surface-variant' },
}

function openNotification(n: NotificationItem) {
  notifications.markRead(n.id)
  if (n.routeName) {
    router.push({
      name: n.routeName,
      params: n.routeParams ?? {},
      query: n.routeQuery ?? {},
    })
  }
}

/** Opening the notification center counts as read — clear badge immediately, then sync. */
async function onNotificationsOpen() {
  notifications.markAllRead()
  await notifications.refresh(auth.role, auth.userId)
  notifications.markAllRead()
}

onActivated(onNotificationsOpen)
</script>

<template>
  <div>
    <AppButton
      v-if="unreadCount > 0"
      class="mb-3"
      variant="ghost"
      @click="notifications.markAllRead()"
    >
      Tandai Semua Dibaca
    </AppButton>
    <div
      v-if="error"
      class="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface p-4"
      role="status"
    >
      <p class="text-body-sm text-on-surface-variant">
        Notifikasi belum dapat diperbarui.
      </p>
      <AppButton
        variant="ghost"
        @click="onNotificationsOpen"
      >
        Coba Lagi
      </AppButton>
    </div>

    <div
      v-if="loading && !items.length"
      class="space-y-2"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="h-20 animate-pulse rounded-2xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul
      v-else-if="items.length"
      class="divide-y divide-outline-variant overflow-hidden rounded-2xl border border-outline-variant bg-surface"
    >
      <li
        v-for="n in items"
        :key="n.id"
      >
        <button
          type="button"
          class="flex w-full items-start gap-3 p-4 text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
          @click="openNotification(n)"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            :class="kindStyle[n.kind].iconClass"
            aria-hidden="true"
          >
            <component
              :is="kindStyle[n.kind].icon"
              class="h-5 w-5"
              :stroke-width="2"
            />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-baseline justify-between gap-x-2">
              <span class="flex items-center gap-2 wrap-anywhere text-body-md font-semibold text-primary">
                {{ n.title }}
                <span
                  v-if="!n.read"
                  class="h-2 w-2 shrink-0 rounded-full bg-error"
                ><span class="sr-only">Belum dibaca</span></span>
              </span>
              <span class="shrink-0 text-caption text-on-surface-variant">
                {{ relativeTime(n.time) }}
              </span>
            </span>
            <span class="mt-0.5 block wrap-anywhere text-body-sm text-on-surface-variant">
              {{ n.body }}
            </span>
          </span>
        </button>
      </li>
    </ul>

    <div
      v-else-if="!error"
      class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-secondary/40 bg-surface/60 py-16 text-center"
    >
      <div class="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-high text-secondary">
        <BellOff
          class="h-7 w-7"
          :stroke-width="1.5"
        />
      </div>
      <p class="text-body-md font-semibold text-primary">
        Belum ada notifikasi
      </p>
      <p class="max-w-[240px] text-body-sm text-on-surface-variant">
        Pembaruan status pengajuan akan muncul di sini.
      </p>
    </div>
  </div>
</template>
