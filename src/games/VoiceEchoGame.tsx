import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Mic, Square, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { getSharedAudioContext, playPop, playSuccessChime } from '../audio/sfx';
import { isAudioMuted } from '../audio/audioManager';

export interface EchoAnimalDef {
  id: string;
  emoji: string;
  rate: number;
  bgClass: string;
  activeClass: string;
  accentColor: string;
  promptClip: VoiceClipId;
  label: { yue: string; en: string };
}

export const ECHO_ANIMALS: EchoAnimalDef[] = [
  {
    id: 'parrot',
    emoji: '🦜',
    rate: 1.42,
    bgClass: 'bg-emerald-50 border-emerald-200',
    activeClass: 'bg-emerald-400 border-emerald-600 text-white shadow-lg scale-105',
    accentColor: '#10b981',
    promptClip: 'voiceecho_hello',
    label: { yue: '鸚鵡仔', en: 'Parrot' },
  },
  {
    id: 'bear',
    emoji: '🐻',
    rate: 0.78,
    bgClass: 'bg-amber-50 border-amber-200',
    activeClass: 'bg-amber-500 border-amber-700 text-white shadow-lg scale-105',
    accentColor: '#d97706',
    promptClip: 'voiceecho_laugh',
    label: { yue: '熊啤啤', en: 'Bear' },
  },
  {
    id: 'cat',
    emoji: '🐱',
    rate: 1.28,
    bgClass: 'bg-pink-50 border-pink-200',
    activeClass: 'bg-pink-400 border-pink-600 text-white shadow-lg scale-105',
    accentColor: '#ec4899',
    promptClip: 'voiceecho_meow',
    label: { yue: '小花貓', en: 'Kitty' },
  },
  {
    id: 'dog',
    emoji: '🐶',
    rate: 1.18,
    bgClass: 'bg-orange-50 border-orange-200',
    activeClass: 'bg-orange-400 border-orange-600 text-white shadow-lg scale-105',
    accentColor: '#f97316',
    promptClip: 'voiceecho_woof',
    label: { yue: '小狗狗', en: 'Puppy' },
  },
  {
    id: 'frog',
    emoji: '🐸',
    rate: 0.86,
    bgClass: 'bg-lime-50 border-lime-200',
    activeClass: 'bg-lime-500 border-lime-700 text-white shadow-lg scale-105',
    accentColor: '#65a30d',
    promptClip: 'voiceecho_ribbit',
    label: { yue: '青蛙仔', en: 'Froggy' },
  },
  {
    id: 'robot',
    emoji: '🤖',
    rate: 1.35,
    bgClass: 'bg-sky-50 border-sky-200',
    activeClass: 'bg-sky-500 border-sky-700 text-white shadow-lg scale-105',
    accentColor: '#0284c7',
    promptClip: 'voiceecho_happy',
    label: { yue: '機械人', en: 'Robot' },
  },
];

export const ECHO_GOAL = 6;
const MAX_RECORD_MS = 2800;

export function clampEchoRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.max(0.65, Math.min(1.8, rate));
}

function pickRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  if (MediaRecorder.isTypeSupported('audio/mp4')) return 'audio/mp4';
  if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) return 'audio/webm;codecs=opus';
  if (MediaRecorder.isTypeSupported('audio/webm')) return 'audio/webm';
  return undefined;
}

interface Props {
  mascot: MascotId;
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type EchoPhase = 'idle' | 'recording' | 'playing';

export const VoiceEchoGame: React.FC<Props> = ({
  mascot,
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [selectedId, setSelectedId] = useState<string>(ECHO_ANIMALS[0].id);
  const [phase, setPhase] = useState<EchoPhase>('idle');
  const [echoCount, setEchoCount] = useState(0);
  const [endless, setEndless] = useState(false);
  const [micFallback, setMicFallback] = useState(false);
  const [complete, setComplete] = useState(false);
  const [milestoneText, setMilestoneText] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const stopTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const demoTimerRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);
  const discardedRef = useRef(false);
  const mountedRef = useRef(true);
  const endlessRef = useRef(endless);
  endlessRef.current = endless;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const echoCountRef = useRef(0);
  const earnedCompleteRef = useRef(false);

  const selectedAnimal = ECHO_ANIMALS.find((a) => a.id === selectedId) ?? ECHO_ANIMALS[0];

  const clearTimers = useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (demoTimerRef.current !== null) {
      window.clearTimeout(demoTimerRef.current);
      demoTimerRef.current = null;
    }
  }, []);

  const stopMicStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch {
        // already stopped
      }
      sourceNodeRef.current.disconnect();
      sourceNodeRef.current = null;
    }
  }, []);

  const abortActiveMedia = useCallback(() => {
    discardedRef.current = true;
    clearTimers();
    stopPlayback();
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
    stopMicStream();
    if (mountedRef.current) {
      setPhase('idle');
      setRecordSeconds(0);
    }
  }, [clearTimers, stopMicStream, stopPlayback]);

  useEffect(() => {
    mountedRef.current = true;
    speak('voiceecho_intro', true);
    return () => {
      mountedRef.current = false;
      abortActiveMedia();
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (paused) {
      abortActiveMedia();
    }
  }, [paused, abortActiveMedia]);

  const registerEchoComplete = useCallback(() => {
    if (!mountedRef.current) return;
    playSuccessChime();
    const next = echoCountRef.current + 1;
    echoCountRef.current = next;
    setEchoCount(next);

    if (endlessRef.current) {
      if (next % ECHO_GOAL === 0) {
        onEarnStar();
        confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
        setMilestoneText(tUi('voiceEchoMilestone', lang));
        if (milestoneTimerRef.current !== null) window.clearTimeout(milestoneTimerRef.current);
        milestoneTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setMilestoneText(null);
        }, 1800);
      }
    } else if (next >= ECHO_GOAL && !earnedCompleteRef.current) {
      earnedCompleteRef.current = true;
      setComplete(true);
      onEarnStar();
    }
  }, [lang, onEarnStar]);

  const playDemoClip = useCallback(
    (animal: EchoAnimalDef) => {
      abortActiveMedia();
      playPop(2);
      setPhase('playing');
      speak(animal.promptClip, true);
      demoTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setPhase('idle');
        registerEchoComplete();
      }, 1100);
    },
    [abortActiveMedia, registerEchoComplete, speak],
  );

  const playRecordedBlob = useCallback(
    async (blob: Blob, rate: number) => {
      const ctx = getSharedAudioContext();
      if (!ctx || blob.size === 0 || isAudioMuted()) {
        const animal = ECHO_ANIMALS.find((a) => a.id === selectedIdRef.current) ?? ECHO_ANIMALS[0];
        playDemoClip(animal);
        return;
      }
      try {
        const arr = await blob.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arr);
        if (!mountedRef.current || discardedRef.current) return;

        stopPlayback();
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = clampEchoRate(rate);
        source.connect(ctx.destination);
        sourceNodeRef.current = source;
        setPhase('playing');

        source.onended = () => {
          sourceNodeRef.current = null;
          if (!mountedRef.current) return;
          setPhase('idle');
          registerEchoComplete();
        };
        source.start(0);
      } catch {
        const animal = ECHO_ANIMALS.find((a) => a.id === selectedIdRef.current) ?? ECHO_ANIMALS[0];
        playDemoClip(animal);
      }
    },
    [playDemoClip, registerEchoComplete, stopPlayback],
  );

  const stopRecordingNow = useCallback(() => {
    clearTimers();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        stopMicStream();
        if (mountedRef.current) setPhase('idle');
      }
    } else {
      stopMicStream();
      if (mountedRef.current) setPhase('idle');
    }
  }, [clearTimers, stopMicStream]);

  const startRecording = useCallback(async () => {
    if (paused || complete) return;
    if (phase === 'recording') {
      stopRecordingNow();
      return;
    }
    if (phase === 'playing') {
      abortActiveMedia();
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicFallback(true);
      playDemoClip(selectedAnimal);
      return;
    }

    try {
      discardedRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!mountedRef.current || paused) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const wasDiscarded = discardedRef.current;
        recorderRef.current = null;
        stopMicStream();
        clearTimers();
        if (!mountedRef.current) return;
        setRecordSeconds(0);
        if (wasDiscarded) {
          setPhase('idle');
          return;
        }
        const type = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        const animal = ECHO_ANIMALS.find((a) => a.id === selectedIdRef.current) ?? ECHO_ANIMALS[0];
        void playRecordedBlob(blob, animal.rate);
      };

      playPop(1);
      setMicFallback(false);
      setPhase('recording');
      setRecordSeconds(0);
      recorder.start();

      const startedAt = Date.now();
      tickTimerRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        const sec = Math.min(MAX_RECORD_MS / 1000, (Date.now() - startedAt) / 1000);
        setRecordSeconds(sec);
      }, 100);

      stopTimerRef.current = window.setTimeout(() => {
        stopRecordingNow();
      }, MAX_RECORD_MS);
    } catch {
      setMicFallback(true);
      stopMicStream();
      setPhase('idle');
    }
  }, [
    abortActiveMedia,
    clearTimers,
    complete,
    paused,
    phase,
    playDemoClip,
    playRecordedBlob,
    selectedAnimal,
    stopMicStream,
    stopRecordingNow,
  ]);

  const handleRestart = () => {
    abortActiveMedia();
    echoCountRef.current = 0;
    earnedCompleteRef.current = false;
    setEchoCount(0);
    setComplete(false);
    setMilestoneText(null);
    playPop(2);
    speak('voiceecho_intro', true);
  };

  const progressRatio = endless ? (echoCount % ECHO_GOAL) / ECHO_GOAL : Math.min(1, echoCount / ECHO_GOAL);

  return (
    <div className="relative h-full w-full flex flex-col items-center justify-between gap-2 sm:gap-3 px-3 py-2 sm:px-6 sm:py-4 overflow-y-auto bg-gradient-to-b from-emerald-50 via-sky-50 to-amber-50">
      {/* Top status bar */}
      <div className="w-full max-w-3xl flex items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border-2 border-emerald-200 px-3 py-1 shadow-sm">
          <span className="text-lg">🦜</span>
          <span className="font-black text-sm sm:text-base text-emerald-900">
            {endless ? `× ${echoCount}` : `${Math.min(echoCount, ECHO_GOAL)} / ${ECHO_GOAL}`}
          </span>
          {!endless && (
            <div className="w-16 sm:w-24 h-2.5 rounded-full bg-emerald-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${progressRatio * 100}%` }}
              />
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="voiceecho-endless-toggle"
          aria-pressed={endless}
          onClick={() => {
            playPop(2);
            setEndless((prev) => !prev);
          }}
          className={`kid-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer ${
            endless
              ? 'bg-emerald-500 border-emerald-600 text-white'
              : 'bg-white border-emerald-300 text-emerald-800'
          }`}
        >
          <span>{endless ? '♾️' : '🎯'}</span>
          <span>{tUi(endless ? 'careerPlayEndless' : 'careerPlayMission', lang)}</span>
        </button>
      </div>

      {/* Main buddy showcase */}
      <div className="relative flex-1 min-h-0 w-full max-w-2xl flex flex-col items-center justify-center gap-3">
        {milestoneText && (
          <div className="absolute top-1 z-10 rounded-full bg-amber-300 border-4 border-white px-4 py-1 text-sm sm:text-base font-black text-amber-950 shadow-lg animate-bounce">
            ⭐ {milestoneText}
          </div>
        )}

        <div
          className={`relative flex flex-col items-center justify-center w-40 h-40 sm:w-52 sm:h-52 rounded-full border-8 bg-white shadow-xl transition-transform duration-300 ${
            phase === 'recording'
              ? 'border-rose-400 scale-105 animate-pulse'
              : phase === 'playing'
                ? 'border-emerald-400 scale-110 animate-bounce'
                : 'border-sky-200'
          }`}
        >
          {/* Sound wave rings */}
          {phase !== 'idle' && (
            <div
              className={`absolute -inset-4 rounded-full border-4 pointer-events-none animate-ping ${
                phase === 'recording' ? 'border-rose-300/70' : 'border-emerald-300/70'
              }`}
            />
          )}
          <span className="text-7xl sm:text-8xl select-none" aria-hidden="true">
            {selectedAnimal.emoji}
          </span>
          <span className="text-xs sm:text-sm font-black text-slate-700 mt-1">
            {selectedAnimal.label[lang]} · {selectedAnimal.rate.toFixed(2)}×
          </span>
        </div>

        <p className="text-center font-black text-sm sm:text-base text-sky-900 max-w-md px-2">
          {phase === 'recording'
            ? `🎙️ ${recordSeconds.toFixed(1)}s / ${(MAX_RECORD_MS / 1000).toFixed(1)}s`
            : phase === 'playing'
              ? `🔊 ${tUi('voiceEchoPlaying', lang)}`
              : micFallback
                ? tUi('voiceEchoMicFallback', lang)
                : tUi('voiceEchoHint', lang)}
        </p>

        {/* Big Record + Demo Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-testid="voiceecho-record-btn"
            onClick={() => void startRecording()}
            className={`kid-btn inline-flex items-center gap-2 rounded-3xl px-6 py-3.5 sm:px-8 sm:py-4 font-black text-base sm:text-xl border-4 shadow-lg cursor-pointer ${
              phase === 'recording'
                ? 'bg-rose-500 border-rose-700 text-white animate-pulse'
                : 'bg-sky-500 hover:bg-sky-400 border-sky-700 text-white'
            }`}
          >
            {phase === 'recording' ? (
              <>
                <Square className="w-6 h-6 fill-white" />
                <span>{tUi('voiceEchoStop', lang)}</span>
              </>
            ) : (
              <>
                <Mic className="w-6 h-6" />
                <span>{tUi('voiceEchoRecord', lang)}</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="voiceecho-demo-btn"
            onClick={() => playDemoClip(selectedAnimal)}
            className="kid-btn inline-flex items-center gap-2 rounded-3xl px-5 py-3.5 sm:px-6 sm:py-4 bg-amber-300 hover:bg-amber-200 border-4 border-amber-500 text-amber-950 font-black text-base sm:text-lg shadow-md cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
            <span>{tUi('voiceEchoDemo', lang)}</span>
          </button>
        </div>
      </div>

      {/* 6 Animal Selector Row */}
      <div
        role="group"
        aria-label={tUi('voiceecho', lang)}
        className="w-full max-w-3xl grid grid-cols-3 sm:grid-cols-6 gap-2 shrink-0"
      >
        {ECHO_ANIMALS.map((animal) => {
          const active = animal.id === selectedId;
          return (
            <button
              key={animal.id}
              type="button"
              data-testid={`voiceecho-animal-${animal.id}`}
              aria-pressed={active}
              onClick={() => {
                playPop(2);
                setSelectedId(animal.id);
              }}
              className={`kid-btn flex flex-col items-center justify-center rounded-2xl border-2 py-2 px-1 cursor-pointer transition-all ${
                active ? animal.activeClass : `${animal.bgClass} text-slate-800 hover:bg-white`
              }`}
            >
              <span className="text-3xl sm:text-4xl leading-none">{animal.emoji}</span>
              <span className="text-[11px] sm:text-xs font-black mt-1 leading-tight whitespace-nowrap">
                {animal.label[lang]}
              </span>
            </button>
          );
        })}
      </div>

      {complete && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('voiceEchoDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
