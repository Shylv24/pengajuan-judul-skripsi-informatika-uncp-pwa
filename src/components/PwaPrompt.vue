<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { Download, RefreshCw, CheckCircle2, X, Share, Smartphone } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { usePwaStore } from '@/stores/pwa'
import { isAuthFlowRoute, snoozeInstallPrompt } from '@/lib/pwaInstall'

const pwa = usePwaStore()
const route = useRoute()
const { canInstall, iosGuide, promptVisible } = storeToRefs(pwa)
const showIosSteps = ref(false)
const offlineDismissed = ref(false)
const inTabShell = computed(() => route.meta.tabShell === true)
const hasActionBar = computed(() => route.name === 'proposal-form' || route.name === 'kaprodi-review')
let updateTimer: ReturnType<typeof setInterval> | undefined
let offlineTimer: ReturnType<typeof setTimeout> | undefined

const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_swUrl, registration) {
    if (registration) {
      clearInterval(updateTimer)
      updateTimer = setInterval(() => { void registration.update().catch(() => {}) }, 60 * 60 * 1000)
    }
  },
})

const showInstallBanner = computed(
  () =>
    promptVisible.value &&
    !needRefresh.value &&
    !isAuthFlowRoute(route.name as string | undefined) &&
    (canInstall.value || iosGuide.value),
)

const installTitle = computed(() =>
  iosGuide.value ? 'Tambahkan ke Layar Utama' : 'Pasang Aplikasi UNCP Skripsi',
)

const installBody = computed(() => {
  if (iosGuide.value) {
    return showIosSteps.value
      ? 'Ketuk ikon Share di Safari, lalu pilih "Tambahkan ke Layar Utama".'
      : 'Akses lebih cepat seperti aplikasi native — tanpa membuka browser setiap kali.'
  }
  return 'Simpan di layar utama untuk akses cepat, notifikasi, dan mode offline.'
})

watch([offlineReady, inTabShell], ([ready, insideShell]) => {
  clearTimeout(offlineTimer)
  if (ready && insideShell && !offlineDismissed.value) {
    offlineTimer = setTimeout(() => { offlineDismissed.value = true }, 6_000)
  }
}, { immediate: true })

onBeforeUnmount(() => {
  clearTimeout(offlineTimer)
  clearInterval(updateTimer)
})

async function install() {
  if (iosGuide.value) {
    if (showIosSteps.value) {
      dismissInstall('later')
      return
    }
    showIosSteps.value = true
    return
  }
  const outcome = await pwa.promptInstall()
  if (outcome === 'dismissed') dismissInstall('later')
  if (outcome === 'accepted') pwa.hidePrompt()
}

function dismissInstall(kind: 'later' | 'dismiss') {
  snoozeInstallPrompt(kind)
  showIosSteps.value = false
  pwa.hidePrompt()
}

function reload() {
  void updateServiceWorker(true)
}
</script>

<template>
  <div
    class="pointer-events-none pwa-prompt-layer fixed inset-x-0 z-[65] flex flex-col items-center gap-2 px-3"
    :class="hasActionBar
      ? 'bottom-[calc(env(safe-area-inset-bottom)+8rem)]'
      : inTabShell
        ? 'bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] lg:bottom-6'
        : 'bottom-[calc(env(safe-area-inset-bottom)+1rem)] lg:bottom-6'"
  >
    <!-- Update available -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-4 opacity-0"
    >
      <div
        v-if="needRefresh"
        class="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-secondary/40 bg-surface p-3 shadow-2xl"
        role="alert"
      >
        <span
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary-container text-on-secondary-container"
        >
          <RefreshCw
            class="h-5 w-5"
            :stroke-width="2"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-body-sm font-semibold text-primary">
            Versi baru tersedia
          </p>
          <p class="text-caption text-on-surface-variant">
            Muat ulang untuk memperbarui aplikasi.
          </p>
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
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-4 opacity-0"
    >
      <div
        v-if="showInstallBanner"
        class="pointer-events-auto w-full max-w-md overflow-hidden rounded-2xl border border-secondary/40 bg-surface shadow-2xl"
        role="region"
        aria-labelledby="pwa-install-title"
        aria-describedby="pwa-install-desc"
      >
        <div class="flex items-start gap-3 p-3">
          <img
            src="/pwa-icon.svg"
            alt=""
            class="h-11 w-11 shrink-0 rounded-xl shadow-sm"
            width="44"
            height="44"
          >
          <div class="min-w-0 flex-1">
            <p
              id="pwa-install-title"
              class="text-body-sm font-semibold text-primary"
            >
              {{ installTitle }}
            </p>
            <p
              id="pwa-install-desc"
              class="mt-0.5 text-caption text-on-surface-variant"
            >
              {{ installBody }}
            </p>
          </div>
          <button
            type="button"
            class="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-variant/60"
            aria-label="Tutup"
            @click="dismissInstall('dismiss')"
          >
            <X
              class="h-4 w-4"
              :stroke-width="2"
            />
          </button>
        </div>

        <div
          v-if="iosGuide && showIosSteps"
          class="flex items-center gap-2 border-t border-secondary/15 bg-surface-container-low/50 px-3 py-2.5 text-caption text-on-surface-variant"
        >
          <Share
            class="h-4 w-4 shrink-0 text-secondary"
            :stroke-width="2"
          />
          <span>Share</span>
          <span aria-hidden="true">→</span>
          <Smartphone
            class="h-4 w-4 shrink-0 text-secondary"
            :stroke-width="2"
          />
          <span>Tambahkan ke Layar Utama</span>
        </div>

        <div class="flex items-center justify-end gap-2 border-t border-secondary/15 px-3 py-2.5">
          <button
            type="button"
            class="min-h-11 rounded-lg px-3 py-1.5 text-label-sm font-semibold text-on-surface-variant hover:bg-surface-variant/50 active:scale-95"
            @click="dismissInstall('later')"
          >
            Nanti
          </button>
          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-label-sm font-bold text-on-primary active:scale-95"
            @click="install"
          >
            <Download
              v-if="!iosGuide"
              class="h-4 w-4"
              :stroke-width="2"
            />
            <Share
              v-else
              class="h-4 w-4"
              :stroke-width="2"
            />
            {{
              iosGuide
                ? showIosSteps
                  ? 'Mengerti'
                  : 'Cara Pasang'
                : 'Pasang'
            }}
          </button>
        </div>
      </div>
    </Transition>

    <!-- Offline ready -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-4 opacity-0"
    >
      <div
        v-if="offlineReady && inTabShell && !needRefresh && !showInstallBanner && !offlineDismissed"
        class="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-secondary/40 bg-surface p-3 shadow-2xl"
        role="status"
      >
        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success text-on-success">
          <CheckCircle2
            class="h-5 w-5"
            :stroke-width="2"
          />
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-body-sm font-semibold text-primary">
            Siap digunakan offline
          </p>
          <p class="text-caption text-on-surface-variant">
            Aplikasi tersimpan di perangkat Anda.
          </p>
        </div>
        <button
          type="button"
          class="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-variant/60"
          aria-label="Tutup"
          @click="offlineDismissed = true"
        >
          <X
            class="h-4 w-4"
            :stroke-width="2"
          />
        </button>
      </div>
    </Transition>
  </div>
</template>
