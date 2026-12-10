// Push messages for Forge (loaded into the service worker by Workbox).
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {
    d = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(d.title || 'Forge', {
        body: d.body || '',
        tag: d.tag || undefined,
        data: { url: d.url || './' },
        icon: 'icons/icon-192.png',
      })
      if (typeof d.badge === 'number' && self.navigator.setAppBadge) {
        await (d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => undefined)
      }
    })(),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || './', self.registration.scope)
  const go = url.searchParams.get('go')
  event.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = list[0]
      if (open) {
        // the app is already running: tell it where to go and bring it to the front
        if (go) open.postMessage({ type: 'forge-go', go })
        return open.focus()
      }
      return self.clients.openWindow(url.href)
    })(),
  )
})
