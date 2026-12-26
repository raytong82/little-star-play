import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const WASM_SRC_DIR = join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const WASM_DEST_DIR = join(ROOT, 'public', 'mediapipe', 'wasm');
const MODELS_DEST_DIR = join(ROOT, 'public', 'mediapipe', 'models');

const MODELS = [
  {
    name: 'hand_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    minBytes: 1_000_000,
  },
  {
    name: 'pose_landmarker_lite.task',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    minBytes: 1_000_000,
  },
  {
    name: 'face_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    minBytes: 1_000_000,
  },
];

function syncWasm() {
  if (!existsSync(WASM_SRC_DIR)) {
    console.warn(`[sync-mediapipe] Skipping WASM copy: ${WASM_SRC_DIR} not found.`);
    return;
  }
  mkdirSync(WASM_DEST_DIR, { recursive: true });
  let copied = 0;
  let skipped = 0;
  for (const file of readdirSync(WASM_SRC_DIR)) {
    const src = join(WASM_SRC_DIR, file);
    const dest = join(WASM_DEST_DIR, file);
    const srcStat = statSync(src);
    if (!srcStat.isFile()) continue;
    if (existsSync(dest) && statSync(dest).size === srcStat.size) {
      skipped++;
      continue;
    }
    copyFileSync(src, dest);
    copied++;
  }
  console.log(`[sync-mediapipe] WASM: ${copied} copied, ${skipped} up-to-date.`);
}

async function syncModels() {
  mkdirSync(MODELS_DEST_DIR, { recursive: true });
  let downloaded = 0;
  let skipped = 0;

  for (const model of MODELS) {
    const dest = join(MODELS_DEST_DIR, model.name);
    if (existsSync(dest) && statSync(dest).size >= model.minBytes) {
      skipped++;
      continue;
    }

    const tmp = `${dest}.tmp`;
    try {
      console.log(`[sync-mediapipe] Downloading ${model.name}...`);
      const resp = await fetch(model.url);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} for ${model.url}`);
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.byteLength < model.minBytes) {
        throw new Error(`Downloaded file too small (${buf.byteLength} bytes)`);
      }
      writeFileSync(tmp, buf);
      renameSync(tmp, dest);
      downloaded++;
    } catch (err) {
      if (existsSync(tmp)) {
        try {
          unlinkSync(tmp);
        } catch {
          // ignore
        }
      }
      console.warn(
        `[sync-mediapipe] Warning: could not download ${model.name} (${err instanceof Error ? err.message : String(err)}). Runtime will fall back to CDN if needed.`,
      );
    }
  }
  console.log(`[sync-mediapipe] Models: ${downloaded} downloaded, ${skipped} up-to-date.`);
}

syncWasm();
await syncModels();
