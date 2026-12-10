const scope = self.registration.scope;
const prefix = 'raine-website-shell:' + scope + ':';
const cacheName = prefix + '__SHELL_VERSION__';
const shell = new Set(__SHELL_FILES__.map(file => new URL(file, scope).href));
const offline = new URL('offline.html', scope).href;

let pending;
function fillCache() {
    if (!pending) pending = (async () => {
        const cache = await caches.open(cacheName);
        const saved = new Set((await cache.keys()).map(request => request.url));
        const missing = [...shell].filter(url => !saved.has(url));
        for (let offset = 0; offset < missing.length; offset += 8) {
            await cache.addAll(missing.slice(offset, offset + 8).map(url => new Request(url, { cache: 'reload' })));
        }
    })().finally(() => { pending = null; });
    return pending;
}
self.addEventListener('install', event => {
    event.waitUntil(fillCache().then(() => self.skipWaiting()));
});
self.addEventListener('message', event => {
    if (event.data !== 'prepare-site' || !event.ports[0]) return;
    event.waitUntil(fillCache().then(() => event.ports[0].postMessage(true), () => event.ports[0].postMessage(false)));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        for (const name of await caches.keys()) {
            if ((name.startsWith(prefix) && name !== cacheName) || name === 'raine-website-offline-v1:' + scope)
                await caches.delete(name);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || !url.href.startsWith(scope) || request.headers.has('range')) return;
    const route = url.pathname.slice(new URL(scope).pathname.length);
    if (/^(admin|api|js\/admin)(\/|$)/.test(route)) return;
    const page = request.mode === 'navigate';
    if (page && /^(blogs?|albums?)(\/|$)/.test(route)) {
        const fallback = async () => {
            const cache = await caches.open(cacheName);
            return await cache.match(offline) || Response.error();
        };
        event.respondWith(self.navigator.onLine === false ? fallback() : fetch(request, { cache: 'no-store' }).catch(fallback));
        return;
    }
    if (!page && url.searchParams.has('profile') && /^(images|uploads)\//.test(route)) {
        event.respondWith((async () => {
            const cache = await caches.open(cacheName);
            const saved = await cache.match(request);
            if (saved) return saved;
            try {
                const response = await fetch(request);
                if (response.ok) event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
                return response;
            } catch {
                url.search = '';
                return await cache.match(url.href) || Response.error();
            }
        })());
        return;
    }
    url.search = '';
    if (page) url.pathname = url.pathname.replace(/\/index\.html$/, '/');
    if (page && !shell.has(url.href) && shell.has(url.href + '/')) url.pathname += '/';
    const bundled = shell.has(url.href);
    if (!page && !bundled) return;
    event.respondWith((async () => {
        const cache = await caches.open(cacheName);
        if (page && self.navigator.onLine !== false) {
            try {
                const response = await fetch(request, { cache: 'no-cache' });
                if (response.ok) {
                    event.waitUntil(cache.put(url.href, response.clone()).catch(() => {}));
                }
                return response;
            } catch { /* Fall back to the saved page when offline. */ }
        }
        if (bundled) {
            const saved = await cache.match(url.href);
            if (saved) return saved;
        }
        try {
            const response = await fetch(request);
            if (page && response.ok && response.type === 'basic' && !response.redirected && !new URL(request.url).search)
                event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
            return response;
        } catch {
            return await cache.match(request) || (page && await cache.match(offline)) || Response.error();
        }
    })());
});
