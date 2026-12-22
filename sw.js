'use strict';
// Lets the game open with no internet. Online, it always asks the server first, so updates show up straight away.
const CACHE = 'trex-runner';

self.addEventListener('install', event => event.waitUntil((async () => {
    const cache = await caches.open(CACHE), page = await fetch('./', { cache: 'no-cache' });
    if (!page.ok) throw new Error(`Could not load the page: ${page.status}`);
    // The page itself lists what it needs, so there is no second list to keep up to date
    const files = [...(await page.clone().text()).matchAll(/(?:src|href)="([^"#]+\.(?:js|css|png|webmanifest)[^"]*)"/g)].map(m => m[1]);
    await cache.addAll([...new Set([...files, 'vendor/lilita-one.woff2'])].map(url => new Request(url, { cache: 'no-cache' })));
    await cache.put('./', page);
    await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
    const { request } = event, url = new URL(request.url), home = new URL(self.registration.scope);
    if (request.method !== 'GET' || url.origin !== home.origin || url.pathname.startsWith(`${home.pathname}classic/index`)) return;
    const isHome = [home.pathname, `${home.pathname}index.html`].includes(url.pathname), key = isHome ? './' : request;
    event.respondWith((async () => {
        try {
            const fresh = await fetch(request, { cache: 'no-cache' });
            if (fresh.ok) event.waitUntil(save(key, fresh.clone()));
            return fresh;
        } catch (offline) {
            const kept = await (await caches.open(CACHE)).match(key, { ignoreSearch: true });
            if (kept) return kept;
            throw offline;
        }
    })());
});

/** Keep one copy of each file: the new version replaces the old one. */
async function save(key, response) {
    const cache = await caches.open(CACHE);
    await cache.delete(key, { ignoreSearch: true });
    await cache.put(key, response);
}
