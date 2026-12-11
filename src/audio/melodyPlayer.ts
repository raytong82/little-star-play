import { SongPhrase, getPhraseDurationMs, noteNameToHz } from '../data/songs';
import { Language } from '../i18n/translations';
import { isAudioMuted } from './audioManager';

let melodyCtx: AudioContext | null = null;
let melodyPlayToken = 0;

interface ActivePlayback {
  token: number;
  timers: number[];
  nodes: AudioScheduledSourceNode[];
  gains: GainNode[];
  audioEl: HTMLAudioElement | null;
  resolve: ((completed: boolean) => void) | null;
  settled: boolean;
}

let activePlayback: ActivePlayback | null = null;
let activeSpeechCleanup: (() => void) | null = null;

function getMelodyCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!melodyCtx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      melodyCtx = new AC();
    }
  }
  if (melodyCtx && melodyCtx.state === 'suspended') {
    melodyCtx.resume().catch(() => {});
  }
  return melodyCtx;
}

export function unlockMelodyAudio(): void {
  getMelodyCtx();
}

function playMusicBoxNote(
  ctx: AudioContext,
  freqHz: number,
  startTime: number,
  durationSec: number,
  volume: number,
  registry: ActivePlayback,
): void {
  const safeDur = Math.max(0.12, durationSec);
  const peak = Math.min(0.45, Math.max(0.02, volume * 0.24));

  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();
  const harmGain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freqHz, startTime);

  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(freqHz * 2, startTime);

  const attackEnd = startTime + 0.012;
  const releaseEnd = startTime + safeDur * 0.96;

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peak, attackEnd);
  gain.gain.exponentialRampToValueAtTime(0.0008, releaseEnd);

  harmGain.gain.setValueAtTime(0.0001, startTime);
  harmGain.gain.linearRampToValueAtTime(peak * 0.25, attackEnd);
  harmGain.gain.exponentialRampToValueAtTime(0.0005, startTime + safeDur * 0.72);

  osc.connect(gain);
  harmonic.connect(harmGain);
  gain.connect(ctx.destination);
  harmGain.connect(ctx.destination);

  osc.start(startTime);
  harmonic.start(startTime);
  osc.stop(releaseEnd + 0.03);
  harmonic.stop(startTime + safeDur * 0.75 + 0.03);

  registry.nodes.push(osc, harmonic);
  registry.gains.push(gain, harmGain);
}

function finalizePlayback(pb: ActivePlayback, completed: boolean): void {
  if (pb.settled) return;
  pb.settled = true;

  for (const id of pb.timers) {
    window.clearTimeout(id);
  }
  pb.timers = [];

  for (const g of pb.gains) {
    try {
      g.gain.cancelScheduledValues(0);
      g.gain.value = 0;
      g.disconnect();
    } catch {
      // ignore already disconnected nodes
    }
  }
  for (const n of pb.nodes) {
    try {
      n.stop();
      n.disconnect();
    } catch {
      // ignore stopped nodes
    }
  }
  pb.nodes = [];
  pb.gains = [];

  if (pb.audioEl) {
    try {
      pb.audioEl.pause();
      pb.audioEl.currentTime = 0;
    } catch {
      // ignore
    }
    pb.audioEl = null;
  }

  if (activePlayback === pb) {
    activePlayback = null;
  }
  pb.resolve?.(completed);
  pb.resolve = null;
}

export function stopAllMelody(): void {
  melodyPlayToken++;
  if (activePlayback) {
    finalizePlayback(activePlayback, false);
  }
  if (activeSpeechCleanup) {
    activeSpeechCleanup();
    activeSpeechCleanup = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export interface PlayPhraseOptions {
  tempoScale?: number;
  volume?: number;
  onSyllable?: (syllableIndex: number) => void;
}

/**
 * Plays a single phrase with synchronized syllable callback for karaoke highlighting.
 * Resolves to true when the phrase finishes naturally, or false if stopped early.
 */
export function playPhraseMelody(
  phrase: SongPhrase,
  bpm: number,
  options: PlayPhraseOptions = {},
): { promise: Promise<boolean>; stop: () => void } {
  if (activePlayback) {
    finalizePlayback(activePlayback, false);
  }

  const token = ++melodyPlayToken;
  const tempoScale = options.tempoScale ?? 1;
  const volume = options.volume ?? 1;
  const safeBpm = Math.max(40, bpm * Math.max(0.4, tempoScale));
  const msPerBeat = 60000 / safeBpm;
  const muted = isAudioMuted();

  const pb: ActivePlayback = {
    token,
    timers: [],
    nodes: [],
    gains: [],
    audioEl: null,
    resolve: null,
    settled: false,
  };
  activePlayback = pb;

  const stop = () => {
    if (!pb.settled) {
      melodyPlayToken++;
      finalizePlayback(pb, false);
    }
  };

  const promise = new Promise<boolean>((resolve) => {
    pb.resolve = resolve;

    const totalMs = getPhraseDurationMs(phrase, bpm, tempoScale);
    let offsetMs = 0;

    // Schedule syllable highlights cleanly on JS clock
    phrase.syllables.forEach((syl, idx) => {
      const sylMs = syl.beats * msPerBeat;
      const tId = window.setTimeout(() => {
        if (pb.settled || melodyPlayToken !== token) return;
        options.onSyllable?.(idx);
      }, Math.max(0, Math.round(offsetMs)));
      pb.timers.push(tId);
      offsetMs += sylMs;
    });

    // Optional real sung audio clip per phrase
    if (phrase.vocalUrl && !muted) {
      const audio = new Audio(phrase.vocalUrl);
      audio.volume = Math.min(1, Math.max(0.1, volume));
      pb.audioEl = audio;
      audio.onended = () => finalizePlayback(pb, true);
      audio.onerror = () => finalizePlayback(pb, true);
      const safetyId = window.setTimeout(() => finalizePlayback(pb, true), Math.max(1500, totalMs + 1200));
      pb.timers.push(safetyId);
      audio.play().catch(() => {
        // Fallback: finish on visual timer
      });
      return;
    }

    // Synthesize warm music-box / marimba melody via Web Audio API
    if (!muted) {
      const ctx = getMelodyCtx();
      if (ctx) {
        const baseTime = ctx.currentTime + 0.04;
        let beatCursor = 0;
        for (const syl of phrase.syllables) {
          const sylSec = (syl.beats * msPerBeat) / 1000;
          const hz = noteNameToHz(syl.note);
          if (hz !== null) {
            playMusicBoxNote(ctx, hz, baseTime + beatCursor, sylSec, volume, pb);
          }
          beatCursor += sylSec;
        }
      }
    }

    const endTimer = window.setTimeout(() => {
      finalizePlayback(pb, true);
    }, Math.round(totalMs + 90));
    pb.timers.push(endTimer);
  });

  return { promise, stop };
}

/**
 * Speaks phrase lyrics via browser Web Speech API as a gentle pre-singing cue.
 * Always resolves (with a safety timeout) so mobile browsers never stall the game loop.
 */
export function speakPhraseLyrics(text: string, lang: Language): Promise<void> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || isAudioMuted() || !text.trim()) {
    return Promise.resolve();
  }

  if (activeSpeechCleanup) {
    activeSpeechCleanup();
    activeSpeechCleanup = null;
  }

  const token = melodyPlayToken;

  return new Promise((resolve) => {
    let settled = false;
    let safetyTimer = 0;

    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(safetyTimer);
      if (activeSpeechCleanup === finish) {
        activeSpeechCleanup = null;
      }
      resolve();
    };

    activeSpeechCleanup = finish;

    try {
      window.speechSynthesis.cancel();
      if (token !== melodyPlayToken) {
        finish();
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'yue' ? 'zh-HK' : 'en-US';
      utter.rate = 0.88;
      utter.pitch = 1.1;

      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = lang === 'yue' ? 'zh-HK' : 'en';
      const preferred =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix.toLowerCase())) ||
        (lang === 'yue' ? voices.find((v) => v.lang.toLowerCase().includes('hk')) : undefined);
      if (preferred) {
        utter.voice = preferred;
      }

      utter.onend = finish;
      utter.onerror = finish;
      safetyTimer = window.setTimeout(finish, 4500);
      window.speechSynthesis.speak(utter);
    } catch {
      finish();
    }
  });
}
