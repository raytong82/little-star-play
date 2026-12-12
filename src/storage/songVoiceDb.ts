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

export async function saveCustomSongVoice(
  lang: Language,
  phraseId: string,
  blob: Blob,
): Promise<void> {
  const db = await openDb();
  const entry: CustomSongVoice = {
    key: makeKey(lang, phraseId),
    lang,
    phraseId,
    blob,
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
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as CustomSongVoice[]) || [];
        resolve(items.filter((it) => it.lang === lang).map((it) => it.phraseId));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function listAllCustomSongKeys(): Promise<string[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result as unknown[]) || [];
        resolve(keys.map(String));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteCustomSongVoice(lang: Language, phraseId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(makeKey(lang, phraseId));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearAllCustomSongVoices(): Promise<void> {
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
