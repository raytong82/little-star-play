import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assetUrl } from '../utils/assetUrl';
import {
  WASM_BASE_URL,
  HAND_MODEL_URL,
  POSE_MODEL_URL,
  FACE_MODEL_URL,
} from '../vision/mediapipeLoader';
import {
  OFFLINE_MEDIA_CACHE_NAME,
  clearOfflinePack,
  downloadOfflinePack,
  getOfflineCacheStatus,
} from '../utils/offlineCache';

describe('Offline PWA, subpath assetUrl, and self-hosted MediaPipe assets', () => {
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

  it('downloads and caches core, audio, and MediaPipe files via downloadOfflinePack and reports status accurately', async () => {
    const store = new Map<string, Map<string, Response>>();
    const mockCaches = {
      keys: vi.fn(async () => Array.from(store.keys())),
      open: vi.fn(async (name: string) => {
        if (!store.has(name)) store.set(name, new Map());
        const map = store.get(name)!;
        return {
          match: vi.fn(async (req: string | Request) => {
            const url = typeof req === 'string' ? req : req.url;
            return map.get(url);
          }),
          put: vi.fn(async (req: string | Request, resp: Response) => {
            const url = typeof req === 'string' ? req : req.url;
            map.set(url, resp);
          }),
          keys: vi.fn(async () => Array.from(map.keys()).map((url) => ({ url }) as Request)),
        } as unknown as Cache;
      }),
      delete: vi.fn(async (name: string) => store.delete(name)),
    } as unknown as CacheStorage;

    globalThis.caches = mockCaches;
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: vi.fn(async () => ({ active: {} })),
      },
    });

    const manifestPayload = {
      version: 'test-v1',
      generatedAt: '2026-12-26T00:00:00Z',
      core: ['index.html', 'assets/index.js'],
      audio: ['audio/yue/great_1.mp3', 'audio/animals/pig.mp3'],
      mediapipe: ['mediapipe/models/hand_landmarker.task'],
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('offline-manifest.json')) {
        return new Response(JSON.stringify(manifestPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('mock-binary-body', { status: 200 });
    }) as unknown as typeof fetch;

    const progressUpdates: number[] = [];
    const res = await downloadOfflinePack({
      includeCameraAi: true,
      onProgress: (p) => progressUpdates.push(p.pct),
    });

    expect(res.total).toBe(5);
    expect(res.downloaded).toBe(5);
    expect(res.failed).toBe(0);
    expect(progressUpdates[progressUpdates.length - 1]).toBe(100);
    expect(store.get(OFFLINE_MEDIA_CACHE_NAME)?.size).toBe(3);

    const status = await getOfflineCacheStatus();
    expect(status.supported).toBe(true);
    expect(status.swReady).toBe(true);
    expect(status.coreCached).toBe(2);
    expect(status.audioCached).toBe(2);
    expect(status.mediapipeCached).toBe(1);

    await clearOfflinePack();
    const afterClear = await getOfflineCacheStatus();
    expect(afterClear.audioCached).toBe(0);
    expect(afterClear.mediapipeCached).toBe(0);
  });
});
