/** Path to the Workbox-generated service worker (vite-plugin-pwa). */
export const SERVICE_WORKER_URL = '/sw.js'

/**
 * Map browser/service-worker errors to actionable Bahasa Indonesia copy.
 * Notification permission and service-worker permission are separate in Chrome.
 */
export function formatServiceWorkerError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err)
  const lower = raw.toLowerCase()

  if (lower.includes('denied permission to use service worker')) {
    return new Error(
      'Browser memblokir Service Worker untuk situs ini (bukan izin notifikasi). ' +
        'Klik ikon gembok di bilah alamat → izinkan JavaScript & Cookies untuk situs ini, ' +
        'lalu muat ulang. Jika pakai Brave/Edge, longgarkan pelindung privasi untuk domain ini.',
    )
  }
  if (lower.includes('404') || lower.includes('bad http response code')) {
    return new Error('Berkas Service Worker (/sw.js) belum siap. Muat ulang halaman (F5), lalu coba lagi.')
  }
  if (lower.includes('failed to register') || lower.includes('serviceworker')) {
    return new Error(
      'Service worker gagal didaftarkan. Pastikan situs dibuka lewat HTTPS / localhost, cookies tidak diblokir, lalu muat ulang halaman.',
    )
  }
  if (lower.includes('timeout')) {
    return new Error('Service worker belum siap. Tunggu beberapa detik, muat ulang, lalu coba lagi.')
  }

  return err instanceof Error ? err : new Error(raw || 'Gagal mengakses service worker.')
}

function waitForActiveWorker(reg: ServiceWorkerRegistration): Promise<ServiceWorkerRegistration> {
  if (reg.active) return Promise.resolve(reg)

  const worker = reg.installing ?? reg.waiting
  if (!worker) {
    return navigator.serviceWorker.ready.catch((e) => {
      throw formatServiceWorkerError(e)
    })
  }

  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error('Service worker timeout — muat ulang halaman lalu coba lagi.'))
    }, 20_000)

    worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') {
        window.clearTimeout(timeout)
        resolve(reg)
      }
      if (worker.state === 'redundant') {
        window.clearTimeout(timeout)
        reject(new Error('Service worker gagal diaktifkan. Muat ulang halaman.'))
      }
    })
  })
}

/**
 * Ensure `/sw.js` is registered and active before push subscribe or offline sync.
 * Idempotent — safe to call multiple times.
 */
export async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Browser tidak mendukung service worker.')
  }

  try {
    let reg = await navigator.serviceWorker.getRegistration()
    if (!reg) {
      reg = await navigator.serviceWorker.register(SERVICE_WORKER_URL, { 
        scope: '/',
        type: import.meta.env.DEV ? 'module' : 'classic'
      })
    }
    return await waitForActiveWorker(reg)
  } catch (err) {
    throw formatServiceWorkerError(err)
  }
}
