import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookmarkPlus,
  Check,
  Download,
  FolderHeart,
  Mic,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import {
  SavedVoiceMemory,
  deleteVoiceMemory,
  encodeAudioBufferToWav,
  listVoiceMemories,
  renderPitchShiftedWav,
  saveVoiceMemory,
} from '../storage/voiceEchoDb';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { getSharedAudioContext, playPop, playSuccessChime } from '../audio/sfx';
import { isAudioMuted, stopVoice } from '../audio/audioManager';

export interface EchoAnimalDef {
  id: string;
  emoji: string;
  rate: number;
  bgClass: string;
  activeClass: string;
  accentColor: string;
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
    label: { yue: '鸚鵡仔', en: 'Parrot' },
  },
  {
    id: 'bear',
    emoji: '🐻',
    rate: 0.78,
    bgClass: 'bg-amber-50 border-amber-200',
    activeClass: 'bg-amber-500 border-amber-700 text-white shadow-lg scale-105',
    accentColor: '#d97706',
    label: { yue: '熊啤啤', en: 'Bear' },
  },
  {
    id: 'cat',
    emoji: '🐱',
    rate: 1.28,
    bgClass: 'bg-pink-50 border-pink-200',
    activeClass: 'bg-pink-400 border-pink-600 text-white shadow-lg scale-105',
    accentColor: '#ec4899',
    label: { yue: '小花貓', en: 'Kitty' },
  },
  {
    id: 'dog',
    emoji: '🐶',
    rate: 1.18,
    bgClass: 'bg-orange-50 border-orange-200',
    activeClass: 'bg-orange-400 border-orange-600 text-white shadow-lg scale-105',
    accentColor: '#f97316',
    label: { yue: '小狗狗', en: 'Puppy' },
  },
  {
    id: 'frog',
    emoji: '🐸',
    rate: 0.86,
    bgClass: 'bg-lime-50 border-lime-200',
    activeClass: 'bg-lime-500 border-lime-700 text-white shadow-lg scale-105',
    accentColor: '#65a30d',
    label: { yue: '青蛙仔', en: 'Froggy' },
  },
  {
    id: 'robot',
    emoji: '🤖',
    rate: 1.35,
    bgClass: 'bg-sky-50 border-sky-200',
    activeClass: 'bg-sky-500 border-sky-700 text-white shadow-lg scale-105',
    accentColor: '#0284c7',
    label: { yue: '機械人', en: 'Robot' },
  },
];

export const ECHO_GOAL = 6;
export const MAX_RECORD_MS = 8000;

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

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface LastRecording {
  id: string;
  audioBytes: ArrayBuffer;
  mimeType: string;
  audioBuffer: AudioBuffer;
  durationSec: number;
  animalId: string;
  animalEmoji: string;
  createdAt: number;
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
  const [micError, setMicError] = useState(false);
  const [complete, setComplete] = useState(false);
  const [milestoneText, setMilestoneText] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [lastRecording, setLastRecording] = useState<LastRecording | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [memories, setMemories] = useState<SavedVoiceMemory[]>([]);
  const [memoriesOpen, setMemoriesOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const stopTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);
  const savedNoticeTimerRef = useRef<number | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const discardedRef = useRef(false);
  const mountedRef = useRef(true);
  const recordStartMsRef = useRef(0);
  const endlessRef = useRef(endless);
  endlessRef.current = endless;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const echoCountRef = useRef(0);
  const earnedCompleteRef = useRef(false);

  const selectedAnimal = ECHO_ANIMALS.find((a) => a.id === selectedId) ?? ECHO_ANIMALS[0];

  const refreshMemories = useCallback(async () => {
    const items = await listVoiceMemories();
    if (mountedRef.current) setMemories(items);
  }, []);

  const clearTimers = useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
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
        sourceNodeRef.current.onended = null;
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
    void refreshMemories();
    return () => {
      mountedRef.current = false;
      abortActiveMedia();
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      if (savedNoticeTimerRef.current !== null) {
        window.clearTimeout(savedNoticeTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (paused || memoriesOpen) {
      abortActiveMedia();
    }
  }, [paused, memoriesOpen, abortActiveMedia]);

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

  const playAudioBuffer = useCallback(
    (audioBuffer: AudioBuffer, rate: number, countAsEcho: boolean) => {
      const ctx = getSharedAudioContext();
      if (!ctx || isAudioMuted()) return;
      stopVoice();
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
        if (countAsEcho) registerEchoComplete();
      };
      source.start(0);
    },
    [registerEchoComplete, stopPlayback],
  );

  const decodeAndPlayNewRecording = useCallback(
    async (blob: Blob, animal: EchoAnimalDef, durationSec: number) => {
      const ctx = getSharedAudioContext();
      if (!ctx || blob.size === 0) {
        if (mountedRef.current) {
          setMicError(true);
          setPhase('idle');
        }
        return;
      }
      try {
        const audioBytes = await blob.arrayBuffer();
        const decodeCopy = audioBytes.slice(0);
        const audioBuffer = await ctx.decodeAudioData(decodeCopy);
        if (!mountedRef.current || discardedRef.current) return;

        const rec: LastRecording = {
          id: `echo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          audioBytes,
          mimeType: blob.type || 'audio/mp4',
          audioBuffer,
          durationSec: Math.max(0.2, durationSec || audioBuffer.duration || 0.5),
          animalId: animal.id,
          animalEmoji: animal.emoji,
          createdAt: Date.now(),
        };
        setLastRecording(rec);
        setMicError(false);

        if (isAudioMuted()) {
          setPhase('idle');
          registerEchoComplete();
          return;
        }
        playAudioBuffer(audioBuffer, animal.rate, true);
      } catch {
        if (mountedRef.current) {
          setMicError(true);
          setPhase('idle');
        }
      }
    },
    [playAudioBuffer, registerEchoComplete],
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

  const handleBuddyTap = useCallback(async () => {
    if (paused || complete || memoriesOpen) return;
    if (phase === 'recording') {
      stopRecordingNow();
      return;
    }
    if (phase === 'playing') {
      abortActiveMedia();
      return;
    }

    stopVoice();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError(true);
      return;
    }

    try {
      discardedRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (!mountedRef.current || paused || memoriesOpen) {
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
        const durationSec = Math.min(MAX_RECORD_MS / 1000, Math.max(0.2, (Date.now() - recordStartMsRef.current) / 1000));
        setRecordSeconds(0);
        if (wasDiscarded) {
          setPhase('idle');
          return;
        }
        const type = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(chunksRef.current, { type });
        chunksRef.current = [];
        const animal = ECHO_ANIMALS.find((a) => a.id === selectedIdRef.current) ?? ECHO_ANIMALS[0];
        void decodeAndPlayNewRecording(blob, animal, durationSec);
      };

      setMicError(false);
      setPhase('recording');
      setRecordSeconds(0);
      recordStartMsRef.current = Date.now();
      recorder.start();

      tickTimerRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        const sec = Math.min(MAX_RECORD_MS / 1000, (Date.now() - recordStartMsRef.current) / 1000);
        setRecordSeconds(sec);
      }, 100);

      stopTimerRef.current = window.setTimeout(() => {
        stopRecordingNow();
      }, MAX_RECORD_MS);
    } catch {
      setMicError(true);
      stopMicStream();
      setPhase('idle');
    }
  }, [
    abortActiveMedia,
    clearTimers,
    complete,
    decodeAndPlayNewRecording,
    memoriesOpen,
    paused,
    phase,
    stopMicStream,
    stopRecordingNow,
  ]);

  const handleSaveCurrentMemory = async () => {
    if (!lastRecording) return;
    playPop(3);
    const memory: SavedVoiceMemory = {
      id: lastRecording.id,
      animalId: selectedAnimal.id,
      animalEmoji: selectedAnimal.emoji,
      rate: selectedAnimal.rate,
      durationSec: lastRecording.durationSec,
      mimeType: lastRecording.mimeType,
      audioBytes: lastRecording.audioBytes.slice(0),
      createdAt: lastRecording.createdAt,
    };
    try {
      await saveVoiceMemory(memory);
      await refreshMemories();
      playSuccessChime();
      setSavedNoticeId(lastRecording.id);
      if (savedNoticeTimerRef.current !== null) window.clearTimeout(savedNoticeTimerRef.current);
      savedNoticeTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setSavedNoticeId(null);
      }, 2200);
    } catch {
      // ignore IndexedDB errors
    }
  };

  const handleDownloadLastOriginal = () => {
    if (!lastRecording) return;
    playPop(2);
    const wav = encodeAudioBufferToWav(lastRecording.audioBuffer);
    triggerBlobDownload(wav, `little-star-voice-original-${lastRecording.createdAt}.wav`);
  };

  const handleDownloadLastFunny = async () => {
    if (!lastRecording) return;
    playPop(2);
    const wav = await renderPitchShiftedWav(lastRecording.audioBuffer, selectedAnimal.rate);
    triggerBlobDownload(
      wav,
      `little-star-voice-${selectedAnimal.id}-${lastRecording.createdAt}.wav`,
    );
  };

  const decodeSavedMemory = async (mem: SavedVoiceMemory): Promise<AudioBuffer | null> => {
    const ctx = getSharedAudioContext();
    if (!ctx) return null;
    try {
      return await ctx.decodeAudioData(mem.audioBytes.slice(0));
    } catch {
      return null;
    }
  };

  const handleReplayMemory = async (mem: SavedVoiceMemory, funny: boolean) => {
    const buf = await decodeSavedMemory(mem);
    if (!buf) return;
    playAudioBuffer(buf, funny ? mem.rate : 1.0, false);
  };

  const handleDownloadMemory = async (mem: SavedVoiceMemory, funny: boolean) => {
    const buf = await decodeSavedMemory(mem);
    if (!buf) return;
    const wav = funny ? await renderPitchShiftedWav(buf, mem.rate) : encodeAudioBufferToWav(buf);
    const tag = funny ? mem.animalId : 'original';
    triggerBlobDownload(wav, `little-star-voice-${tag}-${mem.createdAt}.wav`);
  };

  const handleDeleteMemory = async (id: string) => {
    playPop(0);
    await deleteVoiceMemory(id);
    setConfirmDeleteId(null);
    await refreshMemories();
  };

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
  const isCurrentSaved = lastRecording !== null && (savedNoticeId === lastRecording.id || memories.some((m) => m.id === lastRecording.id));

  return (
    <div className="relative h-full w-full flex flex-col items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-3 overflow-y-auto bg-gradient-to-b from-emerald-50 via-sky-50 to-amber-50">
      {/* Top status bar */}
      <div className="w-full max-w-3xl flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border-2 border-emerald-200 px-3 py-1 shadow-sm">
          <span className="text-lg">🦜</span>
          <span className="font-black text-sm sm:text-base text-emerald-900">
            {endless ? `× ${echoCount}` : `${Math.min(echoCount, ECHO_GOAL)} / ${ECHO_GOAL}`}
          </span>
          {!endless && (
            <div className="w-14 sm:w-20 h-2.5 rounded-full bg-emerald-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${progressRatio * 100}%` }}
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="voiceecho-memories-btn"
            onClick={() => {
              playPop(2);
              setConfirmDeleteId(null);
              void refreshMemories();
              setMemoriesOpen(true);
            }}
            className="kid-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs sm:text-sm font-black border-2 bg-amber-200 hover:bg-amber-100 border-amber-400 text-amber-950 cursor-pointer shadow-sm"
          >
            <FolderHeart className="w-4 h-4" />
            <span>
              {tUi('voiceEchoMemoriesBtn', lang)} ({memories.length})
            </span>
          </button>

          <button
            type="button"
            data-testid="voiceecho-endless-toggle"
            aria-pressed={endless}
            onClick={() => {
              playPop(2);
              setEndless((prev) => !prev);
            }}
            className={`kid-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer ${
              endless
                ? 'bg-emerald-500 border-emerald-600 text-white'
                : 'bg-white border-emerald-300 text-emerald-800'
            }`}
          >
            <span>{endless ? '♾️' : '🎯'}</span>
            <span>{tUi(endless ? 'careerPlayEndless' : 'careerPlayMission', lang)}</span>
          </button>
        </div>
      </div>

      {/* Main tappable buddy showcase */}
      <div className="relative flex-1 min-h-0 w-full max-w-2xl flex flex-col items-center justify-center gap-2.5 sm:gap-3">
        {milestoneText && (
          <div className="absolute top-0 z-10 rounded-full bg-amber-300 border-4 border-white px-4 py-1 text-sm sm:text-base font-black text-amber-950 shadow-lg animate-bounce">
            ⭐ {milestoneText}
          </div>
        )}

        <button
          type="button"
          data-testid="voiceecho-buddy-btn"
          aria-pressed={phase === 'recording'}
          aria-label={
            phase === 'recording'
              ? tUi('voiceEchoStop', lang)
              : `${selectedAnimal.label[lang]} — ${tUi('voiceEchoRecord', lang)}`
          }
          onClick={() => void handleBuddyTap()}
          className={`kid-btn relative flex flex-col items-center justify-center w-44 h-44 sm:w-56 sm:h-56 rounded-full border-8 bg-white shadow-xl cursor-pointer transition-transform duration-200 ${
            phase === 'recording'
              ? 'border-rose-400 scale-105 animate-pulse ring-4 ring-rose-300'
              : phase === 'playing'
                ? 'border-emerald-400 scale-110 animate-bounce ring-4 ring-emerald-200'
                : 'border-sky-300 hover:scale-105 active:scale-95'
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
          <span className="text-7xl sm:text-8xl select-none leading-none" aria-hidden="true">
            {selectedAnimal.emoji}
          </span>
          <span className="text-xs sm:text-sm font-black text-slate-700 mt-1">
            {selectedAnimal.label[lang]} · {selectedAnimal.rate.toFixed(2)}×
          </span>

          {/* Corner mic/stop pill directly on the buddy */}
          <span
            className={`absolute -bottom-2 inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-black border-2 border-white shadow-md ${
              phase === 'recording'
                ? 'bg-rose-500 text-white'
                : phase === 'playing'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-sky-500 text-white'
            }`}
          >
            {phase === 'recording' ? (
              <>
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>{tUi('voiceEchoStop', lang)}</span>
              </>
            ) : phase === 'playing' ? (
              <>
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>{tUi('voiceEchoPlaying', lang)}</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5" />
                <span>{tUi('voiceEchoRecord', lang)}</span>
              </>
            )}
          </span>
        </button>

        <p
          data-testid="voiceecho-status-text"
          className={`text-center font-black text-sm sm:text-base max-w-md px-2 ${
            micError ? 'text-rose-700' : 'text-sky-900'
          }`}
        >
          {phase === 'recording'
            ? `🎙️ ${recordSeconds.toFixed(1)}s / ${(MAX_RECORD_MS / 1000).toFixed(1)}s`
            : phase === 'playing'
              ? `🔊 ${tUi('voiceEchoPlaying', lang)}`
              : micError
                ? tUi('voiceEchoMicError', lang)
                : tUi('voiceEchoHint', lang)}
        </p>

        {/* Replay / Save / Download action bar for the latest recording */}
        {lastRecording && (
          <div
            data-testid="voiceecho-actions"
            className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 bg-white/90 rounded-2xl border-2 border-sky-200 px-2.5 py-2 shadow-sm max-w-xl"
          >
            <button
              type="button"
              data-testid="voiceecho-replay-funny-btn"
              onClick={() => playAudioBuffer(lastRecording.audioBuffer, selectedAnimal.rate, false)}
              className="kid-btn inline-flex items-center gap-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 border-2 border-emerald-600 text-emerald-950 font-black text-xs sm:text-sm px-2.5 py-1.5 cursor-pointer"
            >
              <span>{selectedAnimal.emoji}</span>
              <span>{tUi('voiceEchoReplayFunny', lang)}</span>
            </button>

            <button
              type="button"
              data-testid="voiceecho-replay-original-btn"
              onClick={() => playAudioBuffer(lastRecording.audioBuffer, 1.0, false)}
              className="kid-btn inline-flex items-center gap-1 rounded-xl bg-sky-200 hover:bg-sky-100 border-2 border-sky-400 text-sky-950 font-black text-xs sm:text-sm px-2.5 py-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{tUi('voiceEchoReplayOriginal', lang)}</span>
            </button>

            <button
              type="button"
              data-testid="voiceecho-save-btn"
              onClick={() => void handleSaveCurrentMemory()}
              className={`kid-btn inline-flex items-center gap-1 rounded-xl border-2 font-black text-xs sm:text-sm px-2.5 py-1.5 cursor-pointer ${
                isCurrentSaved
                  ? 'bg-pink-500 border-pink-700 text-white'
                  : 'bg-pink-100 hover:bg-pink-200 border-pink-400 text-pink-950'
              }`}
            >
              {isCurrentSaved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              <span>{isCurrentSaved ? tUi('voiceEchoSaved', lang) : tUi('voiceEchoSaveMemory', lang)}</span>
            </button>

            <button
              type="button"
              data-testid="voiceecho-download-orig-btn"
              onClick={handleDownloadLastOriginal}
              className="kid-btn inline-flex items-center gap-1 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-300 text-slate-800 font-black text-xs px-2.5 py-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tUi('voiceEchoDownloadOrig', lang)}</span>
            </button>

            <button
              type="button"
              data-testid="voiceecho-download-funny-btn"
              onClick={() => void handleDownloadLastFunny()}
              className="kid-btn inline-flex items-center gap-1 rounded-xl bg-amber-200 hover:bg-amber-100 border-2 border-amber-400 text-amber-950 font-black text-xs px-2.5 py-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tUi('voiceEchoDownloadFunny', lang)}</span>
            </button>
          </div>
        )}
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

      {/* Saved Voice Memories Modal */}
      {memoriesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            data-testid="voiceecho-memories-modal"
            className="animate-pop-in relative w-full max-w-xl max-h-[85dvh] flex flex-col rounded-[2rem] bg-white border-4 border-amber-300 shadow-2xl p-5"
          >
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h2 className="text-xl sm:text-2xl font-black text-amber-800">
                🎵 {tUi('voiceEchoMemoriesTitle', lang)}
              </h2>
              <button
                type="button"
                aria-label={tUi('close', lang)}
                onClick={() => {
                  playPop(0);
                  setMemoriesOpen(false);
                }}
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto touch-pan-y space-y-2.5 pr-1">
              {memories.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <span className="text-5xl mb-2">🎙️</span>
                  <p className="font-bold text-slate-500">{tUi('voiceEchoNoMemories', lang)}</p>
                </div>
              ) : (
                memories.map((mem) => (
                  <div
                    key={mem.id}
                    data-testid={`voiceecho-memory-${mem.id}`}
                    className="flex flex-col gap-2 rounded-2xl border-2 border-amber-200 bg-amber-50/70 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-3xl leading-none">{mem.animalEmoji}</span>
                        <div className="min-w-0">
                          <div className="font-black text-sm text-amber-950">
                            {new Date(mem.createdAt).toLocaleString()}
                          </div>
                          <div className="text-xs font-bold text-amber-800/80">
                            {mem.durationSec.toFixed(1)}s · {mem.rate.toFixed(2)}×
                          </div>
                        </div>
                      </div>

                      {confirmDeleteId === mem.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteMemory(mem.id)}
                          className="kid-btn rounded-xl bg-rose-500 text-white font-black text-xs px-2.5 py-1.5 cursor-pointer shrink-0"
                        >
                          {tUi('voiceEchoDeleteConfirm', lang)}
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label="Delete memory"
                          onClick={() => {
                            playPop(0);
                            setConfirmDeleteId(mem.id);
                          }}
                          className="kid-btn rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-600 p-2 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleReplayMemory(mem, true)}
                        className="kid-btn inline-flex items-center gap-1 rounded-xl bg-emerald-400 text-emerald-950 font-black text-xs px-2.5 py-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{tUi('voiceEchoReplayFunny', lang)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReplayMemory(mem, false)}
                        className="kid-btn inline-flex items-center gap-1 rounded-xl bg-sky-200 text-sky-950 font-black text-xs px-2.5 py-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{tUi('voiceEchoReplayOriginal', lang)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadMemory(mem, false)}
                        className="kid-btn inline-flex items-center gap-1 rounded-xl bg-white border border-slate-300 text-slate-800 font-black text-xs px-2.5 py-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{tUi('voiceEchoDownloadOrig', lang)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadMemory(mem, true)}
                        className="kid-btn inline-flex items-center gap-1 rounded-xl bg-amber-200 border border-amber-400 text-amber-950 font-black text-xs px-2.5 py-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{tUi('voiceEchoDownloadFunny', lang)}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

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
