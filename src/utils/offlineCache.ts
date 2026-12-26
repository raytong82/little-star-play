import { assetUrl } from './assetUrl';

export const OFFLINE_MEDIA_CACHE_NAME = 'little-star-media-v1';

export interface OfflineManifest {
  version: string;
  generatedAt: string;
  core: string[];
  audio: string[];
  mediapipe: string[];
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
}

export interface OfflineDownloadProgress {
  done: number;
  total: number;
  pct: number;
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
    const data = (await resp.json()) as Partial<OfflineManifest>;
    if (!Array.isArray(data.core) || !Array.isArray(data.audio) || !Array.isArray(data.mediapipe)) {
      return null;
    }
    return {
      version: String(data.version || 'v1'),
      generatedAt: String(data.generatedAt || ''),
      core: data.core,
      audio: data.audio,
      mediapipe: data.mediapipe,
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

async function getActiveCoreCacheName(): Promise<string> {
  const keys = await caches.keys();
  const coreKey = keys.find((k) => k.startsWith('little-star-core-'));
  return coreKey || 'little-star-core-manual';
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
    };
  }

  const coreCacheName = await getActiveCoreCacheName();
  const [coreCache, mediaCache] = await Promise.all([
    caches.open(coreCacheName),
    caches.open(OFFLINE_MEDIA_CACHE_NAME),
  ]);

  const [coreKeys, mediaKeys] = await Promise.all([coreCache.keys(), mediaCache.keys()]);
  const coreSet = new Set(coreKeys.map((r) => r.url));
  const mediaSet = new Set(mediaKeys.map((r) => r.url));

  const coreCached = manifest.core.filter((p) => coreSet.has(toFullUrl(p))).length;
  const audioCached = manifest.audio.filter((p) => mediaSet.has(toFullUrl(p))).length;
  const mediapipeCached = manifest.mediapipe.filter((p) => mediaSet.has(toFullUrl(p))).length;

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
  };
}

export async function downloadOfflinePack(options: {
  includeCameraAi: boolean;
  onProgress?: (progress: OfflineDownloadProgress) => void;
  signal?: AbortSignal;
}): Promise<{ downloaded: number; failed: number; total: number }> {
  if (!isOfflineCacheSupported()) {
    throw new Error('Offline caching is not supported in this browser.');
  }

  const manifest = await fetchOfflineManifest();
  if (!manifest) {
    throw new Error('Offline manifest not found. Run a production build first.');
  }

  const coreCacheName = await getActiveCoreCacheName();
  const [coreCache, mediaCache] = await Promise.all([
    caches.open(coreCacheName),
    caches.open(OFFLINE_MEDIA_CACHE_NAME),
  ]);

  const queue: { url: string; cache: Cache }[] = [];
  for (const rel of manifest.core) {
    queue.push({ url: toFullUrl(rel), cache: coreCache });
  }
  for (const rel of manifest.audio) {
    queue.push({ url: toFullUrl(rel), cache: mediaCache });
  }
  if (options.includeCameraAi) {
    for (const rel of manifest.mediapipe) {
      queue.push({ url: toFullUrl(rel), cache: mediaCache });
    }
  }

  const total = queue.length;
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
  for (let i = 0; i < queue.length; i += concurrency) {
    if (options.signal?.aborted) break;
    const batch = queue.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async ({ url, cache }) => {
        if (options.signal?.aborted) return;
        try {
          const existing = await cache.match(url);
          if (!existing) {
            const resp = await fetch(url, { signal: options.signal });
            if (resp.ok && resp.status === 200) {
              await cache.put(url, resp);
              downloaded++;
            } else {
              failed++;
            }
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

  return { downloaded, failed, total };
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
