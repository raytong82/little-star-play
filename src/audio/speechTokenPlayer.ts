import { SPEECH_TOKEN_MAP } from '../data/speechGameData';
import { Language } from '../i18n/translations';
import { getCustomTokenVoice } from '../storage/speechVoiceDb';
import { isAudioMuted } from './audioManager';
import { unlockSfx } from './sfx';

export type SpeechPace = 'normal' | 'slow';

export interface PlaySpeechSequenceOptions {
  pace?: SpeechPace;
  onTokenIndex?: (index: number) => void;
}

interface ActiveSpeechSeq {
  token: number;
  timers: number[];
  sources: AudioBufferSourceNode[];
  gains: GainNode[];
  audioEl: HTMLAudioElement | null;
  objectUrls: string[];
  resolve: ((completed: boolean) => void) | null;
  settled: boolean;
}

let speechCtx: AudioContext | null = null;
let speechSeqToken = 0;
let activeSeq: ActiveSpeechSeq | null = null;

const bufferCache = new Map<string, AudioBuffer>();

function getSpeechCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!speechCtx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      speechCtx = new AC();
    }
  }
  if (speechCtx && speechCtx.state === 'suspended') {
    speechCtx.resume().catch(() => {});
  }
  return speechCtx;
}

export function unlockSpeechAudio(): void {
  unlockSfx();
  getSpeechCtx();
}

export function invalidateSpeechTokenCache(lang: Language, tokenId: string): void {
  bufferCache.delete(`${lang}:${tokenId}`);
}

export function clearSpeechTokenCache(): void {
  bufferCache.clear();
}

/**
 * Finds start and end sample bounds after trimming leading/trailing silence,
 * keeping gentle padding so spoken syllables never sound clipped.
 */
export function trimSilenceSamples(
  samples: Float32Array,
  sampleRate: number,
): { startSample: number; endSample: number } {
  const len = samples.length;
  if (len === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return { startSample: 0, endSample: len };
  }

  const minSkipLength = Math.round(0.08 * sampleRate);
  if (len <= minSkipLength) {
    return { startSample: 0, endSample: len };
  }

  const threshold = 0.012;
  let firstActive = -1;
  let lastActive = -1;

  for (let i = 0; i < len; i++) {
    if (Math.abs(samples[i]) > threshold) {
      firstActive = i;
      break;
    }
  }

  if (firstActive === -1) {
    return { startSample: 0, endSample: len };
  }

  for (let i = len - 1; i >= firstActive; i--) {
    if (Math.abs(samples[i]) > threshold) {
      lastActive = i;
      break;
    }
  }

  const leadPad = Math.round(0.028 * sampleRate);
  const tailPad = Math.round(0.035 * sampleRate);

  const startSample = Math.max(0, firstActive - leadPad);
  const endSample = Math.min(len, lastActive + 1 + tailPad);

  if (endSample <= startSample) {
    return { startSample: 0, endSample: len };
  }
  return { startSample, endSample };
}

function trimAudioBuffer(ctx: AudioContext, buffer: AudioBuffer): AudioBuffer {
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const { startSample, endSample } = trimSilenceSamples(ch0, sr);
  const sliceLen = endSample - startSample;

  if (sliceLen <= 0 || (startSample === 0 && endSample === buffer.length)) {
    return buffer;
  }

  const out = ctx.createBuffer(buffer.numberOfChannels, sliceLen, sr);
  const fadeSamples = Math.min(Math.floor(0.006 * sr), Math.floor(sliceLen / 4));

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < sliceLen; i++) {
      let sample = src[startSample + i];
      if (fadeSamples > 0) {
        if (i < fadeSamples) {
          sample *= i / fadeSamples;
        } else if (i >= sliceLen - fadeSamples) {
          sample *= (sliceLen - 1 - i) / fadeSamples;
        }
      }
      dst[i] = sample;
    }
  }
  return out;
}

async function loadTokenBuffer(
  ctx: AudioContext,
  tokenId: string,
  lang: Language,
): Promise<AudioBuffer | null> {
  const cacheKey = `${lang}:${tokenId}`;
  const cached = bufferCache.get(cacheKey);
  if (cached) return cached;

  try {
    const custom = await getCustomTokenVoice(lang, tokenId);
    let arrayBuf: ArrayBuffer;
    if (custom) {
      arrayBuf = await custom.blob.arrayBuffer();
    } else {
      const resp = await fetch(`/audio/speech-tokens/${lang}/${tokenId}.mp3`);
      if (!resp.ok) return null;
      arrayBuf = await resp.arrayBuffer();
    }

    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const trimmed = trimAudioBuffer(ctx, decoded);
    bufferCache.set(cacheKey, trimmed);
    return trimmed;
  } catch {
    return null;
  }
}

function finalizeSeq(seq: ActiveSpeechSeq, completed: boolean): void {
  if (seq.settled) return;
  seq.settled = true;

  for (const id of seq.timers) {
    window.clearTimeout(id);
  }
  seq.timers = [];

  for (const g of seq.gains) {
    try {
      g.gain.cancelScheduledValues(0);
      g.gain.value = 0;
      g.disconnect();
    } catch {
      // ignore
    }
  }
  for (const src of seq.sources) {
    try {
      src.stop();
      src.disconnect();
    } catch {
      // ignore
    }
  }
  seq.gains = [];
  seq.sources = [];

  if (seq.audioEl) {
    try {
      seq.audioEl.onended = null;
      seq.audioEl.onerror = null;
      seq.audioEl.pause();
      seq.audioEl.currentTime = 0;
    } catch {
      // ignore
    }
    seq.audioEl = null;
  }

  for (const url of seq.objectUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
  seq.objectUrls = [];

  if (activeSeq === seq) {
    activeSeq = null;
  }
  seq.resolve?.(completed);
  seq.resolve = null;
}

export function stopSpeechSequence(): void {
  speechSeqToken++;
  if (activeSeq) {
    finalizeSeq(activeSeq, false);
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function speakSingleWithWebSpeech(
  text: string,
  lang: Language,
  expectedToken: number,
  seq: ActiveSpeechSeq,
): Promise<void> {
  return new Promise((resolve) => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      seq.settled ||
      speechSeqToken !== expectedToken ||
      isAudioMuted()
    ) {
      resolve();
      return;
    }
    let done = false;
    let safetyTimer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(safetyTimer);
      resolve();
    };
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'yue' ? 'zh-HK' : 'en-US';
      utter.rate = 0.95;
      utter.pitch = 1.1;
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = lang === 'yue' ? 'zh-HK' : 'en';
      const preferred =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix.toLowerCase())) ||
        (lang === 'yue' ? voices.find((v) => v.lang.toLowerCase().includes('hk')) : undefined);
      if (preferred) utter.voice = preferred;
      utter.onend = finish;
      utter.onerror = finish;
      safetyTimer = window.setTimeout(finish, 3000);
      seq.timers.push(safetyTimer);
      window.speechSynthesis.speak(utter);
    } catch {
      finish();
    }
  });
}

async function playSingleFallbackToken(
  tokenId: string,
  lang: Language,
  expectedToken: number,
  seq: ActiveSpeechSeq,
): Promise<void> {
  if (seq.settled || speechSeqToken !== expectedToken || isAudioMuted()) return;

  const custom = await getCustomTokenVoice(lang, tokenId);
  if (seq.settled || speechSeqToken !== expectedToken || isAudioMuted()) return;

  let url: string;
  if (custom) {
    url = URL.createObjectURL(custom.blob);
    seq.objectUrls.push(url);
  } else {
    url = `/audio/speech-tokens/${lang}/${tokenId}.mp3`;
  }

  const playedViaElement = await new Promise<boolean>((resolve) => {
    const audio = new Audio(url);
    seq.audioEl = audio;
    let settled = false;
    const safety = window.setTimeout(() => finish(false), 3500);
    seq.timers.push(safety);

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(safety);
      if (seq.audioEl === audio) seq.audioEl = null;
      resolve(ok);
    };

    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.play().catch(() => finish(false));
  });

  if (!playedViaElement && !seq.settled && speechSeqToken === expectedToken) {
    const tokMeta = SPEECH_TOKEN_MAP[tokenId];
    const text = tokMeta ? (lang === 'yue' ? tokMeta.ttsYue : tokMeta.ttsEn) : tokenId;
    await speakSingleWithWebSpeech(text, lang, expectedToken, seq);
  }
}

/**
 * Plays a sequence of atomic speech tokens seamlessly using Web Audio API
 * (auto-trimmed custom recordings mixed seamlessly with default MP3 tokens).
 */
export function playSpeechTokenSequence(
  tokenIds: string[],
  lang: Language,
  options: PlaySpeechSequenceOptions = {},
): { promise: Promise<boolean>; stop: () => void } {
  if (activeSeq) {
    finalizeSeq(activeSeq, false);
  }

  const token = ++speechSeqToken;
  const pace: SpeechPace = options.pace ?? 'normal';
  const gapSec = pace === 'slow' ? 0.22 : 0.055;

  const seq: ActiveSpeechSeq = {
    token,
    timers: [],
    sources: [],
    gains: [],
    audioEl: null,
    objectUrls: [],
    resolve: null,
    settled: false,
  };
  activeSeq = seq;

  const stop = () => {
    if (!seq.settled) {
      speechSeqToken++;
      finalizeSeq(seq, false);
    }
  };

  const promise = new Promise<boolean>((resolve) => {
    seq.resolve = resolve;

    if (tokenIds.length === 0) {
      finalizeSeq(seq, true);
      return;
    }

    // Visual-only karaoke timing when audio is muted
    if (isAudioMuted()) {
      const stepMs = pace === 'slow' ? 460 : 320;
      tokenIds.forEach((_, idx) => {
        const tId = window.setTimeout(() => {
          if (seq.settled || speechSeqToken !== token) return;
          options.onTokenIndex?.(idx);
        }, idx * stepMs);
        seq.timers.push(tId);
      });
      const endId = window.setTimeout(() => {
        finalizeSeq(seq, true);
      }, tokenIds.length * stepMs + 40);
      seq.timers.push(endId);
      return;
    }

    const ctx = getSpeechCtx();

    const run = async () => {
      if (ctx) {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const buffers = await Promise.all(tokenIds.map((id) => loadTokenBuffer(ctx, id, lang)));
        if (seq.settled || speechSeqToken !== token) return;

        // If all tokens decoded cleanly, schedule them seamlessly on the Web Audio clock
        if (buffers.every((b): b is AudioBuffer => b !== null)) {
          const baseTime = ctx.currentTime + 0.03;
          let offsetSec = 0;

          buffers.forEach((buf, idx) => {
            const src = ctx.createBufferSource();
            const gain = ctx.createGain();
            src.buffer = buf;
            gain.gain.setValueAtTime(1.0, baseTime + offsetSec);
            src.connect(gain);
            gain.connect(ctx.destination);
            src.start(baseTime + offsetSec);

            seq.sources.push(src);
            seq.gains.push(gain);

            const highlightId = window.setTimeout(() => {
              if (seq.settled || speechSeqToken !== token) return;
              options.onTokenIndex?.(idx);
            }, Math.max(0, Math.round(offsetSec * 1000)));
            seq.timers.push(highlightId);

            offsetSec += buf.duration + gapSec;
          });

          const endMs = Math.max(100, Math.round(offsetSec * 1000 + 60));
          const endTimer = window.setTimeout(() => {
            finalizeSeq(seq, true);
          }, endMs);
          seq.timers.push(endTimer);
          return;
        }
      }

      // Fallback: sequential playback mixing decoded buffers / HTMLAudioElement / Web Speech
      for (let i = 0; i < tokenIds.length; i++) {
        if (seq.settled || speechSeqToken !== token) return;
        options.onTokenIndex?.(i);

        let playedViaBuffer = false;
        if (ctx) {
          const buf = await loadTokenBuffer(ctx, tokenIds[i], lang);
          if (seq.settled || speechSeqToken !== token) return;
          if (buf) {
            playedViaBuffer = true;
            await new Promise<void>((res) => {
              const src = ctx.createBufferSource();
              const gain = ctx.createGain();
              src.buffer = buf;
              src.connect(gain);
              gain.connect(ctx.destination);
              seq.sources.push(src);
              seq.gains.push(gain);
              const tId = window.setTimeout(res, Math.round(buf.duration * 1000 + 20));
              seq.timers.push(tId);
              src.onended = () => {
                window.clearTimeout(tId);
                res();
              };
              src.start();
            });
          }
        }

        if (!playedViaBuffer) {
          await playSingleFallbackToken(tokenIds[i], lang, token, seq);
        }

        if (seq.settled || speechSeqToken !== token) return;
        if (i < tokenIds.length - 1) {
          await new Promise<void>((res) => {
            const gId = window.setTimeout(res, Math.round(gapSec * 1000));
            seq.timers.push(gId);
          });
        }
      }

      finalizeSeq(seq, true);
    };

    run().catch(() => {
      finalizeSeq(seq, false);
    });
  });

  return { promise, stop };
}

export function playSpeechToken(
  tokenId: string,
  lang: Language,
): { promise: Promise<boolean>; stop: () => void } {
  return playSpeechTokenSequence([tokenId], lang, { pace: 'normal' });
}
