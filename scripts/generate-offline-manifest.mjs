import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, out);
    } else if (st.isFile()) {
      out.push(relative(DIST, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

function fileHash8(absPath) {
  const buf = readFileSync(absPath);
  return createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

let commit = '';
try {
  commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();
} catch {
  commit = 'local';
}
const version = `${commit || 'local'}-${Date.now().toString(36)}`;

const allFiles = walk(DIST).sort();
const core = [];
const audio = [];
const mediapipe = [];

for (const rel of allFiles) {
  if (rel === 'sw.js' || rel === 'offline-manifest.json') continue;
  const entry = { path: rel, hash: fileHash8(join(DIST, rel)) };
  if (rel.startsWith('audio/')) {
    audio.push(entry);
  } else if (rel.startsWith('mediapipe/')) {
    mediapipe.push(entry);
  } else {
    core.push(entry);
  }
}

const manifest = {
  version,
  generatedAt: new Date().toISOString(),
  core,
  audio,
  mediapipe,
};

writeFileSync(join(DIST, 'offline-manifest.json'), JSON.stringify(manifest));

const swPath = join(DIST, 'sw.js');
if (existsSync(swPath)) {
  const swText = readFileSync(swPath, 'utf8').replaceAll('__SW_CACHE_VERSION__', version);
  writeFileSync(swPath, swText);
}

console.log(
  `[offline-manifest] version=${version} core=${core.length} audio=${audio.length} mediapipe=${mediapipe.length}`,
);
