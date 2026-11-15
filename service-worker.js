const CACHE_PREFIX = 'luckos-darts-';
const CACHE_NAME = CACHE_PREFIX + 'v2';
const APP_SHELL = './index.html';
const LOCAL_ASSETS = [
    APP_SHELL, './manifest.json', './Lucko.png',
    ...[72, 96, 128, 144, 152, 192, 284, 384, 512].map(size => `./icons/icon-${size}.png`)
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(LOCAL_ASSETS)));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names
            .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    const scope = self.registration.scope;

    if (request.mode === 'navigate' && url.href.startsWith(scope)) {
        const appPath = new URL(APP_SHELL, scope).pathname;
        if (url.pathname !== new URL(scope).pathname && url.pathname !== appPath) return;
        event.respondWith((async () => {
            try {
                return await fetch(request);
            } catch {
                const cache = await caches.open(CACHE_NAME);
                return cache.match(new URL(APP_SHELL, scope));
            }
        })());
        return;
    }

    const isLocalAsset = LOCAL_ASSETS.some(asset => url.href === new URL(asset, scope).href);
    const isGoogleFont = url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com';
    if (!isLocalAsset && !isGoogleFont) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') {
            try {
                await cache.put(request, response.clone());
            } catch {
                // La ressource reste utilisable quand le cache facultatif est indisponible.
            }
        }
        return response;
    })());
});
