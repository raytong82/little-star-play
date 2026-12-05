import { Language, VOICE_CLIPS, VoiceClipId } from '../i18n/translations';
import { unlockSfx } from './sfx';

let currentAudio: HTMLAudioElement | null = null;
let muted = false;
let playToken = 0;

export function setAudioMuted(isMuted: boolean) {
  muted = isMuted;
  if (muted) {
    stopVoice();
  }
}

export function isAudioMuted(): boolean {
  return muted;
}

export function stopVoice() {
  playToken++;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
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

export async function playVoice(clipId: VoiceClipId, lang: Language): Promise<void> {
  unlockSfx();
  if (muted) return;

  stopVoice();
  const myToken = playToken;
  const src = `/audio/${lang}/${clipId}.mp3`;
  const fallbackText = VOICE_CLIPS[clipId][lang];

  return new Promise((resolve) => {
    const audio = new Audio(src);
    currentAudio = audio;

    const cleanup = () => {
      if (currentAudio === audio) {
        currentAudio = null;
      }
    };

    audio.onended = () => {
      cleanup();
      resolve();
    };

    audio.onerror = () => {
      cleanup();
      if (myToken !== playToken) {
        resolve();
        return;
      }
      speakWithWebSpeech(fallbackText, lang).then(resolve);
    };

    audio.play().catch(() => {
      cleanup();
      if (myToken !== playToken) {
        resolve();
        return;
      }
      speakWithWebSpeech(fallbackText, lang).then(resolve);
    });
  });
}

export function playRandomPraise(lang: Language): Promise<void> {
  const choices: VoiceClipId[] = ['great_1', 'great_2', 'great_3'];
  const pick = choices[Math.floor(Math.random() * choices.length)];
  return playVoice(pick, lang);
}
