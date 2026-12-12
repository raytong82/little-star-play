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
  filters: AudioNode[];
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

/**
 * Warm piano/kalimba lead note: triangle fundamental + soft 2nd & 3rd harmonics
 * through a gentle lowpass filter so accompaniment feels musical and pleasant.
 */
function playWarmLeadNote(
  ctx: AudioContext,
  freqHz: number,
  startTime: number,
  durationSec: number,
  volume: number,
  registry: ActivePlayback,
): void {
  const safeDur = Math.max(0.14, durationSec);
  const peak = Math.min(0.42, Math.max(0.015, volume * 0.22));

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2600, startTime);
  filter.Q.setValueAtTime(0.7, startTime);

  const osc = ctx.createOscillator();
  const harm2 = ctx.createOscillator();
  const harm3 = ctx.createOscillator();

  const gain = ctx.createGain();
  const gain2 = ctx.createGain();
  const gain3 = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freqHz, startTime);

  harm2.type = 'sine';
  harm2.frequency.setValueAtTime(freqHz * 2, startTime);

  harm3.type = 'sine';
  harm3.frequency.setValueAtTime(freqHz * 3, startTime);

  const attackEnd = startTime + 0.01;
  const releaseEnd = startTime + safeDur * 0.96;

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peak, attackEnd);
  gain.gain.exponentialRampToValueAtTime(0.0008, releaseEnd);

  gain2.gain.setValueAtTime(0.0001, startTime);
  gain2.gain.linearRampToValueAtTime(peak * 0.22, attackEnd);
  gain2.gain.exponentialRampToValueAtTime(0.0005, startTime + safeDur * 0.72);

  gain3.gain.setValueAtTime(0.0001, startTime);
  gain3.gain.linearRampToValueAtTime(peak * 0.06, attackEnd);
  gain3.gain.exponentialRampToValueAtTime(0.0004, startTime + safeDur * 0.45);

  osc.connect(gain);
  harm2.connect(gain2);
  harm3.connect(gain3);

  gain.connect(filter);
  gain2.connect(filter);
  gain3.connect(filter);
  filter.connect(ctx.destination);

  osc.start(startTime);
  harm2.start(startTime);
  harm3.start(startTime);

  osc.stop(releaseEnd + 0.03);
  harm2.stop(startTime + safeDur * 0.75 + 0.03);
  harm3.stop(startTime + safeDur * 0.48 + 0.03);

  registry.nodes.push(osc, harm2, harm3);
  registry.gains.push(gain, gain2, gain3);
  registry.filters.push(filter);
}

/**
 * Soft harmonic chord pad / bass pulse (root octave down + warm fifth).
 */
function playSoftChordPad(
  ctx: AudioContext,
  rootHz: number,
  startTime: number,
  durationSec: number,
  volume: number,
  registry: ActivePlayback,
): void {
  const safeDur = Math.max(0.35, durationSec);
  const padPeak = Math.min(0.14, Math.max(0.01, volume * 0.065));

  const rootFreq = rootHz / 2;
  const fifthFreq = rootHz * 0.749;

  for (const freq of [rootFreq, fifthFreq]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(padPeak, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + safeDur * 0.94);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + safeDur + 0.03);

    registry.nodes.push(osc);
    registry.gains.push(gain);
  }
}

function scheduleAccompaniment(
  ctx: AudioContext,
  phrase: SongPhrase,
  msPerBeat: number,
  volume: number,
  registry: ActivePlayback,
): void {
  const baseTime = ctx.currentTime + 0.04;
  let beatCursor = 0;
  let totalBeats = 0;
  let firstPitchedHz: number | null = null;
  let midPitchedHz: number | null = null;

  for (const s of phrase.syllables) {
    totalBeats += s.beats;
  }

  const midBeatTarget = totalBeats / 2;
  let midPadStartSec: number | null = null;

  for (const syl of phrase.syllables) {
    const sylSec = (syl.beats * msPerBeat) / 1000;
    const hz = noteNameToHz(syl.note);
    if (hz !== null) {
      if (firstPitchedHz === null) firstPitchedHz = hz;
      if (midPadStartSec === null && beatCursor >= midBeatTarget - 0.05) {
        midPitchedHz = hz;
        midPadStartSec = (beatCursor * msPerBeat) / 1000;
      }
      playWarmLeadNote(ctx, hz, baseTime + (beatCursor * msPerBeat) / 1000, sylSec, volume, registry);
    }
    beatCursor += syl.beats;
  }

  const totalSec = (totalBeats * msPerBeat) / 1000;
  if (firstPitchedHz !== null) {
    const firstPadDur = totalBeats >= 4 && midPadStartSec !== null ? midPadStartSec : totalSec;
    playSoftChordPad(ctx, firstPitchedHz, baseTime, firstPadDur, volume, registry);
  }
  if (totalBeats >= 4 && midPitchedHz !== null && midPadStartSec !== null) {
    const secondPadDur = Math.max(0.35, totalSec - midPadStartSec);
    playSoftChordPad(ctx, midPitchedHz, baseTime + midPadStartSec, secondPadDur, volume, registry);
  }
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
  for (const f of pb.filters) {
    try {
      f.disconnect();
    } catch {
      // ignore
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
  pb.filters = [];

  if (pb.audioEl) {
    try {
      pb.audioEl.onended = null;
      pb.audioEl.onerror = null;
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

export interface MergedGuideOptions extends PlayPhraseOptions {
  lang: Language;
  bilingualSingable?: boolean;
  withVoiceGuide?: boolean;
}

/**
 * Plays a single phrase's warm musical accompaniment with synchronized syllable highlights.
 * Resolves to true when the phrase finishes naturally, or false if stopped early.
 */
export function playPhraseMelody(
  phrase: SongPhrase,
  bpm: number,
  options: PlayPhraseOptions = {},
): { promise: Promise<boolean>; stop: () => void } {
  return playMergedPhraseGuide(phrase, bpm, {
    ...options,
    lang: 'yue',
    withVoiceGuide: false,
  });
}

/**
 * Merged guided playback: plays the pre-generated warm neural voice clip simultaneously
 * with rich Web Audio piano/kalimba + chord pad accompaniment, synced to karaoke highlights.
 * Automatically honors `phrase.vocalUrl` when provided, and falls back gracefully on errors.
 */
export function playMergedPhraseGuide(
  phrase: SongPhrase,
  bpm: number,
  options: MergedGuideOptions,
): { promise: Promise<boolean>; stop: () => void } {
  if (activePlayback) {
    finalizePlayback(activePlayback, false);
  }

  const token = ++melodyPlayToken;
  const tempoScale = options.tempoScale ?? 1;
  const volume = options.volume ?? 1;
  const withVoiceGuide = options.withVoiceGuide !== false;
  const safeBpm = Math.max(40, bpm * Math.max(0.4, tempoScale));
  const msPerBeat = 60000 / safeBpm;
  const muted = isAudioMuted();

  const pb: ActivePlayback = {
    token,
    timers: [],
    nodes: [],
    gains: [],
    filters: [],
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

    // Optional real human-sung vocal track per phrase
    if (phrase.vocalUrl && !muted) {
      const audio = new Audio(phrase.vocalUrl);
      audio.volume = Math.min(1, Math.max(0.1, volume));
      pb.audioEl = audio;
      audio.onended = () => finalizePlayback(pb, true);
      audio.onerror = () => finalizePlayback(pb, true);
      const safetyId = window.setTimeout(
        () => finalizePlayback(pb, true),
        Math.max(1500, totalMs + 1500),
      );
      pb.timers.push(safetyId);
      audio.play().catch(() => {
        // Fallback: finish on visual timer
      });
      return;
    }

    let melodyDone = false;
    let voiceDone = muted || !withVoiceGuide;

    const tryFinishBoth = () => {
      if (melodyDone && voiceDone) {
        finalizePlayback(pb, true);
      }
    };

    if (!muted) {
      // 1. Warm musical accompaniment (slightly softer when neural voice guide is active)
      const ctx = getMelodyCtx();
      if (ctx) {
        const accompVol = withVoiceGuide ? volume * 0.52 : volume;
        scheduleAccompaniment(ctx, phrase, msPerBeat, accompVol, pb);
      }

      // 2. Simultaneous neural voice guide MP3 (if enabled)
      if (withVoiceGuide) {
        const useEn = options.lang === 'en' && Boolean(options.bilingualSingable);
        const voiceLang = useEn ? 'en' : 'yue';
        const src = `/audio/songs/${voiceLang}/${phrase.id}.mp3`;
        const audio = new Audio(src);
        audio.playbackRate = tempoScale <= 0.9 ? 0.92 : 1.02;
        audio.volume = Math.min(1, Math.max(0.1, volume));
        pb.audioEl = audio;

        const markVoiceFinished = () => {
          if (pb.settled || melodyPlayToken !== token) return;
          voiceDone = true;
          tryFinishBoth();
        };

        audio.onended = markVoiceFinished;
        audio.onerror = () => {
          if (pb.settled || melodyPlayToken !== token) return;
          // Graceful Web Speech fallback if static MP3 is unavailable
          const fallbackText = useEn ? phrase.lyricsEn : phrase.lyricsYue;
          speakPhraseLyrics(fallbackText, voiceLang).then(markVoiceFinished);
        };
        audio.play().catch(() => {
          if (pb.settled || melodyPlayToken !== token) return;
          const fallbackText = useEn ? phrase.lyricsEn : phrase.lyricsYue;
          speakPhraseLyrics(fallbackText, voiceLang).then(markVoiceFinished);
        });
      }
    }

    const endTimer = window.setTimeout(() => {
      melodyDone = true;
      tryFinishBoth();
    }, Math.round(totalMs + 90));
    pb.timers.push(endTimer);

    // Hard safety timeout so a stalled audio element can never hang the flow
    const safetyTimer = window.setTimeout(() => {
      finalizePlayback(pb, true);
    }, Math.round(totalMs + 2200));
    pb.timers.push(safetyTimer);
  });

  return { promise, stop };
}

/**
 * Speaks phrase lyrics via browser Web Speech API as a fallback cue.
 * Always resolves (with a safety timeout) so mobile browsers never stall the game loop.
 */
export function speakPhraseLyrics(text: string, lang: Language): Promise<void> {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    isAudioMuted() ||
    !text.trim()
  ) {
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
