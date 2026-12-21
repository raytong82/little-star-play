import { Language, VOICE_CLIPS, VoiceClipId } from '../i18n/translations';
import { unlockSfx } from './sfx';

let currentAudio: HTMLAudioElement | null = null;
let currentAudioResolve: (() => void) | null = null;
let currentSfxAudio: HTMLAudioElement | null = null;
let currentSfxTimer: number | null = null;
let muted = false;
let playToken = 0;

const AUDIO_CACHE_BUST =
  typeof __APP_BUILD_COMMIT__ === 'string' && __APP_BUILD_COMMIT__
    ? `?v=${encodeURIComponent(__APP_BUILD_COMMIT__)}`
    : '?v=3';

export function setAudioMuted(isMuted: boolean) {
  muted = isMuted;
  if (muted) {
    stopVoice();
    stopAnimalAudio();
  }
}

export function stopAnimalAudio() {
  if (currentSfxTimer !== null) {
    window.clearTimeout(currentSfxTimer);
    currentSfxTimer = null;
  }
  if (currentSfxAudio) {
    currentSfxAudio.pause();
    currentSfxAudio.currentTime = 0;
    currentSfxAudio = null;
  }
}

export function playAudioFile(url: string, maxDurationMs = 3000): Promise<void> {
  unlockSfx();
  if (muted) return Promise.resolve();
  stopAnimalAudio();

  return new Promise((resolve) => {
    const audio = new Audio(url);
    currentSfxAudio = audio;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (currentSfxTimer !== null) {
        window.clearTimeout(currentSfxTimer);
        currentSfxTimer = null;
      }
      if (currentSfxAudio === audio) {
        audio.pause();
        currentSfxAudio = null;
      }
      resolve();
    };

    audio.onended = finish;
    audio.onerror = finish;

    currentSfxTimer = window.setTimeout(finish, maxDurationMs);
    audio.play().catch(finish);
  });
}

export function isAudioMuted(): boolean {
  return muted;
}

export function isVoiceAudioPlaying(): boolean {
  return currentAudio !== null;
}

export function stopVoice() {
  playToken++;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (currentAudioResolve) {
    const resolve = currentAudioResolve;
    currentAudioResolve = null;
    resolve();
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithWebSpeech(text: string, lang: Language): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || muted) {
      resolve();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'yue' ? 'zh-HK' : 'en-US';
      utter.rate = 0.92;
      utter.pitch = 1.15;

      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = lang === 'yue' ? 'zh-HK' : 'en';
      const preferred =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix.toLowerCase())) ||
        (lang === 'yue' ? voices.find((v) => v.lang.toLowerCase().includes('hk')) : undefined);
      if (preferred) {
        utter.voice = preferred;
      }

      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    } catch {
      resolve();
    }
  });
}

export async function playVoice(
  clipId: VoiceClipId,
  lang: Language,
  playbackRate = 1,
): Promise<void> {
  unlockSfx();
  if (muted) return;

  stopVoice();
  const myToken = playToken;
  const src = `/audio/${lang}/${clipId}.mp3${AUDIO_CACHE_BUST}`;
  const fallbackText = VOICE_CLIPS[clipId][lang];

  return new Promise((resolve) => {
    const audio = new Audio(src);
    audio.playbackRate = playbackRate;
    currentAudio = audio;
    let settled = false;

    const settle = () => {
      if (settled) return;
      settled = true;
      if (currentAudio === audio) {
        currentAudio = null;
      }
      if (currentAudioResolve === settle) {
        currentAudioResolve = null;
      }
      resolve();
    };

    currentAudioResolve = settle;

    const triggerFallback = () => {
      if (settled) return;
      if (currentAudio === audio) {
        currentAudio = null;
      }
      if (myToken !== playToken) {
        settle();
        return;
      }
      speakWithWebSpeech(fallbackText, lang).then(settle);
    };

    audio.onended = settle;
    audio.onerror = triggerFallback;
    audio.play().catch(triggerFallback);
  });
}

export function playRandomPraise(lang: Language): Promise<void> {
  const choices: VoiceClipId[] = ['great_1', 'great_2', 'great_3'];
  const pick = choices[Math.floor(Math.random() * choices.length)];
  return playVoice(pick, lang);
}

/**
 * Plays a sequence of voice clips one after another (e.g., wrong answer name + "try again").
 * Stops early if another voice playback interrupts it.
 */
export async function playVoiceSequence(clips: VoiceClipId[], lang: Language): Promise<void> {
  if (muted || clips.length === 0) return;
  stopVoice();
  const seqToken = playToken;

  for (const clipId of clips) {
    if (muted || playToken !== seqToken) return;
    await playVoiceInternal(clipId, lang, seqToken);
  }
}

function playVoiceInternal(clipId: VoiceClipId, lang: Language, expectedToken: number): Promise<void> {
  unlockSfx();
  if (muted || playToken !== expectedToken) return Promise.resolve();

  const src = `/audio/${lang}/${clipId}.mp3${AUDIO_CACHE_BUST}`;
  const fallbackText = VOICE_CLIPS[clipId][lang];

  return new Promise((resolve) => {
    const audio = new Audio(src);
    currentAudio = audio;
    let settled = false;

    const cleanup = () => {
      if (currentAudio === audio) {
        currentAudio = null;
      }
    };

    const triggerFallback = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (playToken !== expectedToken) {
        resolve();
        return;
      }
      speakWithWebSpeech(fallbackText, lang).then(resolve);
    };

    audio.onended = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    audio.onerror = triggerFallback;
    audio.play().catch(triggerFallback);
  });
}
