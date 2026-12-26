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
  if (rel.startsWith('audio/')) {
    audio.push(rel);
  } else if (rel.startsWith('mediapipe/')) {
    mediapipe.push(rel);
  } else {
    core.push(rel);
  }
}

const manifest = {
  version,
  generatedAt: new Date().toISOString(),
  core,
  audio,
  mediapipe,
};

writeFileSync(join(DIST, 'offline-manifest.json'), JSON.stringify(manifest, null, 2));

const swPath = join(DIST, 'sw.js');
if (existsSync(swPath)) {
  const swText = readFileSync(swPath, 'utf8').replaceAll('__SW_CACHE_VERSION__', version);
  writeFileSync(swPath, swText);
}

console.log(
  `[offline-manifest] version=${version} core=${core.length} audio=${audio.length} mediapipe=${mediapipe.length}`,
);
