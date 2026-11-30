const CACHE = 'spendsense-v1'
const APP_ROOT = new URL('./', self.registration.scope)
const CORE = [APP_ROOT.href, new URL('manifest.webmanifest', APP_ROOT).href]

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)))
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))))
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request).then(result => result || caches.match(APP_ROOT.href)))
  )
})
