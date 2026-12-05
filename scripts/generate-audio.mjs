import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EdgeTTS } from 'node-edge-tts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const translationsPath = path.join(rootDir, 'src', 'i18n', 'translations.ts');

async function loadVoiceClips() {
  const src = await fs.readFile(translationsPath, 'utf8');
  const startMarker = 'export const VOICE_CLIPS = {';
  const endMarker = '} as const;';
  const startIdx = src.indexOf(startMarker);
  const endIdx = src.indexOf(endMarker, startIdx);
  if (startIdx === -1 || endIdx === -1) {
    throw new Error('Could not locate VOICE_CLIPS in translations.ts');
  }
  const objectLiteral = src.slice(startIdx + 'export const VOICE_CLIPS = '.length, endIdx + 1);
  return new Function(`return (${objectLiteral});`)();
}

const VOICES = {
  yue: { voice: 'zh-HK-HiuMaanNeural', lang: 'zh-HK' },
  en: { voice: 'en-US-AnaNeural', lang: 'en-US' },
};

async function generateClip(lang, text, outFile) {
  try {
    const stat = await fs.stat(outFile);
    if (stat.size > 500) return 'skipped';
  } catch {
    // file does not exist yet
  }

  const tts = new EdgeTTS({
    voice: VOICES[lang].voice,
    lang: VOICES[lang].lang,
    outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
    timeout: 15000,
  });
  await tts.ttsPromise(text, outFile);
  return 'generated';
}

async function main() {
  const clips = await loadVoiceClips();
  const entries = Object.entries(clips);

  for (const lang of ['yue', 'en']) {
    const outDir = path.join(rootDir, 'public', 'audio', lang);
    await fs.mkdir(outDir, { recursive: true });
    console.log(`\nGenerating ${entries.length} clips for [${lang}] (${VOICES[lang].voice})...`);

    let genCount = 0;
    let skipCount = 0;
    let failCount = 0;

    const queue = [...entries];
    const workers = Array.from({ length: 3 }, async () => {
      while (queue.length > 0) {
        const [id, texts] = queue.shift();
        const outFile = path.join(outDir, `${id}.mp3`);
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const status = await generateClip(lang, texts[lang], outFile);
            if (status === 'generated') genCount++;
            else skipCount++;
            break;
          } catch (err) {
            if (attempt === 3) {
              failCount++;
              console.error(`  Failed [${lang}/${id}]:`, err?.message || err);
            } else {
              await new Promise((r) => setTimeout(r, 700 * attempt));
            }
          }
        }
      }
    });

    await Promise.all(workers);
    console.log(`  Done [${lang}]: ${genCount} generated, ${skipCount} skipped, ${failCount} failed.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
