import { onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { usePwaStore } from '@/stores/pwa'
import {
  incrementVisitCount,
  isAuthFlowRoute,
  isInstallSnoozed,
  PWA_PROMPT_AFTER_LOGIN_MS,
  PWA_PROMPT_DELAY_MS,
} from '@/lib/pwaInstall'

/**
 * Schedules the PWA install banner after the app is usable — not on cold auth screens,
 * and not while the user has snoozed the prompt.
 */
export function usePwaInstallPrompt() {
  const pwa = usePwaStore()
  const auth = useAuthStore()
  const route = useRoute()

  let openTimer: ReturnType<typeof setTimeout> | null = null
  let loginTimer: ReturnType<typeof setTimeout> | null = null

  function clearOpenTimer() {
    if (openTimer !== null) {
      clearTimeout(openTimer)
      openTimer = null
    }
  }

  function clearLoginTimer() {
    if (loginTimer !== null) {
      clearTimeout(loginTimer)
      loginTimer = null
    }
  }

  function canScheduleNow(): boolean {
    return (
      pwa.canOfferInstall &&
      !isInstallSnoozed() &&
      !isAuthFlowRoute(route.name as string | undefined)
    )
  }

  function scheduleOpenPrompt(delay = PWA_PROMPT_DELAY_MS) {
    clearOpenTimer()
    if (!canScheduleNow()) return

    openTimer = setTimeout(() => {
      openTimer = null
      if (canScheduleNow()) pwa.showPrompt()
    }, delay)
  }

  function scheduleAfterLogin() {
    clearLoginTimer()
    if (!pwa.canOfferInstall || isInstallSnoozed()) return

    loginTimer = setTimeout(() => {
      loginTimer = null
      if (canScheduleNow()) pwa.showPrompt()
    }, PWA_PROMPT_AFTER_LOGIN_MS)
  }

  onMounted(() => {
    incrementVisitCount()
    scheduleOpenPrompt()
  })

  watch(
    () => route.name,
    (name) => {
      if (isAuthFlowRoute(name as string | undefined)) {
        clearOpenTimer()
        clearLoginTimer()
        if (pwa.promptVisible) pwa.hidePrompt()
        return
      }
      if (pwa.promptVisible) return
      scheduleOpenPrompt(PWA_PROMPT_DELAY_MS)
    },
  )

  watch(
    () => auth.userId,
    (userId, prev) => {
      if (userId && !prev) scheduleAfterLogin()
    },
  )

  watch(
    () => pwa.canOfferInstall,
    (offer) => {
      if (offer && !pwa.promptVisible && !isInstallSnoozed()) {
        scheduleOpenPrompt(PWA_PROMPT_DELAY_MS)
      }
    },
  )

  onUnmounted(() => {
    clearOpenTimer()
    clearLoginTimer()
  })
}
