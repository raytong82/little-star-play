import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { EdgeTTS } from 'node-edge-tts';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataTsPath = path.join(rootDir, 'src', 'data', 'speechGameData.ts');

async function loadSpeechTokens() {
  const result = await build({
    entryPoints: [dataTsPath],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  const mod = await import(dataUrl);
  if (!Array.isArray(mod.ALL_SPEECH_TOKENS)) {
    throw new Error('Could not load ALL_SPEECH_TOKENS from src/data/speechGameData.ts');
  }
  return mod.ALL_SPEECH_TOKENS;
}

const VOICES = {
  yue: {
    voice: 'zh-HK-HiuMaanNeural',
    lang: 'zh-HK',
    rate: '-5%',
    pitch: '+6Hz',
  },
  en: {
    voice: 'en-US-AnaNeural',
    lang: 'en-US',
    rate: '-5%',
    pitch: '+4Hz',
  },
};

async function generateClip(lang, text, outFile, useDefaultPitch = false) {
  try {
    const stat = await fs.stat(outFile);
    if (stat.size > 500) return 'skipped';
  } catch {
    // file does not exist yet
  }

  const cfg = VOICES[lang];
  const tts = new EdgeTTS({
    voice: cfg.voice,
    lang: cfg.lang,
    rate: cfg.rate,
    pitch: useDefaultPitch ? 'default' : cfg.pitch,
    outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
    timeout: 20000,
  });
  await tts.ttsPromise(text, outFile);
  return 'generated';
}

async function main() {
  const tokens = await loadSpeechTokens();
  const jobs = [];

  for (const token of tokens) {
    jobs.push({
      lang: 'yue',
      id: token.id,
      text: token.ttsYue,
      outFile: path.join(rootDir, 'public', 'audio', 'speech-tokens', 'yue', `${token.id}.mp3`),
    });
    jobs.push({
      lang: 'en',
      id: token.id,
      text: token.ttsEn,
      outFile: path.join(rootDir, 'public', 'audio', 'speech-tokens', 'en', `${token.id}.mp3`),
    });
  }

  await fs.mkdir(path.join(rootDir, 'public', 'audio', 'speech-tokens', 'yue'), {
    recursive: true,
  });
  await fs.mkdir(path.join(rootDir, 'public', 'audio', 'speech-tokens', 'en'), {
    recursive: true,
  });

  console.log(`Generating ${jobs.length} speech token clips (${tokens.length} yue + ${tokens.length} en)...`);

  let genCount = 0;
  let skipCount = 0;
  let failCount = 0;

  const queue = [...jobs];
  const workers = Array.from({ length: 2 }, async () => {
    while (queue.length > 0) {
      const job = queue.shift();
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const useDefaultPitch = attempt >= 2;
          const status = await generateClip(job.lang, job.text, job.outFile, useDefaultPitch);
          if (status === 'generated') {
            genCount++;
            await new Promise((r) => setTimeout(r, 200));
          } else {
            skipCount++;
          }
          break;
        } catch (err) {
          await fs.rm(job.outFile, { force: true }).catch(() => {});
          if (attempt === 3) {
            failCount++;
            console.error(`  Failed [${job.lang}/${job.id}]:`, err?.message || err);
          } else {
            await new Promise((r) => setTimeout(r, 900 * attempt));
          }
        }
      }
    }
  });

  await Promise.all(workers);
  console.log(`Done: ${genCount} generated, ${skipCount} skipped, ${failCount} failed.`);

  if (failCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
