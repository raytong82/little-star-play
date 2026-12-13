import { Language } from '../i18n/translations';

export interface CustomSpeechVoice {
  key: string; // `${lang}:${tokenId}`
  lang: Language;
  tokenId: string;
  blob: Blob;
  updatedAt: number;
}

const DB_NAME = 'little_star_play_speech_voices_v1';
const STORE_NAME = 'voices';

function makeKey(lang: Language, tokenId: string): string {
  return `${lang}:${tokenId}`;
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

export async function saveCustomTokenVoice(
  lang: Language,
  tokenId: string,
  blob: Blob,
): Promise<void> {
  const bytes = await blob.arrayBuffer();
  const safeBlob = new Blob([bytes], { type: blob.type || 'audio/webm' });
  const db = await openDb();
  const entry: CustomSpeechVoice = {
    key: makeKey(lang, tokenId),
    lang,
    tokenId,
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

export async function getCustomTokenVoice(
  lang: Language,
  tokenId: string,
): Promise<CustomSpeechVoice | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(makeKey(lang, tokenId));
      req.onsuccess = () => resolve((req.result as CustomSpeechVoice | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listCustomTokenIds(lang: Language): Promise<string[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as CustomSpeechVoice[]) || [];
        resolve(items.filter((it) => it.lang === lang).map((it) => it.tokenId));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function countAllCustomTokenVoices(): Promise<number> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).count();
      req.onsuccess = () => resolve(Number(req.result) || 0);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return 0;
  }
}

export async function deleteCustomTokenVoice(lang: Language, tokenId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(makeKey(lang, tokenId));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearAllCustomTokenVoices(): Promise<void> {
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
