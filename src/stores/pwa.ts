import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { isIosInstallable, isStandaloneMode } from '@/lib/pwaInstall'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export const usePwaStore = defineStore('pwa', () => {
  const deferred = ref<BeforeInstallPromptEvent | null>(null)
  const canInstall = ref(false)
  const installed = ref(false)
  const iosGuide = ref(false)
  const promptVisible = ref(false)
  let wired = false

  const canOfferInstall = computed(
    () => !installed.value && (canInstall.value || iosGuide.value),
  )

  function refreshEnvironment() {
    installed.value = isStandaloneMode()
    iosGuide.value = !installed.value && isIosInstallable()
  }

  function setup() {
    if (wired) return
    wired = true
    refreshEnvironment()

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      deferred.value = e as BeforeInstallPromptEvent
      canInstall.value = true
    })

    window.addEventListener('appinstalled', () => {
      installed.value = true
      canInstall.value = false
      iosGuide.value = false
      promptVisible.value = false
      deferred.value = null
    })

    window.matchMedia('(display-mode: standalone)').addEventListener('change', refreshEnvironment)
  }

  function showPrompt() {
    if (canOfferInstall.value) promptVisible.value = true
  }

  function hidePrompt() {
    promptVisible.value = false
  }

  async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!deferred.value) return 'unavailable'
    await deferred.value.prompt()
    const { outcome } = await deferred.value.userChoice
    canInstall.value = false
    deferred.value = null
    if (outcome === 'accepted') {
      installed.value = true
      promptVisible.value = false
    }
    return outcome
  }

  return {
    canInstall,
    installed,
    iosGuide,
    promptVisible,
    canOfferInstall,
    setup,
    showPrompt,
    hidePrompt,
    promptInstall,
    refreshEnvironment,
  }
})
