// Strictly local, browser-persisted voice echo memories (IndexedDB).
// Audio never leaves the device. WAV export works universally on iOS Safari, Android & desktop.

export interface SavedVoiceMemory {
  id: string;
  animalId: string;
  animalEmoji: string;
  rate: number;
  durationSec: number;
  mimeType: string;
  audioBytes: ArrayBuffer;
  createdAt: number;
}

const DB_NAME = 'little_star_play_voice_echo_v1';
const STORE_NAME = 'memories';

function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.max(0.65, Math.min(1.8, rate));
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
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Encodes a Web Audio AudioBuffer into a universally playable 16-bit PCM RIFF/WAVE Blob.
 */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.max(1, Math.min(2, buffer.numberOfChannels || 1));
  const sampleRate = Math.max(8000, Math.round(buffer.sampleRate || 44100));
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(arrayBuffer);

  // RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');

  // fmt sub-chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample

  // data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/**
 * Renders a pitch/speed-shifted copy of rawBuffer into a 16-bit PCM WAV Blob via OfflineAudioContext.
 * Falls back to encoding rawBuffer directly if OfflineAudioContext is unavailable or fails.
 */
export async function renderPitchShiftedWav(rawBuffer: AudioBuffer, rate: number): Promise<Blob> {
  const safeRate = clampRate(rate);
  if (Math.abs(safeRate - 1) < 0.01) {
    return encodeAudioBufferToWav(rawBuffer);
  }

  const OfflineCtx =
    typeof window !== 'undefined'
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext
      : undefined;

  if (!OfflineCtx) {
    return encodeAudioBufferToWav(rawBuffer);
  }

  try {
    const numChannels = Math.max(1, Math.min(2, rawBuffer.numberOfChannels || 1));
    const sampleRate = Math.max(8000, Math.round(rawBuffer.sampleRate || 44100));
    const outLength = Math.max(1, Math.ceil(rawBuffer.length / safeRate));
    const offline = new OfflineCtx(numChannels, outLength, sampleRate);
    const src = offline.createBufferSource();
    src.buffer = rawBuffer;
    src.playbackRate.value = safeRate;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return encodeAudioBufferToWav(rendered);
  } catch {
    return encodeAudioBufferToWav(rawBuffer);
  }
}

export async function saveVoiceMemory(memory: SavedVoiceMemory): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(memory);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listVoiceMemories(): Promise<SavedVoiceMemory[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedVoiceMemory[]) || [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteVoiceMemory(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllVoiceMemories(): Promise<void> {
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
