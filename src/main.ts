import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import { router } from './router'
import './style.css'

// Register the Workbox SW as early as possible (push + offline depend on it).
registerSW({ immediate: true })

const app = createApp(App)
app.use(createPinia())
app.use(router)

// Fluid intro: keep the branded splash on screen for a minimum beat, then
// fade it out once the initial route (and auth bootstrap) has resolved.
const MIN_SPLASH_MS = 1400
const splashStart = performance.now()
let splashDismissed = false

function dismissSplash() {
  if (splashDismissed) return
  splashDismissed = true
  const el = document.getElementById('app-splash')
  if (!el) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const wait = reduceMotion ? 0 : Math.max(0, MIN_SPLASH_MS - (performance.now() - splashStart))
  window.setTimeout(() => {
    el.classList.add('is-hidden')
    window.setTimeout(() => el.remove(), 650)
  }, wait)
}

app.mount('#app')

router.isReady().then(dismissSplash).catch(dismissSplash)
// Safety net: never let the splash trap the user if bootstrap stalls.
window.setTimeout(dismissSplash, 6000)
