import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Check,
  Lock,
  Mic,
  MicOff,
  Music,
  SkipForward,
  Star,
  Users,
  Volume2,
} from 'lucide-react';
import { KIDS_SONGS, KidsSong, SongPhrase, getPhraseDurationMs } from '../data/songs';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import {
  MascotId,
  ProgressState,
  loadProgress,
  updateProgress,
} from '../storage/progressStore';
import { MascotSvg, MascotMood } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { SingVoiceRecorderModal } from '../components/SingVoiceRecorderModal';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoice, stopVoice } from '../audio/audioManager';
import {
  playMergedPhraseGuide,
  stopAllMelody,
  unlockMelodyAudio,
} from '../audio/melodyPlayer';
import {
  SingDifficulty,
  SingingScoreResult,
  detectPitchHz,
  evaluateSingingAttempt,
  isSpeechRecognitionSupported,
  startCantoneseSpeechCapture,
} from '../audio/singingVerifier';
import { listAllCustomSongKeys, preloadCustomSongVoices } from '../storage/songVoiceDb';

interface SingAlongGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type StagePhase = 'demo' | 'listening' | 'sing_together' | 'success' | 'retry' | 'complete';

const DIFFICULTIES: { id: SingDifficulty; emoji: string; labelKey: UiTextKey }[] = [
  { id: 'easy', emoji: '🌱', labelKey: 'singDiffEasy' },
  { id: 'normal', emoji: '⭐', labelKey: 'singDiffNormal' },
  { id: 'practice', emoji: '🎯', labelKey: 'singDiffPractice' },
];

const WAVE_BAR_HEIGHTS = [0.45, 0.72, 1.0, 0.85, 0.95, 0.65, 0.45];

export function shouldTriggerVoiceBargeIn(
  rms: number,
  baselineRms: number,
  sustainedMs: number,
  elapsedMs: number,
): boolean {
  if (elapsedMs < 250 || sustainedMs < 260) return false;
  const threshold = Math.max(0.042, baselineRms * 2.2);
  return rms > threshold;
}

export const SingAlongGame: React.FC<SingAlongGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak, setCurrentPrompt } = useLanguage();

  const initialPrefsRef = useRef<ProgressState | null>(null);
  if (!initialPrefsRef.current) {
    initialPrefsRef.current = loadProgress();
  }
  const initialPrefs = initialPrefsRef.current;

  const [selectedSong, setSelectedSong] = useState<KidsSong | null>(null);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [phase, setPhase] = useState<StagePhase>('demo');
  const [cuePlaying, setCuePlaying] = useState(false);
  const [difficulty, setDifficulty] = useState<SingDifficulty>(initialPrefs.singDifficulty);
  const [tempoScale, setTempoScale] = useState<0.85 | 1.0>(initialPrefs.singTempoScale);
  const [voiceGuide, setVoiceGuide] = useState<boolean>(initialPrefs.singVoiceGuide);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [customKeys, setCustomKeys] = useState<Set<string>>(() => new Set());
  const [activeSyllable, setActiveSyllable] = useState(-1);
  const [retryCount, setRetryCount] = useState(0);
  const [feedbackHint, setFeedbackHint] = useState<SingingScoreResult['feedbackHint']>(null);
  const [completedSongs, setCompletedSongs] = useState<Record<string, boolean>>({});

  // Microphone state
  const [micReady, setMicReady] = useState(false);
  const [micError, setMicError] = useState(false);
  const [micSuspended, setMicSuspended] = useState(false);
  const [micNeedsHttps, setMicNeedsHttps] = useState(false);
  const [micRetryKey, setMicRetryKey] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [liveVoicedPct, setLiveVoicedPct] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');

  // Refs for race-free async & animation loops
  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  langRef.current = lang;
  const effectivePaused = paused || recorderOpen;
  const pausedRef = useRef(effectivePaused);
  pausedRef.current = effectivePaused;
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  const tempoScaleRef = useRef(tempoScale);
  tempoScaleRef.current = tempoScale;
  const voiceGuideRef = useRef(voiceGuide);
  voiceGuideRef.current = voiceGuide;
  const selectedSongRef = useRef<KidsSong | null>(selectedSong);
  selectedSongRef.current = selectedSong;
  const phraseIndexRef = useRef(phraseIndex);
  phraseIndexRef.current = phraseIndex;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const runTokenRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const bargeInRafRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  const stopAsrRef = useRef<(() => void) | null>(null);
  const transcriptRef = useRef('');
  const wasPausedRef = useRef(false);
  const manualEvaluateRef = useRef<(() => void) | null>(null);

  // Scroll-vs-tap guard for the Song Picker grid
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const didScrollRef = useRef(false);

  const refreshCustomKeys = useCallback(async () => {
    await preloadCustomSongVoices();
    const keys = await listAllCustomSongKeys();
    if (mountedRef.current) {
      setCustomKeys(new Set(keys));
    }
  }, []);

  const stopActivePhase = useCallback(() => {
    runTokenRef.current++;
    stopAllMelody();
    stopVoice();
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (bargeInRafRef.current !== null) {
      window.cancelAnimationFrame(bargeInRafRef.current);
      bargeInRafRef.current = null;
    }
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
    if (stopAsrRef.current) {
      stopAsrRef.current();
      stopAsrRef.current = null;
    }
    manualEvaluateRef.current = null;
    if (mountedRef.current) {
      setCuePlaying(false);
    }
  }, []);

  // Intro prompt & load custom phrase key badges
  useEffect(() => {
    mountedRef.current = true;
    refreshCustomKeys();
    if (!selectedSong) {
      speak('singalong_intro', true);
    }
    return () => {
      mountedRef.current = false;
      stopActivePhase();
      setCurrentPrompt(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Acquire microphone when modal is closed (100% local analysis, never uploaded)
  useEffect(() => {
    let cancelled = false;

    const cleanupMic = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.onstatechange = null;
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      analyserRef.current = null;
    };

    setMicReady(false);
    setMicError(false);
    setMicSuspended(false);
    setMicNeedsHttps(false);

    if (recorderOpen) {
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setMicNeedsHttps(true);
      setMicError(true);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError(true);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      setMicError(true);
      return;
    }

    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;
    ctx.resume().catch(() => {});

    const getMicStream = async (): Promise<MediaStream> => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } catch {
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
    };

    getMicStream()
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          ctx.onstatechange = null;
          ctx.close().catch(() => {});
          return;
        }
        streamRef.current = stream;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.25;
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        source.connect(analyser);
        analyser.connect(silentGain);
        silentGain.connect(ctx.destination);

        ctx.onstatechange = () => {
          if (!cancelled) {
            setMicSuspended(ctx.state !== 'running');
          }
        };

        const audioTrack = stream.getAudioTracks()[0];
        audioTrack?.addEventListener('ended', () => {
          if (!cancelled) {
            setMicReady(false);
            setMicError(true);
          }
        });

        ctx.resume().catch(() => {});
        setMicSuspended(ctx.state !== 'running');
        analyserRef.current = analyser;
        setMicReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          ctx.onstatechange = null;
          ctx.close().catch(() => {});
          if (audioCtxRef.current === ctx) {
            audioCtxRef.current = null;
          }
          setMicError(true);
        }
      });

    return () => {
      cancelled = true;
      cleanupMic();
    };
  }, [micRetryKey, recorderOpen]);

  // Wake suspended AudioContext on any pointer gesture
  useEffect(() => {
    if (!micReady || !micSuspended) return;

    const wakeMic = () => {
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      ctx
        .resume()
        .then(() => {
          if (mountedRef.current && audioCtxRef.current === ctx) {
            setMicSuspended(ctx.state !== 'running');
          }
        })
        .catch(() => {});
    };

    window.addEventListener('pointerdown', wakeMic, { passive: true });
    return () => window.removeEventListener('pointerdown', wakeMic);
  }, [micReady, micSuspended]);

  const handleSuccessAdvance = useCallback(
    (song: KidsSong, pIdx: number, token: number) => {
      if (!mountedRef.current || runTokenRef.current !== token) return;
      setPhase('success');
      setActiveSyllable(-1);
      setFeedbackHint(null);
      setMicLevel(0);
      playSuccessChime();
      confetti({
        particleCount: 45,
        spread: 65,
        origin: { y: 0.62 },
      });

      const isLast = pIdx >= song.phrases.length - 1;
      if (isLast) {
        playRandomPraise(langRef.current);
      }

      phaseTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || runTokenRef.current !== token) return;
        if (isLast) {
          setPhase('complete');
          setCompletedSongs((prev) => ({ ...prev, [song.id]: true }));
          onEarnStar();
        } else {
          const nextIdx = pIdx + 1;
          setPhraseIndex(nextIdx);
          setRetryCount(0);
          // Trigger next phrase via effect or direct ref call
          startPhraseRef.current(song, nextIdx, false);
        }
      }, 1200);
    },
    [onEarnStar],
  );

  const handleRetryFlow = useCallback(
    (
      song: KidsSong,
      pIdx: number,
      hint: SingingScoreResult['feedbackHint'],
      token: number,
    ) => {
      if (!mountedRef.current || runTokenRef.current !== token) return;
      setPhase('retry');
      setActiveSyllable(-1);
      setFeedbackHint(hint);
      setMicLevel(0);
      setRetryCount((prev) => prev + 1);
      playGentleTryAgain();

      phaseTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || runTokenRef.current !== token || pausedRef.current) return;
        startPhraseRef.current(song, pIdx, false);
      }, 1350);
    },
    [],
  );

  const startListening = useCallback(
    (
      song: KidsSong,
      phrase: SongPhrase,
      pIdx: number,
      token: number,
      togetherMode: boolean,
      options?: { preSeededMs?: number; skipCalibration?: boolean; initialAmbientFloor?: number },
    ) => {
      if (!mountedRef.current || runTokenRef.current !== token || pausedRef.current) return;

      setCuePlaying(false);
      setPhase(togetherMode ? 'sing_together' : 'listening');
      setMicLevel(0);
      setLiveVoicedPct(0);
      setLiveTranscript('');
      transcriptRef.current = '';

      if (!togetherMode) {
        setActiveSyllable(-1);
      }

      // If sing-together mode, play soft guide melody while listening
      let togetherMelodyDoneAt = 0;
      if (togetherMode) {
        const { promise } = playMergedPhraseGuide(phrase, song.bpm, {
          lang: langRef.current,
          bilingualSingable: song.bilingualSingable,
          tempoScale: tempoScaleRef.current,
          volume: 0.34,
          withVoiceGuide: false,
          onSyllable: (idx) => {
            if (runTokenRef.current === token) {
              setActiveSyllable(idx);
            }
          },
        });
        promise.then((finished) => {
          if (finished && runTokenRef.current === token) {
            togetherMelodyDoneAt = performance.now();
            setActiveSyllable(-1);
          }
        });
      }

      const analyser = analyserRef.current;
      const ctx = audioCtxRef.current;

      // Without a working mic, stay in listening/together mode with the "I Sang It!" button ready
      if (!analyser || !ctx) {
        return;
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      // Optional browser speech recognition boost
      if (isSpeechRecognitionSupported()) {
        const speechLang =
          langRef.current === 'en' && song.bilingualSingable ? 'en-US' : 'zh-HK';
        stopAsrRef.current = startCantoneseSpeechCapture(speechLang, (text) => {
          if (runTokenRef.current !== token) return;
          transcriptRef.current = text;
          setLiveTranscript(text);
        });
      }

      const buf: Float32Array<ArrayBuffer> = new Float32Array(analyser.fftSize);
      const expectedMs = getPhraseDurationMs(phrase, song.bpm, tempoScaleRef.current);
      const maxListenMs = Math.max(4800, expectedMs * 2.2);

      const startedAt = performance.now();
      let lastFrameAt = startedAt;
      let calibSum = 0;
      let calibCount = 0;
      const skipCalibration = Boolean(options?.skipCalibration);
      let ambientFloor =
        options?.initialAmbientFloor !== undefined
          ? Math.min(0.035, Math.max(0.004, options.initialAmbientFloor * 1.35))
          : 0.006;

      const preSeededMs = Math.max(0, options?.preSeededMs ?? 0);
      let voicedTimeMs = preSeededMs;
      let detectedSyllables = preSeededMs > 0 ? 1 : 0;
      let inSyllable = preSeededMs > 0;
      let lastSyllableAt = preSeededMs > 0 ? startedAt : 0;
      let lastVoiceAt = preSeededMs > 0 ? startedAt : 0;
      let hasSpoken = preSeededMs > 0;
      let peakLevel = preSeededMs > 0 ? 0.35 : 0;
      let lastPitchAt = 0;
      const pitchSamplesHz: number[] = [];
      let evaluated = false;

      if (preSeededMs > 0) {
        setLiveVoicedPct(
          Math.min(100, Math.round((preSeededMs / Math.max(500, expectedMs * 0.65)) * 100)),
        );
      }

      const finishAndScore = () => {
        if (evaluated || runTokenRef.current !== token) return;
        evaluated = true;

        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (stopAsrRef.current) {
          stopAsrRef.current();
          stopAsrRef.current = null;
        }
        manualEvaluateRef.current = null;
        stopAllMelody();

        const result = evaluateSingingAttempt({
          phrase,
          bpm: song.bpm,
          tempoScale: tempoScaleRef.current,
          difficulty: togetherMode ? 'easy' : difficultyRef.current,
          voicedTimeMs,
          detectedSyllables,
          pitchSamplesHz,
          transcript: transcriptRef.current,
          peakLevel,
        });

        if (result.passed) {
          handleSuccessAdvance(song, pIdx, token);
        } else {
          handleRetryFlow(song, pIdx, result.feedbackHint, token);
        }
      };

      manualEvaluateRef.current = finishAndScore;

      const tick = (now: number) => {
        if (!mountedRef.current || runTokenRef.current !== token || pausedRef.current || evaluated) {
          return;
        }

        const dt = Math.min(80, Math.max(0, now - lastFrameAt));
        lastFrameAt = now;

        analyser.getFloatTimeDomainData(buf);
        let mean = 0;
        for (let i = 0; i < buf.length; i++) mean += buf[i];
        mean /= buf.length;
        let sq = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = buf[i] - mean;
          sq += v * v;
        }
        const rms = Math.sqrt(sq / buf.length);

        const elapsed = now - startedAt;
        if (!skipCalibration && elapsed < 220) {
          calibSum += rms;
          calibCount++;
          ambientFloor = Math.min(0.035, Math.max(0.004, (calibSum / calibCount) * 1.45));
        } else {
          const normLevel = Math.min(1, Math.max(0, (rms - ambientFloor * 1.25) / 0.055));
          setMicLevel(normLevel);
          if (normLevel > peakLevel) peakLevel = normLevel;

          const voiceGate = togetherMode
            ? Math.max(ambientFloor * 1.8, 0.02)
            : Math.max(ambientFloor * 1.65, 0.014);
          const isVoiced = rms > voiceGate;

          if (isVoiced) {
            voicedTimeMs += dt;
            hasSpoken = true;
            lastVoiceAt = now;
            setLiveVoicedPct(Math.min(100, Math.round((voicedTimeMs / Math.max(500, expectedMs * 0.65)) * 100)));

            if (!inSyllable && now - lastSyllableAt >= 160) {
              detectedSyllables++;
              inSyllable = true;
              lastSyllableAt = now;
              if (!togetherMode) {
                setActiveSyllable(Math.min(phrase.syllables.length - 1, detectedSyllables - 1));
              }
            }

            if (now - lastPitchAt >= 35) {
              lastPitchAt = now;
              const { hz, clarity } = detectPitchHz(buf, ctx.sampleRate);
              if (hz !== null && clarity >= 0.58) {
                pitchSamplesHz.push(hz);
              }
            }
          } else if (inSyllable && rms < Math.max(ambientFloor * 1.2, 0.01)) {
            inSyllable = false;
          }

          const silenceDuration = now - lastVoiceAt;
          const togetherSettled =
            togetherMode && togetherMelodyDoneAt > 0 && now - togetherMelodyDoneAt >= 1100;

          if (
            (hasSpoken && silenceDuration >= 900 && voicedTimeMs >= 380 && (!togetherMode || togetherMelodyDoneAt > 0)) ||
            togetherSettled ||
            elapsed >= maxListenMs
          ) {
            finishAndScore();
            return;
          }
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    },
    [handleRetryFlow, handleSuccessAdvance],
  );

  const startSingingImmediately = useCallback(
    (
      song: KidsSong,
      phrase: SongPhrase,
      pIdx: number,
      options?: { preSeededMs?: number; skipCalibration?: boolean; initialAmbientFloor?: number },
    ) => {
      stopActivePhase();
      if (!mountedRef.current || pausedRef.current) return;
      const newToken = runTokenRef.current;
      startListening(song, phrase, pIdx, newToken, false, options);
    },
    [startListening, stopActivePhase],
  );

  const startPhrase = useCallback(
    async (song: KidsSong, pIdx: number, togetherMode: boolean) => {
      stopActivePhase();
      if (!mountedRef.current || pausedRef.current) return;

      const token = ++runTokenRef.current;
      const phrase = song.phrases[pIdx];
      if (!phrase) return;

      unlockMelodyAudio();
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }

      if (togetherMode) {
        startListening(song, phrase, pIdx, token, true);
        return;
      }

      setPhase('demo');
      setCuePlaying(false);
      setActiveSyllable(-1);
      setFeedbackHint(null);
      setMicLevel(0);
      setLiveVoicedPct(0);
      setLiveTranscript('');

      // AEC-backed voice barge-in monitor: lets kids start singing early during demo or cue
      const analyser = analyserRef.current;
      const ctx = audioCtxRef.current;
      let bargeInTriggered = false;
      const stopBargeIn = () => {
        if (bargeInRafRef.current !== null) {
          window.cancelAnimationFrame(bargeInRafRef.current);
          bargeInRafRef.current = null;
        }
      };

      if (analyser && ctx) {
        const bargeBuf: Float32Array<ArrayBuffer> = new Float32Array(analyser.fftSize);
        const monitorStartAt = performance.now();
        let lastTickAt = monitorStartAt;
        let baselineSum = 0;
        let baselineCount = 0;
        let baselineRms = 0.012;
        let sustainedVoiceMs = 0;
        let quietMs = 0;

        const bargeTick = (now: number) => {
          if (
            bargeInTriggered ||
            !mountedRef.current ||
            runTokenRef.current !== token ||
            pausedRef.current
          ) {
            return;
          }

          const dt = Math.min(80, Math.max(0, now - lastTickAt));
          lastTickAt = now;
          const elapsed = now - monitorStartAt;

          analyser.getFloatTimeDomainData(bargeBuf);
          let mean = 0;
          for (let i = 0; i < bargeBuf.length; i++) mean += bargeBuf[i];
          mean /= bargeBuf.length;
          let sq = 0;
          for (let i = 0; i < bargeBuf.length; i++) {
            const v = bargeBuf[i] - mean;
            sq += v * v;
          }
          const rms = Math.sqrt(sq / bargeBuf.length);

          if (elapsed < 220) {
            baselineSum += rms;
            baselineCount++;
            baselineRms = Math.min(0.03, Math.max(0.004, baselineSum / baselineCount));
          } else {
            const threshold = Math.max(0.042, baselineRms * 2.2);
            if (rms > threshold) {
              sustainedVoiceMs += dt;
              quietMs = 0;
            } else {
              quietMs += dt;
              if (quietMs > 80) {
                sustainedVoiceMs = 0;
              }
            }

            if (shouldTriggerVoiceBargeIn(rms, baselineRms, sustainedVoiceMs, elapsed)) {
              bargeInTriggered = true;
              stopBargeIn();
              startSingingImmediately(song, phrase, pIdx, {
                preSeededMs: 260,
                skipCalibration: true,
                initialAmbientFloor: baselineRms,
              });
              return;
            }
          }

          bargeInRafRef.current = window.requestAnimationFrame(bargeTick);
        };

        bargeInRafRef.current = window.requestAnimationFrame(bargeTick);
      }

      const { promise } = playMergedPhraseGuide(phrase, song.bpm, {
        lang: langRef.current,
        bilingualSingable: song.bilingualSingable,
        tempoScale: tempoScaleRef.current,
        volume: 1.0,
        withVoiceGuide: voiceGuideRef.current,
        onSyllable: (idx) => {
          if (runTokenRef.current === token) {
            setActiveSyllable(idx);
          }
        },
      });

      const finished = await promise;
      if (
        bargeInTriggered ||
        !finished ||
        !mountedRef.current ||
        runTokenRef.current !== token ||
        pausedRef.current
      ) {
        stopBargeIn();
        return;
      }

      setActiveSyllable(-1);
      setPhase('listening');
      setCuePlaying(true);

      // Shortened spoken "Your turn to sing!" / "到你唱喇！" cue (interruptible via barge-in or button)
      await playVoice('sing_your_turn', langRef.current);
      if (
        bargeInTriggered ||
        !mountedRef.current ||
        runTokenRef.current !== token ||
        pausedRef.current
      ) {
        stopBargeIn();
        return;
      }

      setCuePlaying(false);

      // Brief 180ms post-playback cooldown before full scoring loop begins
      phaseTimerRef.current = window.setTimeout(() => {
        if (
          bargeInTriggered ||
          !mountedRef.current ||
          runTokenRef.current !== token ||
          pausedRef.current
        ) {
          return;
        }
        stopBargeIn();
        startListening(song, phrase, pIdx, token, false);
      }, 180);
    },
    [startListening, startSingingImmediately, stopActivePhase],
  );

  const startPhraseRef = useRef(startPhrase);
  startPhraseRef.current = startPhrase;

  // Handle pause/resume cleanly
  useEffect(() => {
    if (effectivePaused) {
      wasPausedRef.current = true;
      stopActivePhase();
    } else if (wasPausedRef.current) {
      wasPausedRef.current = false;
      const song = selectedSongRef.current;
      if (song && phase !== 'complete') {
        startPhrase(song, phraseIndexRef.current, false);
      }
    }
  }, [effectivePaused, phase, startPhrase, stopActivePhase]);

  const handleSelectSong = (song: KidsSong) => {
    if (didScrollRef.current) return;
    playPop(2);
    stopActivePhase();
    setCurrentPrompt(null);
    setSelectedSong(song);
    setPhraseIndex(0);
    setRetryCount(0);
    setFeedbackHint(null);
    startPhrase(song, 0, false);
  };

  const handleBackToSongs = () => {
    playPop(1);
    stopActivePhase();
    setSelectedSong(null);
    setPhraseIndex(0);
    setRetryCount(0);
    setFeedbackHint(null);
    setActiveSyllable(-1);
    setPhase('demo');
    speak('singalong_intro', true);
  };

  const handleManualNext = () => {
    if (!selectedSong) return;
    playPop(2);
    stopActivePhase();
    const token = ++runTokenRef.current;
    handleSuccessAdvance(selectedSong, phraseIndex, token);
  };

  const handleSkipPart = () => {
    if (!selectedSong) return;
    playPop(1);
    stopActivePhase();
    const isLast = phraseIndex >= selectedSong.phrases.length - 1;
    if (isLast) {
      setPhase('complete');
      setCompletedSongs((prev) => ({ ...prev, [selectedSong.id]: true }));
      onEarnStar();
    } else {
      const nextIdx = phraseIndex + 1;
      setPhraseIndex(nextIdx);
      setRetryCount(0);
      setFeedbackHint(null);
      startPhrase(selectedSong, nextIdx, false);
    }
  };

  const handleRetryMic = () => {
    playPop(2);
    setMicRetryKey((k) => k + 1);
  };

  // ==================== VIEW 1: SONG PICKER ====================
  if (!selectedSong) {
    return (
      <div
        onPointerDown={(e) => {
          pointerStartRef.current = { x: e.clientX, y: e.clientY };
          didScrollRef.current = false;
        }}
        onPointerMove={(e) => {
          if (!pointerStartRef.current) return;
          const dx = Math.abs(e.clientX - pointerStartRef.current.x);
          const dy = Math.abs(e.clientY - pointerStartRef.current.y);
          if (dx > 12 || dy > 12) didScrollRef.current = true;
        }}
        className="flex flex-col items-center h-full w-full max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-4 overflow-y-auto touch-pan-y"
      >
        {/* Header Banner */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3 rounded-[2rem] bg-white/90 border-4 border-pink-200 shadow-md px-4 py-3 mb-3 shrink-0">
          <div className="flex items-center gap-3">
            <MascotSvg id={mascot} mood="happy" size={64} />
            <div>
              <h2 className="font-black text-lg sm:text-2xl text-pink-700 leading-tight">
                🎤 {tUi('singPickSong', lang)}
              </h2>
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-emerald-800">
                <Lock className="w-3 h-3 shrink-0" />
                <span>{tUi('micPrivacyBadge', lang)}</span>
              </div>
            </div>
          </div>

          {/* Difficulty Pill Selector & Voice Studio Button */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-2xl bg-sky-100 p-1 border-2 border-sky-300">
              {DIFFICULTIES.map((d) => {
                const active = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      if (didScrollRef.current) return;
                      playPop(2);
                      setDifficulty(d.id);
                      updateProgress({ singDifficulty: d.id });
                    }}
                    className={`rounded-xl px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center gap-1 ${
                      active
                        ? 'bg-sky-500 text-white shadow'
                        : 'text-sky-800 hover:bg-sky-200/70'
                    }`}
                  >
                    <span>{d.emoji}</span>
                    <span>{tUi(d.labelKey, lang)}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="sing-open-voice-studio-btn"
              onClick={() => {
                if (didScrollRef.current) return;
                playPop(2);
                setRecorderOpen(true);
              }}
              className="kid-btn inline-flex items-center gap-1.5 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs sm:text-sm px-3.5 py-2 border-2 border-rose-600 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>{tUi('singVoiceStudioBtn', lang)}</span>
            </button>
          </div>
        </div>

        {/* Song Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 w-full pb-6">
          {KIDS_SONGS.map((song) => {
            const isDone = Boolean(completedSongs[song.id]);
            const customCount = song.phrases.filter((p) =>
              customKeys.has(`yue:${p.id}`),
            ).length;
            return (
              <button
                key={song.id}
                type="button"
                onClick={() => handleSelectSong(song)}
                className={`kid-btn relative flex flex-col items-center justify-center gap-1.5 rounded-[2rem] bg-gradient-to-br ${song.gradient} border-4 ${song.border} py-4 sm:py-5 px-3 text-white cursor-pointer touch-pan-y`}
              >
                {customCount > 0 && (
                  <span className="absolute top-2 left-2 flex items-center gap-0.5 rounded-full bg-white/95 text-pink-600 font-black text-xs px-2 py-0.5 shadow">
                    <Mic className="w-3 h-3" />
                    {customCount}/{song.phrases.length}
                  </span>
                )}
                <span className="text-4xl sm:text-5xl drop-shadow">{song.emoji}</span>
                <span className="font-black text-base sm:text-xl drop-shadow-sm text-center leading-tight">
                  {lang === 'yue' ? song.titleYue : song.titleEn}
                </span>
                {lang === 'en' && (
                  <span className="text-xs sm:text-sm font-extrabold text-white/90 text-center leading-tight">
                    {song.titleYue}
                  </span>
                )}
                <span className="mt-0.5 rounded-full bg-white/85 text-slate-700 font-black text-[11px] sm:text-xs px-2.5 py-0.5 shadow-sm">
                  🎵 {song.phrases.length} {tUi('singPartsUnit', lang)}
                </span>
                {isDone && (
                  <span className="absolute top-2 right-2 flex items-center gap-0.5 rounded-full bg-white/95 text-amber-600 font-black text-xs px-2 py-0.5 shadow">
                    <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
                    {tUi('singSungBadge', lang)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {recorderOpen && (
          <SingVoiceRecorderModal
            open={recorderOpen}
            onClose={() => setRecorderOpen(false)}
            onVoicesChanged={refreshCustomKeys}
          />
        )}
      </div>
    );
  }

  // ==================== VIEW 2: SING-ALONG STAGE ====================
  const phrase = selectedSong.phrases[phraseIndex] ?? selectedSong.phrases[0];
  const isListeningPhase = phase === 'listening' || phase === 'sing_together';
  const showEnglishPrimary = lang === 'en' && Boolean(selectedSong.bilingualSingable);
  const hasCustomPhrase = customKeys.has(`yue:${phrase.id}`);

  const mascotMood: MascotMood =
    phase === 'success' || phase === 'complete'
      ? 'cheer'
      : phase === 'retry'
        ? 'encourage'
        : isListeningPhase
          ? 'happy'
          : 'idle';

  const phaseBannerText =
    phase === 'demo'
      ? tUi('singPhaseDemo', lang)
      : phase === 'listening'
        ? tUi('singPhaseListen', lang)
        : phase === 'sing_together'
          ? tUi('singPhaseTogether', lang)
          : phase === 'success'
            ? tUi('singPhaseSuccess', lang)
            : phase === 'retry'
              ? tUi('singPhaseRetry', lang)
              : tUi('singPhaseSuccess', lang);

  const hintText =
    phase === 'retry' && feedbackHint
      ? feedbackHint === 'louder'
        ? tUi('singHintLouder', lang)
        : feedbackHint === 'longer'
          ? tUi('singHintLonger', lang)
          : tUi('singHintPitch', lang)
      : null;

  const emphasizeSafetyNet = retryCount >= 2;

  return (
    <div className="relative flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-3 sm:px-6 py-2 sm:py-3 overflow-y-auto touch-pan-y">
      {/* Top Control Strip */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-white/90 rounded-2xl border-2 border-sky-200 shadow-sm px-2.5 py-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleBackToSongs}
            className="kid-btn flex items-center gap-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-xs sm:text-sm px-2.5 py-1.5 border-2 border-amber-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{tUi('singBackToSongs', lang)}</span>
          </button>
          <span className="font-black text-sm sm:text-lg text-sky-900 truncate">
            {selectedSong.emoji}{' '}
            {lang === 'yue' ? selectedSong.titleYue : selectedSong.titleEn}
          </span>
        </div>

        {/* Phrase Progress Stars */}
        <div className="flex items-center gap-1">
          {selectedSong.phrases.map((p, idx) => {
            const done = idx < phraseIndex || phase === 'complete';
            const current = idx === phraseIndex && phase !== 'complete';
            return (
              <div
                key={p.id}
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs font-black border-2 transition-all ${
                  done
                    ? 'bg-yellow-300 border-amber-500 text-amber-900'
                    : current
                      ? 'bg-pink-500 border-pink-600 text-white scale-110 shadow'
                      : 'bg-slate-100 border-slate-300 text-slate-400'
                }`}
              >
                {done ? '⭐' : idx + 1}
              </div>
            );
          })}
        </div>

        {/* Speed, Read Lyrics, Difficulty & Voice Studio Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playPop(1);
              const next: 0.85 | 1.0 = tempoScale === 0.85 ? 1.0 : 0.85;
              setTempoScale(next);
              updateProgress({ singTempoScale: next });
            }}
            className={`kid-btn rounded-xl px-2 py-1 text-xs font-black border-2 cursor-pointer ${
              tempoScale === 0.85
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            {tempoScale === 0.85 ? `🐢 ${tUi('singSlowTempo', lang)}` : `🎵 ${tUi('singNormalTempo', lang)}`}
          </button>

          <button
            type="button"
            onClick={() => {
              playPop(1);
              const next = !voiceGuide;
              setVoiceGuide(next);
              updateProgress({ singVoiceGuide: next });
            }}
            className={`kid-btn rounded-xl px-2 py-1 text-xs font-black border-2 cursor-pointer ${
              voiceGuide
                ? 'bg-violet-100 border-violet-400 text-violet-900'
                : 'bg-slate-100 border-slate-300 text-slate-600'
            }`}
          >
            {voiceGuide ? `🎤 ${tUi('singVoiceGuide', lang)}` : `🎹 ${tUi('singMelodyOnly', lang)}`}
          </button>

          <button
            type="button"
            onClick={() => {
              playPop(2);
              const next: SingDifficulty =
                difficulty === 'easy' ? 'normal' : difficulty === 'normal' ? 'practice' : 'easy';
              setDifficulty(next);
              updateProgress({ singDifficulty: next });
            }}
            className="kid-btn rounded-xl px-2 py-1 text-xs font-black border-2 bg-sky-100 border-sky-300 text-sky-900 cursor-pointer"
          >
            {DIFFICULTIES.find((d) => d.id === difficulty)?.emoji}{' '}
            {tUi(DIFFICULTIES.find((d) => d.id === difficulty)!.labelKey, lang)}
          </button>

          <button
            type="button"
            data-testid="sing-stage-voice-studio-btn"
            onClick={() => {
              playPop(2);
              setRecorderOpen(true);
            }}
            className="kid-btn inline-flex items-center gap-1 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs px-2.5 py-1 border-2 border-rose-600 cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{tUi('singVoiceStudioBtn', lang)}</span>
          </button>
        </div>
      </div>

      {/* Main Singing Stage Card */}
      <div className="w-full flex-1 flex flex-col items-center justify-center my-2 sm:my-3">
        <div
          className={`w-full rounded-[2.25rem] bg-white/95 border-4 shadow-xl p-4 sm:p-6 flex flex-col items-center gap-3 sm:gap-4 transition-colors ${
            phase === 'success'
              ? 'border-emerald-400 bg-gradient-to-b from-emerald-50 to-white'
              : isListeningPhase
                ? 'border-pink-400 bg-gradient-to-b from-pink-50/70 to-white'
                : 'border-sky-300'
          }`}
        >
          {/* Mascot + Phase Status Banner */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <MascotSvg id={mascot} mood={mascotMood} size={76} />
            <div className="flex flex-col items-center sm:items-start gap-1">
              <div
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-black text-sm sm:text-lg border-2 shadow-sm ${
                  phase === 'success'
                    ? 'bg-emerald-400 border-emerald-500 text-emerald-950'
                    : isListeningPhase
                      ? 'bg-pink-500 border-pink-600 text-white animate-pulse'
                      : phase === 'retry'
                        ? 'bg-amber-300 border-amber-400 text-amber-950'
                        : 'bg-sky-500 border-sky-600 text-white'
                }`}
              >
                {isListeningPhase ? (
                  <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <Music className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
                <span>{phaseBannerText}</span>
              </div>

              {hasCustomPhrase && voiceGuide && (
                <div
                  data-testid="sing-phrase-custom-badge"
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-emerald-800"
                >
                  <span>✨ {tUi('singVoiceStudioCustomSongBadge', lang)}</span>
                </div>
              )}

              {hintText && (
                <div className="rounded-full bg-amber-100 border border-amber-300 px-3 py-0.5 text-xs sm:text-sm font-extrabold text-amber-900">
                  {hintText}
                </div>
              )}
            </div>
          </div>

          {/* Visual Phrase Emoji Aid for Pre-Readers */}
          <div className="text-5xl sm:text-6xl drop-shadow select-none" aria-hidden="true">
            {phrase.emoji}
          </div>

          {/* Bouncing Karaoke Syllables */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 px-2 py-1">
            {phrase.syllables.map((syl, idx) => {
              const isActive = idx === activeSyllable;
              const isPassed = activeSyllable > idx || phase === 'success';
              const label = showEnglishPrimary && syl.enText ? syl.enText : syl.text;
              return (
                <span
                  key={`${phrase.id}_${idx}`}
                  className={`inline-flex items-center justify-center rounded-2xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 font-black transition-all duration-150 border-2 ${
                    showEnglishPrimary ? 'text-xl sm:text-3xl' : 'text-2xl sm:text-4xl'
                  } ${
                    isActive
                      ? 'bg-yellow-300 border-amber-500 text-amber-950 scale-125 -translate-y-2 shadow-lg'
                      : isPassed
                        ? 'bg-pink-100 border-pink-300 text-pink-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {label}
                </span>
              );
            })}
          </div>

          {/* Secondary Subtitle Line (meaning/English or Cantonese reference) */}
          <p className="text-sm sm:text-lg font-extrabold text-slate-500 text-center">
            {showEnglishPrimary ? phrase.lyricsYue : phrase.lyricsEn}
          </p>

          {/* Live Mic Visualizer & Progress */}
          {micReady && !micError ? (
            <div className="w-full max-w-md flex flex-col items-center gap-2">
              {micSuspended && (
                <button
                  type="button"
                  onClick={() => {
                    audioCtxRef.current?.resume().catch(() => {});
                    setMicSuspended(false);
                  }}
                  className="kid-btn rounded-2xl bg-amber-300 border-2 border-amber-500 text-amber-950 font-black text-xs sm:text-sm px-4 py-1.5 cursor-pointer"
                >
                  🎤 {tUi('micWakeBtn', lang)}
                </button>
              )}

              {/* Animated Rainbow Sound Wave Bars */}
              <div
                className="flex items-end justify-center gap-1.5 h-10 sm:h-12"
                aria-hidden="true"
              >
                {WAVE_BAR_HEIGHTS.map((factor, i) => {
                  const pct = isListeningPhase
                    ? Math.max(16, Math.min(100, Math.round(micLevel * factor * 100 + 16)))
                    : 16;
                  return (
                    <div
                      key={i}
                      style={{ height: `${pct}%` }}
                      className={`w-2.5 sm:w-3 rounded-full transition-all duration-75 ${
                        isListeningPhase && micLevel > 0.08
                          ? 'bg-gradient-to-t from-pink-500 via-amber-400 to-emerald-400'
                          : 'bg-slate-200'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Singing Fill Progress Bar */}
              {isListeningPhase && (
                <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                  <div
                    style={{ width: `${liveVoicedPct}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-pink-400 via-amber-400 to-emerald-400 transition-all duration-100"
                  />
                </div>
              )}

              {liveTranscript && (
                <div className="rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-xs font-bold text-sky-700 max-w-full truncate">
                  {tUi('singHeardLabel', lang)}: {liveTranscript}
                </div>
              )}
            </div>
          ) : (
            <div className="w-full max-w-lg rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-amber-900">
                <MicOff className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  {micNeedsHttps
                    ? tUi('micHttpsHint', lang)
                    : tUi('singMicUnavailable', lang)}
                </span>
              </div>
              {!micNeedsHttps && (
                <button
                  type="button"
                  onClick={handleRetryMic}
                  className="kid-btn rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs px-3 py-1.5 border-2 border-amber-500 cursor-pointer shrink-0"
                >
                  {tUi('retryMicBtn', lang)}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="w-full flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            playPop(1);
            startPhrase(selectedSong, phraseIndex, false);
          }}
          className="kid-btn flex items-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 text-white font-black text-sm sm:text-lg px-4 py-2.5 sm:py-3 border-4 border-sky-500 cursor-pointer"
        >
          <Volume2 className="w-5 h-5" />
          <span>{tUi('singListenAgain', lang)}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playPop(2);
            startPhrase(selectedSong, phraseIndex, true);
          }}
          className={`kid-btn flex items-center gap-2 rounded-2xl font-black text-sm sm:text-lg px-4 py-2.5 sm:py-3 border-4 cursor-pointer ${
            emphasizeSafetyNet
              ? 'bg-violet-500 hover:bg-violet-400 text-white border-violet-700 ring-4 ring-violet-200 animate-bounce'
              : 'bg-violet-400 hover:bg-violet-300 text-white border-violet-500'
          }`}
        >
          <Users className="w-5 h-5" />
          <span>{tUi('singTogetherBtn', lang)}</span>
        </button>

        {(phase === 'demo' || cuePlaying) && (
          <button
            type="button"
            data-testid="sing-start-now-btn"
            onClick={() => {
              playPop(2);
              startSingingImmediately(selectedSong, phrase, phraseIndex);
            }}
            className="kid-btn flex items-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm sm:text-lg px-4 py-2.5 sm:py-3 border-4 border-pink-600 cursor-pointer shadow-md"
          >
            <Mic className="w-5 h-5" />
            <span>{tUi('singStartNowBtn', lang)}</span>
          </button>
        )}

        {isListeningPhase && !cuePlaying && micReady && !micError && (
          <button
            type="button"
            onClick={() => {
              if (manualEvaluateRef.current) {
                playPop(2);
                manualEvaluateRef.current();
              }
            }}
            className="kid-btn flex items-center gap-2 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-sm sm:text-lg px-4 py-2.5 sm:py-3 border-4 border-emerald-500 cursor-pointer"
          >
            <Check className="w-5 h-5" />
            <span>{tUi('singCheckNowBtn', lang)}</span>
          </button>
        )}

        {(!micReady || micError) && phase !== 'complete' && (
          <button
            type="button"
            onClick={handleManualNext}
            className="kid-btn flex items-center gap-2 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-sm sm:text-lg px-5 py-2.5 sm:py-3 border-4 border-emerald-500 cursor-pointer"
          >
            <Check className="w-5 h-5" />
            <span>{tUi('singManualDoneBtn', lang)}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleSkipPart}
          className={`kid-btn flex items-center gap-1.5 rounded-2xl font-black text-sm sm:text-lg px-4 py-2.5 sm:py-3 border-4 cursor-pointer ${
            emphasizeSafetyNet
              ? 'bg-amber-400 hover:bg-amber-300 text-amber-950 border-amber-500 ring-4 ring-amber-200'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
          }`}
        >
          <SkipForward className="w-5 h-5" />
          <span>{tUi('singNextPartBtn', lang)}</span>
        </button>
      </div>

      {/* Round Complete Celebration */}
      {phase === 'complete' && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={1}
          title={tUi('singCompleteTitle', lang)}
          subtitle={`${selectedSong.emoji} ${
            lang === 'yue' ? selectedSong.titleYue : selectedSong.titleEn
          }`}
          onPlayAgain={() => {
            stopActivePhase();
            setSelectedSong(null);
            setPhraseIndex(0);
            setRetryCount(0);
            setFeedbackHint(null);
            setActiveSyllable(-1);
            setPhase('demo');
            speak('singalong_intro', true);
          }}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}

      {recorderOpen && (
        <SingVoiceRecorderModal
          open={recorderOpen}
          initialSongId={selectedSong.id}
          onClose={() => setRecorderOpen(false)}
          onVoicesChanged={refreshCustomKeys}
        />
      )}
    </div>
  );
};
