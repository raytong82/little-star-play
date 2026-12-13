import { Language } from '../i18n/translations';

export interface CustomSongVoice {
  key: string; // `${lang}:${phraseId}`
  lang: Language;
  phraseId: string;
  blob: Blob;
  updatedAt: number;
}

const DB_NAME = 'little_star_play_song_voices_v1';
const STORE_NAME = 'voices';

let customVoiceCache: Map<string, Blob> | null = null;
let cacheLoadPromise: Promise<Map<string, Blob>> | null = null;

function makeKey(lang: Language, phraseId: string): string {
  return `${lang}:${phraseId}`;
}

export function resolveSongVoiceLang(lang: Language, bilingualSingable?: boolean): Language {
  return lang === 'en' && bilingualSingable ? 'en' : 'yue';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function preloadCustomSongVoices(): Promise<Map<string, Blob>> {
  if (customVoiceCache) {
    return customVoiceCache;
  }
  if (cacheLoadPromise) {
    return cacheLoadPromise;
  }

  cacheLoadPromise = (async () => {
    const map = new Map<string, Blob>();
    try {
      const db = await openDb();
      const entries = await new Promise<CustomSongVoice[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as CustomSongVoice[]) || []);
        req.onerror = () => reject(req.error);
      });
      for (const item of entries) {
        if (item?.key && item.blob) {
          map.set(item.key, item.blob);
        }
      }
    } catch {
      // Ignore IDB errors and expose empty map cleanly
    }
    customVoiceCache = map;
    cacheLoadPromise = null;
    return map;
  })();

  return cacheLoadPromise;
}

export function getCachedCustomSongVoiceSync(
  lang: Language,
  phraseId: string,
): Blob | null | undefined {
  if (!customVoiceCache) return undefined;
  return customVoiceCache.get(makeKey(lang, phraseId)) ?? null;
}

export async function saveCustomSongVoice(
  lang: Language,
  phraseId: string,
  blob: Blob,
): Promise<void> {
  const bytes = await blob.arrayBuffer();
  const safeBlob = new Blob([bytes], { type: blob.type || 'audio/webm' });
  const key = makeKey(lang, phraseId);
  if (customVoiceCache) {
    customVoiceCache.set(key, safeBlob);
  }
  const db = await openDb();
  const entry: CustomSongVoice = {
    key,
    lang,
    phraseId,
    blob: safeBlob,
    updatedAt: Date.now(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCustomSongVoice(
  lang: Language,
  phraseId: string,
): Promise<CustomSongVoice | null> {
  const cached = getCachedCustomSongVoiceSync(lang, phraseId);
  if (cached !== undefined) {
    if (!cached) return null;
    return {
      key: makeKey(lang, phraseId),
      lang,
      phraseId,
      blob: cached,
      updatedAt: Date.now(),
    };
  }
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(makeKey(lang, phraseId));
      req.onsuccess = () => resolve((req.result as CustomSongVoice | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listCustomSongPhraseIds(lang: Language): Promise<string[]> {
  try {
    const map = await preloadCustomSongVoices();
    const prefix = `${lang}:`;
    const ids: string[] = [];
    for (const key of map.keys()) {
      if (key.startsWith(prefix)) {
        ids.push(key.slice(prefix.length));
      }
    }
    return ids;
  } catch {
    return [];
  }
}

export async function listAllCustomSongKeys(): Promise<string[]> {
  try {
    const map = await preloadCustomSongVoices();
    return Array.from(map.keys());
  } catch {
    return [];
  }
}

export async function deleteCustomSongVoice(lang: Language, phraseId: string): Promise<void> {
  const key = makeKey(lang, phraseId);
  if (customVoiceCache) {
    customVoiceCache.delete(key);
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearAllCustomSongVoices(): Promise<void> {
  if (customVoiceCache) {
    customVoiceCache.clear();
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
