/* eslint-disable no-undef */
// Extra service-worker logic imported into the Workbox-generated SW
// (see vite.config.ts -> workbox.importScripts). Precaching and runtime
// caching remain owned by the generated SW; this file only adds Web Push
// display + notification-click navigation.

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { title: 'UNCP Skripsi', body: event.data ? event.data.text() : '' }
  }

  const title = payload.title || 'UNCP Skripsi'
  const options = {
    body: payload.body || '',
    icon: '/pwa-icon.svg',
    badge: '/pwa-icon.svg',
    data: { url: payload.url || '/' },
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag),
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client) client.navigate(targetUrl)
          return undefined
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
      return undefined
    }),
  )
})
