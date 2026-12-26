// Little Star Play — Offline PWA Service Worker
// Subpath-safe (works on both `/` Vercel and `/little-star-play/` GitHub Pages)
// and handles iOS Safari HTTP Range requests for cached MP3 playback.

const CORE_CACHE_VERSION = '__SW_CACHE_VERSION__';
const CORE_CACHE_NAME = `little-star-core-${CORE_CACHE_VERSION}`;
const MEDIA_CACHE_NAME = 'little-star-media-v1';

function scopedUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return new URL(clean, self.registration.scope).href;
}

function isMediaPath(pathname) {
  return pathname.includes('/audio/') || pathname.includes('/mediapipe/');
}

function isCoreAssetPath(pathname) {
  return (
    pathname.includes('/assets/') ||
    pathname.endsWith('/manifest.json') ||
    pathname.endsWith('/favicon.svg') ||
    pathname.endsWith('/offline-manifest.json') ||
    pathname.endsWith('/index.html') ||
    pathname.endsWith('/')
  );
}

/**
 * Serves HTTP Range requests (e.g. `bytes=0-1` or `bytes=0-1023`) from a cached
 * full 200 response so iOS Safari <audio> elements play reliably while offline.
 */
async function buildRangeResponse(fullResponse, rangeHeader) {
  const buf = await fullResponse.arrayBuffer();
  const total = buf.byteLength;
  const match = /bytes=(\d*)-(\d*)/i.exec(rangeHeader);
  if (!match) return fullResponse;

  let start = match[1] ? Number.parseInt(match[1], 10) : 0;
  let end = match[2] ? Number.parseInt(match[2], 10) : total - 1;
  if (Number.isNaN(start) || start < 0) start = 0;
  if (Number.isNaN(end) || end >= total) end = total - 1;
  if (start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }

  const sliced = buf.slice(start, end + 1);
  const headers = new Headers(fullResponse.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(sliced.byteLength));
  headers.set('Accept-Ranges', 'bytes');

  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers,
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CORE_CACHE_NAME);
        // Always cache the entry shell first
        const baseUrls = [scopedUrl(''), scopedUrl('index.html'), scopedUrl('manifest.json'), scopedUrl('favicon.svg')];
        await Promise.allSettled(
          baseUrls.map(async (u) => {
            const resp = await fetch(u, { cache: 'reload' });
            if (resp.ok) await cache.put(u, resp);
          }),
        );

        // Precache all core JS/CSS chunks listed in offline-manifest.json (~1.5 MB)
        const manifestUrl = scopedUrl('offline-manifest.json');
        const manifestResp = await fetch(manifestUrl, { cache: 'no-store' });
        if (manifestResp.ok) {
          await cache.put(manifestUrl, manifestResp.clone());
          const manifest = await manifestResp.json();
          const coreList = Array.isArray(manifest.core) ? manifest.core : [];
          const concurrency = 6;
          for (let i = 0; i < coreList.length; i += concurrency) {
            const batch = coreList.slice(i, i + concurrency);
            await Promise.allSettled(
              batch.map(async (rel) => {
                const url = scopedUrl(rel);
                const resp = await fetch(url);
                if (resp.ok) await cache.put(url, resp);
              }),
            );
          }
        }
      } catch {
        // Install still succeeds even if manifest fetch is transiently unavailable
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key.startsWith('little-star-core-') && key !== CORE_CACHE_NAME) {
            return caches.delete(key);
          }
          return Promise.resolve();
        }),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Navigation requests: network-first, fallback to cached app shell offline
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResp = await fetch(request);
          if (networkResp && networkResp.ok) {
            const cache = await caches.open(CORE_CACHE_NAME);
            cache.put(scopedUrl('index.html'), networkResp.clone()).catch(() => {});
          }
          return networkResp;
        } catch {
          const cache = await caches.open(CORE_CACHE_NAME);
          const cached =
            (await cache.match(scopedUrl('index.html'))) ||
            (await cache.match(scopedUrl('')));
          if (cached) return cached;
          return new Response('Offline — please reconnect once to load Little Star Play.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  // 2. Audio & MediaPipe assets: cache-first (ignoring ?v= cache-buster) + Range support for iOS Safari
  if (isMediaPath(url.pathname)) {
    const cleanUrl = `${url.origin}${url.pathname}`;
    const rangeHeader = request.headers.get('range');

    event.respondWith(
      (async () => {
        const cache = await caches.open(MEDIA_CACHE_NAME);
        const cached = await cache.match(cleanUrl);
        if (cached) {
          return rangeHeader ? buildRangeResponse(cached, rangeHeader) : cached;
        }

        // Fetch full asset (without Range) so we can store a complete 200 response in Cache Storage
        const networkResp = await fetch(cleanUrl);
        if (networkResp && networkResp.ok && networkResp.status === 200) {
          await cache.put(cleanUrl, networkResp.clone());
          return rangeHeader ? buildRangeResponse(networkResp, rangeHeader) : networkResp;
        }
        return networkResp;
      })(),
    );
    return;
  }

  // 3. Core app assets (JS/CSS/SVG/manifest): cache-first with network population
  if (isCoreAssetPath(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CORE_CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        const networkResp = await fetch(request);
        if (networkResp && networkResp.ok && networkResp.status === 200) {
          cache.put(request, networkResp.clone()).catch(() => {});
        }
        return networkResp;
      })(),
    );
  }
});
