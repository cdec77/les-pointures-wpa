const CACHE_PREFIX = 'luckos-darts-';
const CACHE_NAME = CACHE_PREFIX + 'v5';
const APP_SHELL = './index.html';
const LOCAL_ASSETS = [
    APP_SHELL, './manifest.json', './Lucko.png',
    './apple-touch-icon.png?v=4', './favicon.ico?v=4', './icons/lucko-touch-512.png',
    './icons/icon-284.png',
    ...[57, 60, 72, 76, 114, 120, 144, 152, 167, 180].map(size => `./icons/apple-touch-icon-${size}.png?v=4`),
    ...[48, 72, 96, 128, 144, 152, 180, 192, 256, 320, 384, 512, 768, 1024].map(size => `./icons/icon-${size}.png`),
    ...[192, 512].map(size => `./icons/maskable-${size}.png`),
    ...[16, 32, 48, 64].map(size => `./icons/favicon-${size}.png?v=4`)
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

    const localAsset = LOCAL_ASSETS.map(asset => new URL(asset, scope)).find(asset =>
        url.href === asset.href ||
        (!url.search && asset.search === '?v=4' && url.origin === asset.origin && url.pathname === asset.pathname));
    const isGoogleFont = url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com';
    if (!localAsset && !isGoogleFont) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(localAsset || request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok || response.type === 'opaque') {
            try {
                await cache.put(localAsset || request, response.clone());
            } catch {
                // La ressource reste utilisable quand le cache facultatif est indisponible.
            }
        }
        return response;
    })());
});
