import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assetUrl } from '../utils/assetUrl';
import {
  WASM_BASE_URL,
  HAND_MODEL_URL,
  POSE_MODEL_URL,
  FACE_MODEL_URL,
} from '../vision/mediapipeLoader';
import {
  OFFLINE_CORE_CACHE_NAME,
  OFFLINE_MEDIA_CACHE_NAME,
  clearOfflinePack,
  downloadOfflinePack,
  getOfflineCacheStatus,
} from '../utils/offlineCache';

function createMockCacheStorage() {
  const store = new Map<string, Map<string, Response>>();
  const mockCaches = {
    keys: vi.fn(async () => Array.from(store.keys())),
    open: vi.fn(async (name: string) => {
      if (!store.has(name)) store.set(name, new Map());
      const map = store.get(name)!;
      return {
        match: vi.fn(async (req: string | Request) => {
          const url = typeof req === 'string' ? req : req.url;
          const resp = map.get(url);
          return resp ? resp.clone() : undefined;
        }),
        put: vi.fn(async (req: string | Request, resp: Response) => {
          const url = typeof req === 'string' ? req : req.url;
          map.set(url, resp);
        }),
        delete: vi.fn(async (req: string | Request) => {
          const url = typeof req === 'string' ? req : req.url;
          return map.delete(url);
        }),
        keys: vi.fn(async () => Array.from(map.keys()).map((url) => ({ url }) as Request)),
      } as unknown as Cache;
    }),
    delete: vi.fn(async (name: string) => store.delete(name)),
  } as unknown as CacheStorage;
  return { store, mockCaches };
}

describe('Offline PWA, subpath assetUrl, self-hosted MediaPipe, and differential incremental sync', () => {
  const origCaches = globalThis.caches;
  const origFetch = globalThis.fetch;
  const origSw = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.caches = origCaches;
    globalThis.fetch = origFetch;
    if (origSw) {
      Object.defineProperty(navigator, 'serviceWorker', origSw);
    } else {
      delete (navigator as unknown as { serviceWorker?: unknown }).serviceWorker;
    }
  });

  it('resolves assetUrl cleanly without double slashes and points MediaPipe to same-origin paths (no Google/jsDelivr)', () => {
    expect(assetUrl('audio/yue/great_1.mp3')).toMatch(/^\/.*audio\/yue\/great_1\.mp3$/);
    expect(assetUrl('/sw.js')).not.toContain('//');

    // Primary MediaPipe URLs must be same-origin (China-safe & offline-cacheable)
    expect(WASM_BASE_URL).not.toContain('jsdelivr.net');
    expect(HAND_MODEL_URL).not.toContain('googleapis.com');
    expect(POSE_MODEL_URL).not.toContain('googleapis.com');
    expect(FACE_MODEL_URL).not.toContain('googleapis.com');
    expect(WASM_BASE_URL).toContain('mediapipe/wasm');
    expect(HAND_MODEL_URL).toContain('mediapipe/models/hand_landmarker.task');
  });

  it('only downloads new or hash-changed files on subsequent app updates and prunes removed files', async () => {
    const { store, mockCaches } = createMockCacheStorage();
    globalThis.caches = mockCaches;
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: vi.fn(async () => ({ active: {} })),
      },
    });

    let activeManifest = {
      version: 'v1',
      generatedAt: '2026-12-26T00:00:00Z',
      core: [
        { path: 'index.html', hash: 'h_idx_1' },
        { path: 'assets/index-aaa.js', hash: 'h_js_1' },
      ],
      audio: [
        { path: 'audio/yue/great_1.mp3', hash: 'h_g1_1' },
        { path: 'audio/animals/pig.mp3', hash: 'h_pig_1' },
      ],
      mediapipe: [{ path: 'mediapipe/models/hand_landmarker.task', hash: 'h_hand_1' }],
    };

    const fetchedAssetUrls: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('offline-manifest.json')) {
        return new Response(JSON.stringify(activeManifest), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      fetchedAssetUrls.push(url);
      return new Response(`body-for-${url}`, { status: 200 });
    }) as unknown as typeof fetch;

    // 1. First sync downloads all 5 files
    const res1 = await downloadOfflinePack({ includeCameraAi: true });
    expect(res1.downloaded).toBe(5);
    expect(res1.skipped).toBe(0);
    expect(res1.removed).toBe(0);
    expect(res1.failed).toBe(0);
    expect(fetchedAssetUrls).toHaveLength(5);

    const status1 = await getOfflineCacheStatus();
    expect(status1.coreCached).toBe(2);
    expect(status1.audioCached).toBe(2);
    expect(status1.mediapipeCached).toBe(1);
    expect(status1.pendingCore + status1.pendingAudio + status1.pendingMediapipe).toBe(0);

    // 2. Second sync with identical manifest downloads ZERO files
    fetchedAssetUrls.length = 0;
    const res2 = await downloadOfflinePack({ includeCameraAi: true });
    expect(res2.downloaded).toBe(0);
    expect(res2.skipped).toBe(5);
    expect(res2.removed).toBe(0);
    expect(fetchedAssetUrls).toHaveLength(0);

    // 3. New release: add a new game chunk + new audio, edit pig.mp3 hash, remove great_1.mp3
    activeManifest = {
      version: 'v2',
      generatedAt: '2026-12-27T00:00:00Z',
      core: [
        { path: 'index.html', hash: 'h_idx_1' }, // unchanged
        { path: 'assets/index-aaa.js', hash: 'h_js_1' }, // unchanged
        { path: 'assets/NewGame-bbb.js', hash: 'h_new_1' }, // NEW game chunk
      ],
      audio: [
        { path: 'audio/animals/pig.mp3', hash: 'h_pig_2' }, // UPDATED hash
        { path: 'audio/yue/new_game.mp3', hash: 'h_new_mp3' }, // NEW audio
      ],
      mediapipe: [{ path: 'mediapipe/models/hand_landmarker.task', hash: 'h_hand_1' }], // unchanged
    };

    const statusBeforeUpdate = await getOfflineCacheStatus();
    expect(statusBeforeUpdate.pendingCore).toBe(1);
    expect(statusBeforeUpdate.pendingAudio).toBe(2);
    expect(statusBeforeUpdate.pendingMediapipe).toBe(0);

    fetchedAssetUrls.length = 0;
    const res3 = await downloadOfflinePack({ includeCameraAi: true });
    expect(res3.downloaded).toBe(3); // ONLY NewGame-bbb.js, pig.mp3 (v2), new_game.mp3!
    expect(res3.skipped).toBe(3); // index.html, index-aaa.js, hand_landmarker.task skipped!
    expect(res3.removed).toBe(1); // removed obsolete great_1.mp3
    expect(res3.failed).toBe(0);
    expect(fetchedAssetUrls.some((u) => u.includes('hand_landmarker.task'))).toBe(false);
    expect(fetchedAssetUrls.some((u) => u.includes('assets/index-aaa.js'))).toBe(false);
    expect(fetchedAssetUrls.some((u) => u.includes('assets/NewGame-bbb.js'))).toBe(true);
    expect(fetchedAssetUrls.some((u) => u.includes('audio/animals/pig.mp3'))).toBe(true);
    expect(fetchedAssetUrls.some((u) => u.includes('audio/yue/new_game.mp3'))).toBe(true);
    expect(store.get(OFFLINE_CORE_CACHE_NAME)?.size).toBe(3);
    expect(store.get(OFFLINE_MEDIA_CACHE_NAME)?.size).toBe(3);

    // 4. Clear removes all caches cleanly
    await clearOfflinePack();
    const afterClear = await getOfflineCacheStatus();
    expect(afterClear.coreCached).toBe(0);
    expect(afterClear.audioCached).toBe(0);
    expect(afterClear.mediapipeCached).toBe(0);
  });
});
