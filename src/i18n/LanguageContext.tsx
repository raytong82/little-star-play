import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Language, VoiceClipId } from './translations';
import { playVoice, setAudioMuted, stopVoice } from '../audio/audioManager';
import { loadProgress, updateProgress } from '../storage/progressStore';

interface LanguageContextValue {
  lang: Language;
  muted: boolean;
  setLanguage: (next: Language) => void;
  toggleLanguage: () => void;
  toggleMute: () => void;
  speak: (clipId: VoiceClipId, rememberAsPrompt?: boolean) => void;
  setCurrentPrompt: (clipId: VoiceClipId | null) => void;
  replayPrompt: () => void;
  currentPrompt: VoiceClipId | null;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = loadProgress();
  const [lang, setLangState] = useState<Language>(initial.language);
  const [muted, setMutedState] = useState<boolean>(initial.muted);
  const [currentPrompt, setCurrentPromptState] = useState<VoiceClipId | null>(null);
  const promptRef = useRef<VoiceClipId | null>(null);
  const langRef = useRef<Language>(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    setAudioMuted(muted);
  }, [muted]);

  const setCurrentPrompt = useCallback((clipId: VoiceClipId | null) => {
    promptRef.current = clipId;
    setCurrentPromptState(clipId);
  }, []);

  const speak = useCallback((clipId: VoiceClipId, rememberAsPrompt = false) => {
    if (rememberAsPrompt) {
      promptRef.current = clipId;
      setCurrentPromptState(clipId);
    }
    playVoice(clipId, langRef.current);
  }, []);

  const setLanguage = useCallback((next: Language) => {
    if (next === langRef.current) return;
    langRef.current = next;
    setLangState(next);
    updateProgress({ language: next });
    stopVoice();
    // Immediately replay the active game prompt in the newly selected language!
    if (promptRef.current) {
      playVoice(promptRef.current, next);
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(langRef.current === 'yue' ? 'en' : 'yue');
  }, [setLanguage]);

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev;
      setAudioMuted(next);
      updateProgress({ muted: next });
      return next;
    });
  }, []);

  const replayPrompt = useCallback(() => {
    if (promptRef.current) {
      playVoice(promptRef.current, langRef.current);
    }
  }, []);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        muted,
        setLanguage,
        toggleLanguage,
        toggleMute,
        speak,
        setCurrentPrompt,
        replayPrompt,
        currentPrompt,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
