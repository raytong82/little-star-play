// Little Star Play — Differential Offline PWA Service Worker
// Subpath-safe (works on both `/` Vercel and `/little-star-play/` GitHub Pages),
// uses SHA-256 per-file hashes for incremental updates (never re-downloads unchanged files),
// and handles iOS Safari HTTP Range requests for cached MP3 playback.

const SW_BUILD_VERSION = '__SW_CACHE_VERSION__';
const CORE_CACHE_NAME = 'little-star-core-v1';
const MEDIA_CACHE_NAME = 'little-star-media-v1';
const META_CACHE_NAME = 'little-star-meta-v1';
const HASHES_META_KEY = '__offline-hashes__.json';

function scopedUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return new URL(clean, self.registration.scope).href;
}

function normalizeEntry(item) {
  if (typeof item === 'string') return { path: item, hash: '' };
  if (item && typeof item.path === 'string') {
    return { path: item.path, hash: typeof item.hash === 'string' ? item.hash : '' };
  }
  return null;
}

async function readCachedHashes() {
  try {
    const metaCache = await caches.open(META_CACHE_NAME);
    const resp = await metaCache.match(scopedUrl(HASHES_META_KEY));
    if (!resp) return {};
    const data = await resp.json();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

async function writeCachedHashes(hashes) {
  try {
    const metaCache = await caches.open(META_CACHE_NAME);
    await metaCache.put(
      scopedUrl(HASHES_META_KEY),
      new Response(JSON.stringify(hashes), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // ignore storage quota errors on metadata write
  }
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
      let swFetchBlocked = false;
      try {
        const coreCache = await caches.open(CORE_CACHE_NAME);
        const hashes = await readCachedHashes();

        const manifestUrl = scopedUrl('offline-manifest.json');
        const manifestResp = await fetch(manifestUrl, { cache: 'no-store' });
        if (manifestResp.status === 403) {
          swFetchBlocked = true;
        } else if (manifestResp.ok) {
          await coreCache.put(manifestUrl, manifestResp.clone());
          const manifest = await manifestResp.json();
          const rawCore = Array.isArray(manifest.core) ? manifest.core : [];
          const coreEntries = rawCore.map(normalizeEntry).filter(Boolean);

          // Differential precache: ONLY fetch missing or hash-changed core files
          const toFetch = [];
          for (const entry of coreEntries) {
            const url = scopedUrl(entry.path);
            const existing = await coreCache.match(url);
            const unchanged = existing && entry.hash && hashes[url] === entry.hash;
            if (!unchanged) {
              toFetch.push({ url, hash: entry.hash, isUpdate: Boolean(existing) });
            }
          }

          const concurrency = 6;
          for (let i = 0; i < toFetch.length; i += concurrency) {
            const batch = toFetch.slice(i, i + concurrency);
            await Promise.allSettled(
              batch.map(async ({ url, hash, isUpdate }) => {
                const resp = await fetch(url, isUpdate ? { cache: 'reload' } : undefined);
                if (resp.ok && resp.status === 200) {
                  await coreCache.put(url, resp);
                  if (hash) hashes[url] = hash;
                }
              }),
            );
          }

          // Also keep root scope URL synced with index.html for offline navigation
          const indexResp = await coreCache.match(scopedUrl('index.html'));
          if (indexResp) {
            await coreCache.put(scopedUrl(''), indexResp.clone());
          }

          await writeCachedHashes(hashes);
        }
      } catch {
        // Install still succeeds even if manifest fetch is transiently unavailable
      }
      if (swFetchBlocked) {
        throw new Error('Service Worker fetch blocked (HTTP 403); aborting install');
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Remove any legacy per-version `little-star-core-<hash>` caches from older builds
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (
            key.startsWith('little-star-core-') &&
            key !== CORE_CACHE_NAME
          ) {
            return caches.delete(key);
          }
          return Promise.resolve();
        }),
      );

      // Prune obsolete core files no longer referenced in the latest offline-manifest.json
      try {
        const coreCache = await caches.open(CORE_CACHE_NAME);
        const manifestResp = await coreCache.match(scopedUrl('offline-manifest.json'));
        if (manifestResp) {
          const manifest = await manifestResp.json();
          const rawCore = Array.isArray(manifest.core) ? manifest.core : [];
          const keepUrls = new Set([
            scopedUrl(''),
            scopedUrl('offline-manifest.json'),
            ...rawCore
              .map(normalizeEntry)
              .filter(Boolean)
              .map((e) => scopedUrl(e.path)),
          ]);
          const cachedReqs = await coreCache.keys();
          const hashes = await readCachedHashes();
          let hashesChanged = false;
          for (const req of cachedReqs) {
            if (!keepUrls.has(req.url)) {
              await coreCache.delete(req);
              if (req.url in hashes) {
                delete hashes[req.url];
                hashesChanged = true;
              }
            }
          }
          if (hashesChanged) {
            await writeCachedHashes(hashes);
          }
        }
      } catch {
        // ignore prune errors
      }

      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always fetch fresh offline-manifest.json when online so differential updates are detected immediately
  if (url.pathname.endsWith('/offline-manifest.json')) {
    event.respondWith(
      (async () => {
        try {
          const resp = await fetch(request, { cache: 'no-store' });
          if (resp && resp.ok) {
            const cache = await caches.open(CORE_CACHE_NAME);
            cache.put(scopedUrl('offline-manifest.json'), resp.clone()).catch(() => {});
          }
          return resp;
        } catch {
          const cache = await caches.open(CORE_CACHE_NAME);
          const cached = await cache.match(scopedUrl('offline-manifest.json'));
          if (cached) return cached;
          return new Response('{}', { status: 503 });
        }
      })(),
    );
    return;
  }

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

// Keep SW_BUILD_VERSION referenced so the build-time replacement triggers SW byte-diff update checks
void SW_BUILD_VERSION;
