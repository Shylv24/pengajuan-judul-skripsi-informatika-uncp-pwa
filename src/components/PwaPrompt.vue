<script setup lang="ts">
import { ref } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { Download, RefreshCw, CheckCircle2, X } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { usePwaStore } from '@/stores/pwa'

const INSTALL_DISMISS_KEY = 'uncp-install-dismissed'

const pwa = usePwaStore()
const { canInstall } = storeToRefs(pwa)
const installDismissed = ref(Boolean(localStorage.getItem(INSTALL_DISMISS_KEY)))

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_swUrl, registration) {
    // Check for a fresh Service Worker every hour while the app is open.
    if (registration) {
      window.setInterval(() => void registration.update(), 60 * 60 * 1000)
    }
  },
})

async function install() {
  const outcome = await pwa.promptInstall()
  if (outcome === 'dismissed') dismissInstall()
}

function dismissInstall() {
  installDismissed.value = true
  try {
    localStorage.setItem(INSTALL_DISMISS_KEY, '1')
  } catch {
    // best-effort
  }
}

function reload() {
  void updateServiceWorker(true)
}
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 z-[65] flex flex-col items-center gap-2 px-3"
    style="bottom: calc(env(safe-area-inset-bottom) + 5.5rem)"
  >
    <!-- Update available -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
    >
      <div
        v-if="needRefresh"
        class="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-secondary/40 bg-surface p-3 shadow-2xl"
        role="alert"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
          <RefreshCw class="h-5 w-5" :stroke-width="2" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-body-sm font-semibold text-primary">Versi baru tersedia</p>
          <p class="text-caption text-on-surface-variant">Muat ulang untuk memperbarui aplikasi.</p>
        </div>
        <button
          class="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-label-sm font-bold text-on-primary active:scale-95"
          @click="reload"
        >
          Muat Ulang
        </button>
      </div>
    </Transition>

    <!-- Install prompt -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
    >
      <div
        v-if="canInstall && !installDismissed && !needRefresh"
        class="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-secondary/40 bg-surface p-3 shadow-2xl"
        role="alert"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary">
          <Download class="h-5 w-5" :stroke-width="2" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-body-sm font-semibold text-primary">Pasang Aplikasi</p>
          <p class="text-caption text-on-surface-variant">
            Akses lebih cepat langsung dari layar utama.
          </p>
        </div>
        <button
          class="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-label-sm font-bold text-on-primary active:scale-95"
          @click="install"
        >
          Pasang
        </button>
        <button
          class="shrink-0 rounded-full p-1 text-on-surface-variant hover:bg-surface-variant/60"
          aria-label="Tutup"
          @click="dismissInstall"
        >
          <X class="h-4 w-4" :stroke-width="2" />
        </button>
      </div>
    </Transition>

    <!-- Offline ready -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
    >
      <div
        v-if="offlineReady && !needRefresh"
        class="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-secondary/40 bg-surface p-3 shadow-2xl"
        role="status"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success text-white">
          <CheckCircle2 class="h-5 w-5" :stroke-width="2" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-body-sm font-semibold text-primary">Siap digunakan offline</p>
          <p class="text-caption text-on-surface-variant">Aplikasi tersimpan di perangkat Anda.</p>
        </div>
        <button
          class="shrink-0 rounded-full p-1 text-on-surface-variant hover:bg-surface-variant/60"
          aria-label="Tutup"
          @click="offlineReady = false"
        >
          <X class="h-4 w-4" :stroke-width="2" />
        </button>
      </div>
    </Transition>
  </div>
</template>
