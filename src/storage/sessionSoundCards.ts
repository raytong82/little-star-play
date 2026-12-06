// Strictly local, browser-session-only custom sound cards (photo + audio).
// Uses sessionStorage as a best-effort tab-refresh cache and ObjectURLs for live playback.
// Never uploaded to any server or shared across sessions.

export interface SessionSoundCard {
  id: string;
  label: string;
  imageUrl: string;
  audioUrl: string;
  audioFileName: string;
  createdAt: number;
}

interface PersistedSessionCard {
  id: string;
  label: string;
  imageDataUrl: string;
  audioDataUrl: string;
  audioMimeType: string;
  audioFileName: string;
  createdAt: number;
}

const SESSION_KEY = 'little_star_play_session_sound_cards_v1';
const MAX_PERSIST_AUDIO_BYTES = 3 * 1024 * 1024;

const persistedEntries = new Map<string, PersistedSessionCard>();

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(file);
  });
}

function resizeImageToDataUrl(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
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
          fileToDataUrl(file).then(resolve, reject);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(tempUrl);
        resolve(dataUrl);
      } catch {
        URL.revokeObjectURL(tempUrl);
        fileToDataUrl(file).then(resolve, reject);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      fileToDataUrl(file).then(resolve, reject);
    };
    img.src = tempUrl;
  });
}

function dataUrlToBlobUrl(dataUrl: string, fallbackMime = 'audio/mpeg'): string {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl;
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

function syncSessionStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const list = Array.from(persistedEntries.values());
    if (list.length === 0) {
      window.sessionStorage.removeItem(SESSION_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(list));
    }
  } catch {
    // Gracefully ignore sessionStorage QuotaExceededError so in-memory cards still work
  }
}

export function loadSessionSoundCards(): SessionSoundCard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PersistedSessionCard[];
    if (!Array.isArray(parsed)) return [];
    persistedEntries.clear();
    const cards: SessionSoundCard[] = [];
    for (const entry of parsed) {
      if (!entry || !entry.id || !entry.imageDataUrl || !entry.audioDataUrl) continue;
      persistedEntries.set(entry.id, entry);
      cards.push({
        id: entry.id,
        label: entry.label || '',
        imageUrl: entry.imageDataUrl,
        audioUrl: dataUrlToBlobUrl(entry.audioDataUrl, entry.audioMimeType || 'audio/mpeg'),
        audioFileName: entry.audioFileName || '',
        createdAt: entry.createdAt || Date.now(),
      });
    }
    return cards;
  } catch {
    return [];
  }
}

export async function createSessionSoundCard(
  imageFile: File,
  audioFile: File,
  customLabel = '',
): Promise<SessionSoundCard> {
  const id = `sc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = Date.now();
  const trimmedLabel = customLabel.trim();

  let imageUrl = '';
  let imageDataUrl = '';
  try {
    imageDataUrl = await resizeImageToDataUrl(imageFile);
    imageUrl = imageDataUrl;
  } catch {
    imageUrl = URL.createObjectURL(imageFile);
  }

  const audioUrl = URL.createObjectURL(audioFile);

  if (imageDataUrl && audioFile.size <= MAX_PERSIST_AUDIO_BYTES) {
    try {
      const audioDataUrl = await fileToDataUrl(audioFile);
      persistedEntries.set(id, {
        id,
        label: trimmedLabel,
        imageDataUrl,
        audioDataUrl,
        audioMimeType: audioFile.type || 'audio/mpeg',
        audioFileName: audioFile.name,
        createdAt,
      });
      syncSessionStorage();
    } catch {
      // Ignore file-read or storage quota errors; card remains playable in-memory
    }
  }

  return {
    id,
    label: trimmedLabel,
    imageUrl,
    audioUrl,
    audioFileName: audioFile.name,
    createdAt,
  };
}

export function removePersistedSessionSoundCard(id: string): void {
  if (persistedEntries.delete(id)) {
    syncSessionStorage();
  }
}

export function clearPersistedSessionSoundCards(): void {
  persistedEntries.clear();
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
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
