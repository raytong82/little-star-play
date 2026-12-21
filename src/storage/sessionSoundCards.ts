// Strictly local, browser-persisted custom sound cards (photo + audio).
// Uses IndexedDB (raw binary blobs/ArrayBuffers) for reliable persistence across refreshes
// and reopened tabs without sessionStorage quota limits, plus ObjectURLs for live playback.
// Never uploaded to any server or shared outside this device.

export interface SessionSoundCard {
  id: string;
  label: string;
  imageUrl: string;
  audioUrl: string;
  audioFileName: string;
  createdAt: number;
}

interface PersistedSoundCardRecord {
  id: string;
  label: string;
  imageBytes: ArrayBuffer;
  imageMimeType: string;
  audioBytes: ArrayBuffer;
  audioMimeType: string;
  audioFileName: string;
  createdAt: number;
}

interface LegacyPersistedSessionCard {
  id: string;
  label?: string;
  imageDataUrl?: string;
  audioDataUrl?: string;
  audioMimeType?: string;
  audioFileName?: string;
  createdAt?: number;
}

const DB_NAME = 'little_star_play_sound_cards_v1';
const STORE_NAME = 'cards';
const LEGACY_SESSION_KEY = 'little_star_play_session_sound_cards_v1';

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
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putSoundCardRecord(record: PersistedSoundCardRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllSoundCardRecords(): Promise<PersistedSoundCardRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as PersistedSoundCardRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function dataUrlToParts(
  dataUrl: string,
  fallbackMime: string,
): { bytes: ArrayBuffer; mimeType: string } | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mimeType = mimeMatch ? mimeMatch[1] : fallbackMime;
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes: bytes.buffer, mimeType };
  } catch {
    return null;
  }
}

function resizeImageToJpegBytes(
  file: File,
  maxDim = 800,
): Promise<{ bytes: ArrayBuffer; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const fallbackRaw = () =>
      file
        .arrayBuffer()
        .then((bytes) => resolve({ bytes, mimeType: file.type || 'image/jpeg' }))
        .catch(reject);

    const tempUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(tempUrl);
          fallbackRaw();
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(tempUrl);
            if (!blob) {
              fallbackRaw();
              return;
            }
            blob
              .arrayBuffer()
              .then((bytes) => resolve({ bytes, mimeType: 'image/jpeg' }))
              .catch(fallbackRaw);
          },
          'image/jpeg',
          0.85,
        );
      } catch {
        URL.revokeObjectURL(tempUrl);
        fallbackRaw();
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      fallbackRaw();
    };
    img.src = tempUrl;
  });
}

function recordToSoundCard(rec: PersistedSoundCardRecord): SessionSoundCard {
  const imageBlob = new Blob([rec.imageBytes], { type: rec.imageMimeType || 'image/jpeg' });
  const audioBlob = new Blob([rec.audioBytes], { type: rec.audioMimeType || 'audio/mpeg' });
  return {
    id: rec.id,
    label: rec.label || '',
    imageUrl: URL.createObjectURL(imageBlob),
    audioUrl: URL.createObjectURL(audioBlob),
    audioFileName: rec.audioFileName || '',
    createdAt: rec.createdAt || Date.now(),
  };
}

export async function loadPersistedSoundCards(): Promise<SessionSoundCard[]> {
  if (typeof window === 'undefined') return [];

  let records: PersistedSoundCardRecord[] = [];
  try {
    records = await getAllSoundCardRecords();
  } catch {
    records = [];
  }

  // Migrate any legacy sessionStorage base64 cards into IndexedDB seamlessly
  try {
    const legacyRaw = window.sessionStorage.getItem(LEGACY_SESSION_KEY);
    if (legacyRaw) {
      const legacyList = JSON.parse(legacyRaw) as LegacyPersistedSessionCard[];
      if (Array.isArray(legacyList)) {
        const existingIds = new Set(records.map((r) => r.id));
        for (const item of legacyList) {
          if (!item || !item.id || existingIds.has(item.id)) continue;
          if (!item.imageDataUrl || !item.audioDataUrl) continue;
          const imgParts = dataUrlToParts(item.imageDataUrl, 'image/jpeg');
          const audParts = dataUrlToParts(item.audioDataUrl, item.audioMimeType || 'audio/mpeg');
          if (!imgParts || !audParts) continue;
          const migrated: PersistedSoundCardRecord = {
            id: item.id,
            label: item.label || '',
            imageBytes: imgParts.bytes,
            imageMimeType: imgParts.mimeType,
            audioBytes: audParts.bytes,
            audioMimeType: item.audioMimeType || audParts.mimeType,
            audioFileName: item.audioFileName || '',
            createdAt: item.createdAt || Date.now(),
          };
          records.push(migrated);
          try {
            await putSoundCardRecord(migrated);
          } catch {
            // ignore IDB write error during best-effort migration
          }
        }
      }
      window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
    }
  } catch {
    // ignore legacy sessionStorage read/parse issues
  }

  records.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  return records
    .filter((r) => r && r.id && r.imageBytes && r.audioBytes)
    .map(recordToSoundCard);
}

export async function createSessionSoundCard(
  imageFile: File,
  audioFile: File,
  customLabel = '',
): Promise<SessionSoundCard> {
  const id = `sc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = Date.now();
  const trimmedLabel = customLabel.trim();

  // Materialize binary bytes BEFORE starting IndexedDB transaction so mobile file handles stay readable
  const [{ bytes: imageBytes, mimeType: imageMimeType }, audioBytes] = await Promise.all([
    resizeImageToJpegBytes(imageFile),
    audioFile.arrayBuffer(),
  ]);

  const record: PersistedSoundCardRecord = {
    id,
    label: trimmedLabel,
    imageBytes,
    imageMimeType,
    audioBytes,
    audioMimeType: audioFile.type || 'audio/mpeg',
    audioFileName: audioFile.name,
    createdAt,
  };

  try {
    await putSoundCardRecord(record);
  } catch {
    // Gracefully keep card playable in memory if IndexedDB is unavailable
  }

  return recordToSoundCard(record);
}

export async function removePersistedSessionSoundCard(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearPersistedSessionSoundCards(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
    } catch {
      // ignore
    }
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

export function revokeSessionSoundCardUrls(card: SessionSoundCard): void {
  if (card.imageUrl.startsWith('blob:')) {
    URL.revokeObjectURL(card.imageUrl);
  }
  if (card.audioUrl.startsWith('blob:')) {
    URL.revokeObjectURL(card.audioUrl);
  }
}

export const SOUND_CARD_BUNDLE_FORMAT = 'little-star-sound-cards';
export const SOUND_CARD_BUNDLE_VERSION = 1;

export interface ExportedSoundCardItem {
  id: string;
  label: string;
  imageDataUrl: string;
  imageMimeType: string;
  audioDataUrl: string;
  audioMimeType: string;
  audioFileName: string;
  createdAt: number;
}

export interface SoundCardBundle {
  format: typeof SOUND_CARD_BUNDLE_FORMAT;
  version: typeof SOUND_CARD_BUNDLE_VERSION;
  exportedAt: string;
  cards: ExportedSoundCardItem[];
}

function arrayBufferToDataUrl(buffer: ArrayBuffer, mimeType: string): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return `data:${mimeType};base64,${window.btoa(binary)}`;
}

async function fetchUrlAsParts(
  url: string,
  fallbackMime: string,
): Promise<{ bytes: ArrayBuffer; mimeType: string }> {
  const res = await fetch(url);
  const blob = await res.blob();
  const bytes = await blob.arrayBuffer();
  return { bytes, mimeType: blob.type || fallbackMime };
}

export async function exportSoundCardsBundle(
  fallbackCards: SessionSoundCard[] = [],
): Promise<SoundCardBundle> {
  let records: PersistedSoundCardRecord[] = [];
  try {
    records = await getAllSoundCardRecords();
  } catch {
    records = [];
  }

  let cards: ExportedSoundCardItem[] = [];
  if (records.length > 0) {
    records.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    cards = records
      .filter((r) => r && r.id && r.imageBytes && r.audioBytes)
      .map((r) => ({
        id: r.id,
        label: r.label || '',
        imageDataUrl: arrayBufferToDataUrl(r.imageBytes, r.imageMimeType || 'image/jpeg'),
        imageMimeType: r.imageMimeType || 'image/jpeg',
        audioDataUrl: arrayBufferToDataUrl(r.audioBytes, r.audioMimeType || 'audio/mpeg'),
        audioMimeType: r.audioMimeType || 'audio/mpeg',
        audioFileName: r.audioFileName || '',
        createdAt: r.createdAt || Date.now(),
      }));
  } else if (fallbackCards.length > 0) {
    for (const c of fallbackCards) {
      const img = c.imageUrl.startsWith('data:')
        ? dataUrlToParts(c.imageUrl, 'image/jpeg')
        : await fetchUrlAsParts(c.imageUrl, 'image/jpeg');
      const aud = c.audioUrl.startsWith('data:')
        ? dataUrlToParts(c.audioUrl, 'audio/mpeg')
        : await fetchUrlAsParts(c.audioUrl, 'audio/mpeg');
      if (!img || !aud) continue;
      cards.push({
        id: c.id,
        label: c.label || '',
        imageDataUrl: arrayBufferToDataUrl(img.bytes, img.mimeType),
        imageMimeType: img.mimeType,
        audioDataUrl: arrayBufferToDataUrl(aud.bytes, aud.mimeType),
        audioMimeType: aud.mimeType,
        audioFileName: c.audioFileName || '',
        createdAt: c.createdAt || Date.now(),
      });
    }
  }

  return {
    format: SOUND_CARD_BUNDLE_FORMAT,
    version: SOUND_CARD_BUNDLE_VERSION,
    exportedAt: new Date().toISOString(),
    cards,
  };
}

export function parseSoundCardsBundle(rawText: string): ExportedSoundCardItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid sound card bundle JSON');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid sound card bundle');
  }
  const obj = parsed as Partial<SoundCardBundle>;
  if (obj.format !== SOUND_CARD_BUNDLE_FORMAT || !Array.isArray(obj.cards)) {
    throw new Error('Invalid sound card bundle format');
  }

  const validItems: ExportedSoundCardItem[] = [];
  for (const rawItem of obj.cards) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Partial<ExportedSoundCardItem>;
    if (
      typeof item.imageDataUrl !== 'string' ||
      !item.imageDataUrl.startsWith('data:') ||
      typeof item.audioDataUrl !== 'string' ||
      !item.audioDataUrl.startsWith('data:')
    ) {
      continue;
    }
    validItems.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '',
      label: typeof item.label === 'string' ? item.label : '',
      imageDataUrl: item.imageDataUrl,
      imageMimeType: typeof item.imageMimeType === 'string' ? item.imageMimeType : 'image/jpeg',
      audioDataUrl: item.audioDataUrl,
      audioMimeType: typeof item.audioMimeType === 'string' ? item.audioMimeType : 'audio/mpeg',
      audioFileName: typeof item.audioFileName === 'string' ? item.audioFileName : '',
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    });
  }

  if (validItems.length === 0) {
    throw new Error('Invalid or empty sound card bundle');
  }
  return validItems;
}

export async function importSoundCardsBundle(
  rawText: string,
  existingIds: Set<string>,
): Promise<{ added: SessionSoundCard[]; skipped: number }> {
  const items = parseSoundCardsBundle(rawText);
  const seenIds = new Set(existingIds);
  const added: SessionSoundCard[] = [];
  let skipped = 0;
  let validDecoded = 0;

  for (const item of items) {
    const id = item.id || `sc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    if (seenIds.has(id)) {
      skipped++;
      continue;
    }
    const imgParts = dataUrlToParts(item.imageDataUrl, item.imageMimeType || 'image/jpeg');
    const audParts = dataUrlToParts(item.audioDataUrl, item.audioMimeType || 'audio/mpeg');
    if (!imgParts || !audParts) {
      continue;
    }
    validDecoded++;
    const record: PersistedSoundCardRecord = {
      id,
      label: item.label.trim(),
      imageBytes: imgParts.bytes,
      imageMimeType: item.imageMimeType || imgParts.mimeType,
      audioBytes: audParts.bytes,
      audioMimeType: item.audioMimeType || audParts.mimeType,
      audioFileName: item.audioFileName || '',
      createdAt: item.createdAt || Date.now(),
    };
    try {
      await putSoundCardRecord(record);
    } catch {
      // Keep card playable in memory if IndexedDB is unavailable
    }
    seenIds.add(id);
    added.push(recordToSoundCard(record));
  }

  if (added.length === 0 && skipped === 0 && validDecoded === 0) {
    throw new Error('No valid sound cards could be decoded');
  }

  return { added, skipped };
}
