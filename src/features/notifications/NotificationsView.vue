<script setup lang="ts">
import { onActivated } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCircle2, FilePen, XCircle, Info, BellOff } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useNotificationStore, type NotificationItem, type NotificationKind } from '@/stores/notifications'
import { relativeTime } from '@/lib/format'

defineOptions({ name: 'NotificationsView' })

const auth = useAuthStore()
const router = useRouter()
const notifications = useNotificationStore()
const { items, loading, unreadCount } = storeToRefs(notifications)

const kindStyle: Record<NotificationKind, { icon: typeof Info; iconClass: string; bar: string }> = {
  success: { icon: CheckCircle2, iconClass: 'bg-secondary-container text-on-secondary-container', bar: 'bg-success' },
  revision: {
    icon: FilePen,
    iconClass: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    bar: 'bg-tertiary-fixed-dim',
  },
  error: { icon: XCircle, iconClass: 'bg-error-container text-error', bar: 'bg-error' },
  info: { icon: Info, iconClass: 'bg-primary-fixed text-primary-container', bar: 'bg-primary' },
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
    <Teleport to="#shell-header-actions">
      <button
        v-if="unreadCount > 0"
        class="rounded-lg px-2.5 py-1.5 text-label-sm font-semibold text-secondary hover:bg-secondary-container/50"
        @click="notifications.markAllRead()"
      >
        Tandai dibaca
      </button>
    </Teleport>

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
      class="stagger space-y-2.5"
    >
      <li
        v-for="n in items"
        :key="n.id"
        class="relative flex cursor-pointer items-start gap-3 overflow-hidden rounded-2xl border border-secondary/20 p-4 transition-colors"
        :class="n.read ? 'bg-surface/70' : 'bg-surface'"
        @click="openNotification(n)"
      >
        <span
          class="absolute inset-y-0 left-0 w-1"
          :class="kindStyle[n.kind].bar"
        />
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          :class="kindStyle[n.kind].iconClass"
        >
          <component
            :is="kindStyle[n.kind].icon"
            class="h-5 w-5"
            :stroke-width="2"
          />
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex items-start justify-between gap-2">
            <h3 class="flex items-center gap-2 text-body-md font-bold text-primary">
              {{ n.title }}
              <span
                v-if="!n.read"
                class="h-2 w-2 shrink-0 rounded-full bg-error"
              />
            </h3>
            <span class="shrink-0 text-caption text-on-surface-variant">
              {{ relativeTime(n.time) }}
            </span>
          </div>
          <p class="mt-0.5 line-clamp-3 text-body-sm text-on-surface-variant">
            {{ n.body }}
          </p>
        </div>
      </li>
    </ul>

    <div
      v-else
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
