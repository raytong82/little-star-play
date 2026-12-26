import { assetUrl } from './assetUrl';

export const OFFLINE_CORE_CACHE_NAME = 'little-star-core-v1';
export const OFFLINE_MEDIA_CACHE_NAME = 'little-star-media-v1';
export const OFFLINE_META_CACHE_NAME = 'little-star-meta-v1';
const HASHES_META_KEY = '__offline-hashes__.json';

export interface OfflineManifestEntry {
  path: string;
  hash: string;
}

export interface OfflineManifest {
  version: string;
  generatedAt: string;
  core: OfflineManifestEntry[];
  audio: OfflineManifestEntry[];
  mediapipe: OfflineManifestEntry[];
}

export interface OfflineCacheStatus {
  supported: boolean;
  swReady: boolean;
  isOnline: boolean;
  coreCached: number;
  coreTotal: number;
  audioCached: number;
  audioTotal: number;
  mediapipeCached: number;
  mediapipeTotal: number;
  pendingCore: number;
  pendingAudio: number;
  pendingMediapipe: number;
}

export interface OfflineDownloadProgress {
  done: number;
  total: number;
  pct: number;
}

export interface OfflineSyncResult {
  downloaded: number;
  skipped: number;
  removed: number;
  failed: number;
  total: number;
}

function normalizeEntries(items: unknown): OfflineManifestEntry[] {
  if (!Array.isArray(items)) return [];
  const out: OfflineManifestEntry[] = [];
  for (const item of items) {
    if (typeof item === 'string') {
      out.push({ path: item, hash: '' });
    } else if (item && typeof item === 'object' && typeof (item as { path?: unknown }).path === 'string') {
      const obj = item as { path: string; hash?: unknown };
      out.push({ path: obj.path, hash: typeof obj.hash === 'string' ? obj.hash : '' });
    }
  }
  return out;
}

export function isOfflineCacheSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof caches !== 'undefined' &&
    'serviceWorker' in navigator
  );
}

/**
 * Registers the subpath-safe offline Service Worker (`sw.js`) in production builds.
 */
export async function registerOfflineServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (!import.meta.env.PROD) return null;
  try {
    const swUrl = assetUrl('sw.js');
    return await navigator.serviceWorker.register(swUrl);
  } catch {
    return null;
  }
}

export async function fetchOfflineManifest(): Promise<OfflineManifest | null> {
  try {
    const resp = await fetch(assetUrl('offline-manifest.json'), { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      version?: unknown;
      generatedAt?: unknown;
      core?: unknown;
      audio?: unknown;
      mediapipe?: unknown;
    };
    if (!Array.isArray(data.core) || !Array.isArray(data.audio) || !Array.isArray(data.mediapipe)) {
      return null;
    }
    return {
      version: String(data.version || 'v1'),
      generatedAt: String(data.generatedAt || ''),
      core: normalizeEntries(data.core),
      audio: normalizeEntries(data.audio),
      mediapipe: normalizeEntries(data.mediapipe),
    };
  } catch {
    return null;
  }
}

function toFullUrl(relPath: string): string {
  const path = assetUrl(relPath);
  if (typeof window === 'undefined') return path;
  return new URL(path, window.location.href).href;
}

async function readCachedHashes(): Promise<Record<string, string>> {
  try {
    const metaCache = await caches.open(OFFLINE_META_CACHE_NAME);
    const resp = await metaCache.match(toFullUrl(HASHES_META_KEY));
    if (!resp) return {};
    const data = (await resp.json()) as unknown;
    return data && typeof data === 'object' ? (data as Record<string, string>) : {};
  } catch {
    return {};
  }
}

async function writeCachedHashes(hashes: Record<string, string>): Promise<void> {
  try {
    const metaCache = await caches.open(OFFLINE_META_CACHE_NAME);
    await metaCache.put(
      toFullUrl(HASHES_META_KEY),
      new Response(JSON.stringify(hashes), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // ignore metadata write errors
  }
}

function isEntryUpToDate(
  url: string,
  hash: string,
  cachedUrlSet: Set<string>,
  storedHashes: Record<string, string>,
): boolean {
  if (!cachedUrlSet.has(url)) return false;
  // When manifest has a content hash, require stored hash to match so modified files re-download
  if (hash) {
    return storedHashes[url] === hash;
  }
  return true;
}

export async function getOfflineCacheStatus(): Promise<OfflineCacheStatus> {
  const supported = isOfflineCacheSupported();
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  if (!supported) {
    return {
      supported: false,
      swReady: false,
      isOnline,
      coreCached: 0,
      coreTotal: 0,
      audioCached: 0,
      audioTotal: 0,
      mediapipeCached: 0,
      mediapipeTotal: 0,
      pendingCore: 0,
      pendingAudio: 0,
      pendingMediapipe: 0,
    };
  }

  let swReady = false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    swReady = Boolean(reg?.active);
  } catch {
    swReady = false;
  }

  const manifest = await fetchOfflineManifest();
  if (!manifest) {
    return {
      supported: true,
      swReady,
      isOnline,
      coreCached: 0,
      coreTotal: 0,
      audioCached: 0,
      audioTotal: 0,
      mediapipeCached: 0,
      mediapipeTotal: 0,
      pendingCore: 0,
      pendingAudio: 0,
      pendingMediapipe: 0,
    };
  }

  const [coreCache, mediaCache, storedHashes] = await Promise.all([
    caches.open(OFFLINE_CORE_CACHE_NAME),
    caches.open(OFFLINE_MEDIA_CACHE_NAME),
    readCachedHashes(),
  ]);

  const [coreKeys, mediaKeys] = await Promise.all([coreCache.keys(), mediaCache.keys()]);
  const coreSet = new Set(coreKeys.map((r) => r.url));
  const mediaSet = new Set(mediaKeys.map((r) => r.url));

  const coreCached = manifest.core.filter((e) =>
    isEntryUpToDate(toFullUrl(e.path), e.hash, coreSet, storedHashes),
  ).length;
  const audioCached = manifest.audio.filter((e) =>
    isEntryUpToDate(toFullUrl(e.path), e.hash, mediaSet, storedHashes),
  ).length;
  const mediapipeCached = manifest.mediapipe.filter((e) =>
    isEntryUpToDate(toFullUrl(e.path), e.hash, mediaSet, storedHashes),
  ).length;

  return {
    supported: true,
    swReady,
    isOnline,
    coreCached,
    coreTotal: manifest.core.length,
    audioCached,
    audioTotal: manifest.audio.length,
    mediapipeCached,
    mediapipeTotal: manifest.mediapipe.length,
    pendingCore: Math.max(0, manifest.core.length - coreCached),
    pendingAudio: Math.max(0, manifest.audio.length - audioCached),
    pendingMediapipe: Math.max(0, manifest.mediapipe.length - mediapipeCached),
  };
}

/**
 * Performs a differential incremental sync against `offline-manifest.json`:
 * - Unchanged files (matching URL + SHA-256 hash) are skipped with 0 network bytes.
 * - New files and files whose SHA-256 hash changed are fetched and updated in cache.
 * - Obsolete files removed from the latest manifest are pruned from cache.
 */
export async function downloadOfflinePack(options: {
  includeCameraAi: boolean;
  onProgress?: (progress: OfflineDownloadProgress) => void;
  signal?: AbortSignal;
}): Promise<OfflineSyncResult> {
  if (!isOfflineCacheSupported()) {
    throw new Error('Offline caching is not supported in this browser.');
  }

  const manifest = await fetchOfflineManifest();
  if (!manifest) {
    throw new Error('Offline manifest not found. Run a production build first.');
  }

  const [coreCache, mediaCache, storedHashes] = await Promise.all([
    caches.open(OFFLINE_CORE_CACHE_NAME),
    caches.open(OFFLINE_MEDIA_CACHE_NAME),
    readCachedHashes(),
  ]);

  const [coreKeys, mediaKeys] = await Promise.all([coreCache.keys(), mediaCache.keys()]);
  const coreSet = new Set(coreKeys.map((r) => r.url));
  const mediaSet = new Set(mediaKeys.map((r) => r.url));

  const desiredEntries: { url: string; hash: string; cache: Cache; isUpToDate: boolean; existed: boolean }[] = [];
  for (const e of manifest.core) {
    const url = toFullUrl(e.path);
    desiredEntries.push({
      url,
      hash: e.hash,
      cache: coreCache,
      existed: coreSet.has(url),
      isUpToDate: isEntryUpToDate(url, e.hash, coreSet, storedHashes),
    });
  }
  for (const e of manifest.audio) {
    const url = toFullUrl(e.path);
    desiredEntries.push({
      url,
      hash: e.hash,
      cache: mediaCache,
      existed: mediaSet.has(url),
      isUpToDate: isEntryUpToDate(url, e.hash, mediaSet, storedHashes),
    });
  }
  if (options.includeCameraAi) {
    for (const e of manifest.mediapipe) {
      const url = toFullUrl(e.path);
      desiredEntries.push({
        url,
        hash: e.hash,
        cache: mediaCache,
        existed: mediaSet.has(url),
        isUpToDate: isEntryUpToDate(url, e.hash, mediaSet, storedHashes),
      });
    }
  }

  const toFetch = desiredEntries.filter((d) => !d.isUpToDate);
  const skipped = desiredEntries.length - toFetch.length;
  const total = toFetch.length;

  let done = 0;
  let downloaded = 0;
  let failed = 0;
  const report = () => {
    options.onProgress?.({
      done,
      total,
      pct: total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 100,
    });
  };
  report();

  const concurrency = 6;
  for (let i = 0; i < toFetch.length; i += concurrency) {
    if (options.signal?.aborted) break;
    const batch = toFetch.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async ({ url, hash, cache, existed }) => {
        if (options.signal?.aborted) return;
        try {
          const resp = await fetch(url, {
            signal: options.signal,
            cache: existed ? 'reload' : 'default',
          });
          if (resp.ok && resp.status === 200) {
            await cache.put(url, resp);
            if (hash) {
              storedHashes[url] = hash;
            }
            downloaded++;
          } else {
            failed++;
          }
        } catch {
          failed++;
        } finally {
          done++;
          report();
        }
      }),
    );
  }

  // Prune obsolete cached entries no longer present in the latest manifest
  let removed = 0;
  if (!options.signal?.aborted) {
    const validCoreUrls = new Set([
      toFullUrl(''),
      toFullUrl('offline-manifest.json'),
      ...manifest.core.map((e) => toFullUrl(e.path)),
    ]);
    const validMediaUrls = new Set([
      ...manifest.audio.map((e) => toFullUrl(e.path)),
      ...manifest.mediapipe.map((e) => toFullUrl(e.path)),
    ]);

    for (const req of coreKeys) {
      if (!validCoreUrls.has(req.url)) {
        await coreCache.delete(req);
        delete storedHashes[req.url];
        removed++;
      }
    }
    for (const req of mediaKeys) {
      if (!validMediaUrls.has(req.url)) {
        await mediaCache.delete(req);
        delete storedHashes[req.url];
        removed++;
      }
    }
  }

  await writeCachedHashes(storedHashes);

  return { downloaded, skipped, removed, failed, total: desiredEntries.length };
}

export async function clearOfflinePack(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((k) => k.startsWith('little-star-'))
      .map((k) => caches.delete(k)),
  );
}
