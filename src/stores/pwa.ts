import { defineStore } from 'pinia'
import { ref } from 'vue'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export const usePwaStore = defineStore('pwa', () => {
  const deferred = ref<BeforeInstallPromptEvent | null>(null)
  const canInstall = ref(false)
  const installed = ref(false)
  let wired = false

  function setup() {
    if (wired) return
    wired = true
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      // iOS Safari standalone flag
      (window.navigator as unknown as { standalone?: boolean }).standalone
    ) {
      installed.value = true
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      deferred.value = e as BeforeInstallPromptEvent
      canInstall.value = true
    })
    window.addEventListener('appinstalled', () => {
      installed.value = true
      canInstall.value = false
      deferred.value = null
    })
  }

  async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!deferred.value) return 'unavailable'
    await deferred.value.prompt()
    const { outcome } = await deferred.value.userChoice
    canInstall.value = false
    deferred.value = null
    return outcome
  }

  return { canInstall, installed, setup, promptInstall }
})
