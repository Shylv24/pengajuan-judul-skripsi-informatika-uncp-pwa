import { onMounted, onUnmounted, ref } from 'vue'

/** Tailwind `lg` breakpoint — keep in sync with layout (sidebar vs bottom nav). */
const DESKTOP_QUERY = '(min-width: 1024px)'

export function useIsDesktop() {
  const isDesktop = ref(false)
  let mq: MediaQueryList | null = null

  function sync() {
    isDesktop.value = mq?.matches ?? false
  }

  onMounted(() => {
    mq = window.matchMedia(DESKTOP_QUERY)
    sync()
    mq.addEventListener('change', sync)
  })

  onUnmounted(() => {
    mq?.removeEventListener('change', sync)
  })

  return { isDesktop }
}
