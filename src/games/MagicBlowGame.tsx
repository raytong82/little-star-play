import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lock, Mic, MicOff, RefreshCw, Volume2, Wind } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playBlowSparkle, playCandleBlowOut, playPop, playSuccessChime } from '../audio/sfx';
import { isAudioMuted, isVoiceAudioPlaying, playRandomPraise } from '../audio/audioManager';

interface MagicBlowGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type BlowSceneId = 'candles' | 'pinwheel' | 'balloon' | 'roar';
type MicSensitivity = 'high' | 'medium' | 'low';

const SCENES: { id: BlowSceneId; emoji: string; labelKey: 'blowSceneCandles' | 'blowScenePinwheel' | 'blowSceneBalloon' | 'blowSceneRoar'; clip: VoiceClipId }[] = [
  { id: 'candles', emoji: '🎂', labelKey: 'blowSceneCandles', clip: 'blow_candles' },
  { id: 'pinwheel', emoji: '🌼', labelKey: 'blowScenePinwheel', clip: 'blow_pinwheel' },
  { id: 'balloon', emoji: '🎈', labelKey: 'blowSceneBalloon', clip: 'blow_balloon' },
  { id: 'roar', emoji: '🦁', labelKey: 'blowSceneRoar', clip: 'blow_roar' },
];

const SENSITIVITY_ORDER: MicSensitivity[] = ['high', 'medium', 'low'];

const SENSITIVITY_PRESETS: Record<
  MicSensitivity,
  { baseFloor: number; span: number; labelKey: 'micSensHigh' | 'micSensMed' | 'micSensLow' }
> = {
  high: { baseFloor: 0.0028, span: 0.019, labelKey: 'micSensHigh' },
  medium: { baseFloor: 0.0055, span: 0.034, labelKey: 'micSensMed' },
  low: { baseFloor: 0.012, span: 0.06, labelKey: 'micSensLow' },
};

export const SCENE_THRESHOLDS: Record<BlowSceneId, number> = {
  candles: 0.11,
  pinwheel: 0.08,
  balloon: 0.08,
  roar: 0.14,
};

const CANDLE_COUNT = 5;
const SCENES_FOR_ROUND_COMPLETE = 3;

export const MagicBlowGame: React.FC<MagicBlowGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [scene, setScene] = useState<BlowSceneId>('candles');
  const [micReady, setMicReady] = useState(false);
  const [micError, setMicError] = useState(false);
  const [micSuspended, setMicSuspended] = useState(false);
  const [micNeedsHttps, setMicNeedsHttps] = useState(false);
  const [micRetryKey, setMicRetryKey] = useState(0);
  const [sensitivity, setSensitivity] = useState<MicSensitivity>('high');

  const [level, setLevel] = useState(0); // 0 to 1 smoothed loudness
  const [candlesOut, setCandlesOut] = useState(0);
  const [windProgress, setWindProgress] = useState(0); // 0 to 100
  const [balloonProgress, setBalloonProgress] = useState(0); // 0 to 100
  const [roarProgress, setRoarProgress] = useState(0); // 0 to 100
  const [pinwheelDeg, setPinwheelDeg] = useState(0);
  const [sceneCelebrated, setSceneCelebrated] = useState(false);
  const [scenesDone, setScenesDone] = useState(0);
  const [completed, setCompleted] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const tapBoostRef = useRef(0);
  const smoothedLevelRef = useRef(0);
  const sceneRef = useRef<BlowSceneId>('candles');
  const sensitivityRef = useRef<MicSensitivity>('high');
  const ambientFloorRef = useRef(0.003);
  const micStartedAtRef = useRef(0);
  const voiceStartedAtRef = useRef(0);
  const celebratedRef = useRef(false);
  const candlesOutRef = useRef(0);
  const candleCooldownRef = useRef(0);
  const progressRef = useRef(0);
  const angleRef = useRef(0);
  const scenesDoneRef = useRef(0);
  const finishTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  // Microphone stream setup (raw local loudness only, never recorded or saved)
  useEffect(() => {
    let cancelled = false;

    const cleanupMic = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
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

    // Create & unlock AudioContext before async getUserMedia so mobile Safari/Chrome stays closer to the tap
    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;
    ctx.resume().catch(() => {});

    const getRawMicStream = async (): Promise<MediaStream> => {
      try {
        // Disable mobile voice DSP so blowing/airflow isn't stripped as background noise
        return await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
      } catch {
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
    };

    getRawMicStream()
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          ctx.onstatechange = null;
          ctx.close().catch(() => {});
          return;
        }
        streamRef.current = stream;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.25;
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        // Silent destination pull ensures mobile WebKit/Chromium keeps pumping audio frames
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
        ambientFloorRef.current = 0.003;
        micStartedAtRef.current = performance.now();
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
  }, [micRetryKey]);

  // Wake up suspended mobile AudioContext on any pointer/touch gesture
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

    window.addEventListener('pointerdown', wakeMic, { capture: true, passive: true });
    window.addEventListener('touchstart', wakeMic, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', wakeMic, true);
      window.removeEventListener('touchstart', wakeMic, true);
    };
  }, [micReady, micSuspended]);

  const activeSceneMeta = SCENES.find((s) => s.id === scene) ?? SCENES[0];

  useEffect(() => {
    sceneRef.current = scene;
    if (!completed) {
      voiceStartedAtRef.current = performance.now();
      speak(activeSceneMeta.clip, true);
    }
  }, [scene, activeSceneMeta.clip, completed, speak]);

  const resetCurrentSceneState = useCallback((targetScene: BlowSceneId) => {
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    celebratedRef.current = false;
    candlesOutRef.current = 0;
    candleCooldownRef.current = 0;
    progressRef.current = 0;
    tapBoostRef.current = 0;
    setSceneCelebrated(false);
    setCandlesOut(0);
    if (targetScene === 'pinwheel') setWindProgress(0);
    if (targetScene === 'balloon') setBalloonProgress(0);
    if (targetScene === 'roar') setRoarProgress(0);
    setWindProgress(0);
    setBalloonProgress(0);
    setRoarProgress(0);
  }, []);

  const handleSelectScene = (nextScene: BlowSceneId) => {
    playPop(2);
    resetCurrentSceneState(nextScene);
    setScene(nextScene);
  };

  const triggerSceneSuccess = useCallback(() => {
    if (celebratedRef.current) return;
    celebratedRef.current = true;
    setSceneCelebrated(true);
    playSuccessChime();
    onEarnStar();
    confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
    playRandomPraise(langRef.current);

    const nextDone = scenesDoneRef.current + 1;
    scenesDoneRef.current = nextDone;
    setScenesDone(nextDone);

    if (nextDone >= SCENES_FOR_ROUND_COMPLETE) {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        if (mountedRef.current) {
          setCompleted(true);
        }
      }, 1500);
    }
  }, [onEarnStar]);

  // 30 FPS mic & scene animation loop
  useEffect(() => {
    if (paused || completed) return;

    let rafId = 0;
    let lastNow = 0;
    let floatBuf: Float32Array<ArrayBuffer> | null = null;
    let byteBuf: Uint8Array<ArrayBuffer> | null = null;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (lastNow > 0 && now - lastNow < 32) return;
      const dtMs = lastNow > 0 ? Math.min(now - lastNow, 80) : 33;
      lastNow = now;

      let micNorm = 0;
      const analyser = analyserRef.current;
      const ctxRunning = audioCtxRef.current?.state === 'running';
      const voicePlaying = isVoiceAudioPlaying() && now - voiceStartedAtRef.current < 3200;

      if (analyser && ctxRunning) {
        const size = analyser.fftSize;
        let mean = 0;
        let peak = 0;
        let sumSq = 0;

        if (typeof analyser.getFloatTimeDomainData === 'function') {
          if (!floatBuf || floatBuf.length !== size) {
            floatBuf = new Float32Array(size);
          }
          analyser.getFloatTimeDomainData(floatBuf);
          for (let i = 0; i < size; i++) {
            mean += floatBuf[i];
          }
          mean /= size;
          for (let i = 0; i < size; i++) {
            const v = floatBuf[i] - mean;
            const av = Math.abs(v);
            if (av > peak) peak = av;
            sumSq += v * v;
          }
        } else {
          if (!byteBuf || byteBuf.length !== size) {
            byteBuf = new Uint8Array(size);
          }
          analyser.getByteTimeDomainData(byteBuf);
          for (let i = 0; i < size; i++) {
            mean += (byteBuf[i] - 128) / 128;
          }
          mean /= size;
          for (let i = 0; i < size; i++) {
            const v = (byteBuf[i] - 128) / 128 - mean;
            const av = Math.abs(v);
            if (av > peak) peak = av;
            sumSq += v * v;
          }
        }

        const rms = Math.sqrt(sumSq / size);
        const energy = Math.max(rms, peak * 0.5);

        if (!voicePlaying) {
          if (now - micStartedAtRef.current < 450) {
            ambientFloorRef.current =
              ambientFloorRef.current * 0.8 + Math.min(energy, 0.015) * 0.2;
          } else if (energy < ambientFloorRef.current) {
            ambientFloorRef.current = ambientFloorRef.current * 0.9 + energy * 0.1;
          }

          const preset = SENSITIVITY_PRESETS[sensitivityRef.current];
          const effectiveFloor = Math.min(
            preset.baseFloor + 0.012,
            Math.max(preset.baseFloor, ambientFloorRef.current * 1.25),
          );
          micNorm = Math.min(1, Math.max(0, (energy - effectiveFloor) / preset.span));
        }
      }

      if (tapBoostRef.current > 0) {
        tapBoostRef.current = Math.max(0, tapBoostRef.current - dtMs * 0.0016);
      }

      const combined = Math.max(micNorm, tapBoostRef.current);
      const alpha = combined > smoothedLevelRef.current ? 0.55 : 0.22;
      const nextLevel = smoothedLevelRef.current * (1 - alpha) + combined * alpha;
      smoothedLevelRef.current = nextLevel;
      setLevel(nextLevel);

      const curScene = sceneRef.current;

      if (curScene === 'pinwheel') {
        angleRef.current = (angleRef.current + (0.6 + nextLevel * 18) * (dtMs / 16)) % 360;
        setPinwheelDeg(angleRef.current);
      }

      if (celebratedRef.current) return;

      const threshold = SCENE_THRESHOLDS[curScene];

      if (curScene === 'candles') {
        if (candleCooldownRef.current > 0) {
          candleCooldownRef.current -= dtMs;
        } else if (nextLevel > threshold && candlesOutRef.current < CANDLE_COUNT) {
          const nextOut = candlesOutRef.current + 1;
          candlesOutRef.current = nextOut;
          candleCooldownRef.current = 360;
          setCandlesOut(nextOut);
          if (!isAudioMuted()) {
            playCandleBlowOut(nextOut);
          }
          if (nextOut >= CANDLE_COUNT) {
            triggerSceneSuccess();
          }
        }
      } else if (curScene === 'pinwheel') {
        if (nextLevel > threshold) {
          progressRef.current = Math.min(100, progressRef.current + nextLevel * dtMs * 0.13);
        } else {
          progressRef.current = Math.max(0, progressRef.current - dtMs * 0.004);
        }
        setWindProgress(Math.round(progressRef.current));
        if (progressRef.current >= 100) {
          triggerSceneSuccess();
        }
      } else if (curScene === 'balloon') {
        if (nextLevel > threshold) {
          progressRef.current = Math.min(100, progressRef.current + nextLevel * dtMs * 0.13);
        } else {
          progressRef.current = Math.max(0, progressRef.current - dtMs * 0.003);
        }
        setBalloonProgress(Math.round(progressRef.current));
        if (progressRef.current >= 100) {
          triggerSceneSuccess();
        }
      } else if (curScene === 'roar') {
        if (nextLevel > threshold) {
          progressRef.current = Math.min(100, progressRef.current + nextLevel * dtMs * 0.16);
        } else {
          progressRef.current = Math.max(0, progressRef.current - dtMs * 0.008);
        }
        setRoarProgress(Math.round(progressRef.current));
        if (progressRef.current >= 100) {
          triggerSceneSuccess();
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, completed, triggerSceneSuccess]);

  const handleTapBlow = () => {
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current
        .resume()
        .then(() => {
          if (mountedRef.current && audioCtxRef.current) {
            setMicSuspended(audioCtxRef.current.state !== 'running');
          }
        })
        .catch(() => {});
    }
    tapBoostRef.current = 0.95;
    playBlowSparkle(0.8);
  };

  const handlePlayAgain = () => {
    scenesDoneRef.current = 0;
    setScenesDone(0);
    setCompleted(false);
    resetCurrentSceneState(scene);
    voiceStartedAtRef.current = performance.now();
    speak(activeSceneMeta.clip, true);
  };

  const litCandles = Math.max(0, CANDLE_COUNT - candlesOut);
  const candlesDimmed = scene === 'candles' && !sceneCelebrated && litCandles > 0;

  const renderSceneVisual = () => {
    if (scene === 'candles') {
      return (
        <svg
          viewBox="0 0 260 220"
          style={{ width: 'min(95cqw, 92cqh, 300px)', height: 'min(95cqw, 92cqh, 260px)' }}
        >
          <defs>
            <radialGradient id="candleHaloGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#fb923c" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="candleRoomGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fde68a" stopOpacity="0.35" />
              <stop offset="55%" stopColor="#fb923c" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Cozy twilight stars & diminishing warm candlelight glow */}
          {candlesDimmed && (
            <g>
              <circle cx="30" cy="36" r="2" fill="#fde68a" opacity="0.7" />
              <circle cx="56" cy="22" r="1.6" fill="#e0f2fe" opacity="0.65" />
              <circle cx="206" cy="24" r="2" fill="#fde68a" opacity="0.75" />
              <circle cx="228" cy="42" r="1.5" fill="#e0f2fe" opacity="0.6" />
              <ellipse
                cx="130"
                cy="96"
                rx="115"
                ry="72"
                fill="url(#candleRoomGlow)"
                opacity={litCandles / CANDLE_COUNT}
              />
            </g>
          )}

          {/* Lights back on celebration halo */}
          {sceneCelebrated && (
            <g>
              <circle cx="130" cy="115" r="106" fill="#fef08a" opacity="0.45" />
              <circle cx="130" cy="115" r="88" fill="#dcfce7" opacity="0.72" />
            </g>
          )}

          {/* Rushing wind-gust curves & sparkles when blowing */}
          {level > 0.08 && !sceneCelebrated && (
            <g opacity={Math.min(0.95, 0.35 + level * 0.65)}>
              <path
                d={`M12 68 Q${48 + level * 18} 54 ${86 + level * 30} 68`}
                fill="none"
                stroke="#7dd3fc"
                strokeWidth={3 + level * 2.5}
                strokeLinecap="round"
                strokeDasharray="14 8"
              />
              <path
                d={`M6 88 Q${54 + level * 22} 76 ${102 + level * 28} 88`}
                fill="none"
                stroke="#e0f2fe"
                strokeWidth={2.5 + level * 2}
                strokeLinecap="round"
                strokeDasharray="12 7"
              />
              <path
                d={`M20 50 Q${52 + level * 16} 40 ${82 + level * 20} 50`}
                fill="none"
                stroke="#bae6fd"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx={68 + level * 32} cy="60" r={3 + level * 2.5} fill="#fef08a" />
              <circle cx={96 + level * 38} cy="78" r={2.5 + level * 2} fill="#7dd3fc" />
              <circle cx={128 + level * 34} cy="54" r={2 + level * 2} fill="#fde047" />
            </g>
          )}

          {/* Plate */}
          <ellipse
            cx="130"
            cy="196"
            rx="95"
            ry="14"
            fill={candlesDimmed ? '#94a3b8' : '#e2e8f0'}
            stroke={candlesDimmed ? '#475569' : '#94a3b8'}
            strokeWidth="4"
          />
          {/* Cake base */}
          <rect x="52" y="132" width="156" height="62" rx="18" fill="#fbcfe8" stroke="#db2777" strokeWidth="4.5" />
          {/* Pink frosting wave */}
          <path
            d="M52 146 Q72 162 92 146 Q112 162 130 146 Q148 162 168 146 Q188 162 208 146 L208 134 Q208 124 192 124 L68 124 Q52 124 52 134 Z"
            fill="#f472b6"
            stroke="#db2777"
            strokeWidth="4"
          />
          {/* 5 Candles */}
          {[72, 101, 130, 159, 188].map((cx, i) => {
            const isOut = i < candlesOut;
            const candleColor = ['#38bdf8', '#facc15', '#4ade80', '#a78bfa', '#fb923c'][i];
            return (
              <g key={cx}>
                <rect x={cx - 6} y="82" width="12" height="44" rx="5" fill={candleColor} stroke="#0f172a" strokeWidth="3" />
                <line x1={cx} y1="82" x2={cx} y2="76" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
                {!isOut ? (
                  <g>
                    <circle
                      cx={cx}
                      cy="68"
                      r={24 + Math.min(8, level * 14)}
                      fill="url(#candleHaloGrad)"
                      opacity={Math.max(0.35, 0.9 - level * 0.35)}
                    />
                    <g
                      transform={
                        level > 0.08
                          ? `translate(${cx} 76) translate(${Math.round(level * 6)}, ${Math.round(level * 2)}) rotate(${Math.round(level * 24)}) scale(1 ${Math.max(0.65, 1 - level * 0.35).toFixed(2)}) translate(${-cx} -76)`
                          : undefined
                      }
                    >
                      <g
                        className="candle-flame-flicker"
                        style={{ animationDelay: `${i * 0.17}s` }}
                      >
                        <path
                          d={`M${cx} 54 Q${cx + 11} 70 ${cx} 80 Q${cx - 11} 70 ${cx} 54 Z`}
                          fill="#fb923c"
                        />
                        <path
                          d={`M${cx} 61 Q${cx + 6} 71 ${cx} 78 Q${cx - 6} 71 ${cx} 61 Z`}
                          fill="#fef08a"
                        />
                      </g>
                    </g>
                  </g>
                ) : (
                  <g key={`light-off-${cx}`}>
                    <circle
                      cx={cx}
                      cy="69"
                      r="10"
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="2.5"
                      className="candle-snuff-ring"
                    />
                    <circle cx={cx} cy="75" r="3.2" fill="#fb923c" className="candle-ember-cool" />
                    <path
                      d={`M${cx} 75 Q${cx - 5} 62 ${cx + 4} 48`}
                      fill="none"
                      stroke={candlesDimmed ? '#cbd5e1' : '#94a3b8'}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray="4 4"
                      className="candle-smoke-rise"
                    />
                    <circle
                      cx={cx - 2}
                      cy="67"
                      r="4"
                      fill={candlesDimmed ? '#cbd5e1' : '#94a3b8'}
                      opacity="0.7"
                      className="candle-smoke-puff"
                    />
                    <circle
                      cx={cx + 3}
                      cy="60"
                      r="3"
                      fill={candlesDimmed ? '#e2e8f0' : '#cbd5e1'}
                      opacity="0.6"
                      className="candle-smoke-puff"
                      style={{ animationDelay: '0.14s' }}
                    />
                    <circle cx={cx - 8} cy="66" r="2.2" fill="#fde047" className="candle-spark-pop" />
                    <circle
                      cx={cx + 8}
                      cy="64"
                      r="2.2"
                      fill="#7dd3fc"
                      className="candle-spark-pop"
                      style={{ animationDelay: '0.07s' }}
                    />
                    <circle
                      cx={cx}
                      cy="57"
                      r="2.5"
                      fill="#fde68a"
                      className="candle-spark-pop"
                      style={{ animationDelay: '0.12s' }}
                    />
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      );
    }

    if (scene === 'pinwheel') {
      const petals = [
        { rot: 0, fill: '#f43f5e' },
        { rot: 60, fill: '#f97316' },
        { rot: 120, fill: '#facc15' },
        { rot: 180, fill: '#22c55e' },
        { rot: 240, fill: '#38bdf8' },
        { rot: 300, fill: '#a855f7' },
      ];
      return (
        <svg
          viewBox="0 0 240 240"
          style={{ width: 'min(95cqw, 92cqh, 280px)', height: 'min(95cqw, 92cqh, 260px)' }}
        >
          {/* Stick */}
          <rect x="114" y="108" width="12" height="118" rx="6" fill="#d97706" stroke="#78350f" strokeWidth="3.5" />
          {/* Swirling wind streams & floating dandelion wishes */}
          {level > 0.08 && (
            <g opacity={Math.min(0.95, 0.4 + level * 0.6)}>
              <path
                d={`M18 100 Q60 ${74 - level * 14} 102 98`}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={3 + level * 2}
                strokeLinecap="round"
                strokeDasharray="12 6"
              />
              <path
                d={`M136 112 Q180 ${136 + level * 12} 222 104`}
                fill="none"
                stroke="#f472b6"
                strokeWidth={2.5 + level * 2}
                strokeLinecap="round"
                strokeDasharray="10 6"
              />
              <circle cx="190" cy={72 - level * 24} r={4.5 + level * 2} fill="#ffffff" stroke="#38bdf8" strokeWidth="2" />
              <circle cx="48" cy={88 - level * 32} r={4 + level * 2.5} fill="#fef08a" stroke="#f59e0b" strokeWidth="2" />
              <circle cx="206" cy={52 - level * 18} r={3.5 + level * 1.5} fill="#a78bfa" />
              <circle cx="38" cy={52 - level * 16} r={3.5 + level * 1.5} fill="#4ade80" />
            </g>
          )}
          {/* Spinning pinwheel blades */}
          <g transform={`rotate(${pinwheelDeg} 120 105)`}>
            {petals.map((pt) => (
              <g key={pt.rot} transform={`rotate(${pt.rot} 120 105)`}>
                <path
                  d="M120 105 Q150 40 176 74 Q162 106 120 105 Z"
                  fill={pt.fill}
                  stroke="#ffffff"
                  strokeWidth="3.5"
                />
              </g>
            ))}
            <circle cx="120" cy="105" r="14" fill="#fef08a" stroke="#ca8a04" strokeWidth="4" />
          </g>
        </svg>
      );
    }

    if (scene === 'balloon') {
      const scale = 0.62 + (balloonProgress / 100) * 0.58;
      const liftY = sceneCelebrated ? -22 : 0;
      return (
        <svg
          viewBox="0 0 240 240"
          style={{ width: 'min(95cqw, 92cqh, 280px)', height: 'min(95cqw, 92cqh, 260px)' }}
        >
          <defs>
            <radialGradient id="balloonBoostGlow" cx="50%" cy="45%" r="50%">
              <stop offset="0%" stopColor="#fde047" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#f472b6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
            </radialGradient>
          </defs>
          {level > 0.08 && (
            <g opacity={Math.min(1, 0.35 + level * 0.65)}>
              <circle cx="120" cy="108" r={72 + level * 36} fill="url(#balloonBoostGlow)" />
              <path
                d={`M120 228 Q${114 - level * 8} 204 120 178`}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={3 + level * 2}
                strokeLinecap="round"
                strokeDasharray="8 6"
              />
              <circle cx="52" cy={112 - level * 24} r={3.5 + level * 2} fill="#fde047" />
              <circle cx="188" cy={104 - level * 28} r={3.5 + level * 2} fill="#7dd3fc" />
              <circle cx="72" cy={56 - level * 18} r={3 + level * 1.5} fill="#f9a8d4" />
              <circle cx="168" cy={60 - level * 20} r={3 + level * 1.5} fill="#fde047" />
            </g>
          )}
          <g transform={`translate(0, ${liftY}) translate(120 120) scale(${scale}) translate(-120 -120)`}>
            <path d="M120 176 Q110 202 124 226" fill="none" stroke="#94a3b8" strokeWidth="4.5" strokeLinecap="round" />
            <polygon points="112,176 128,176 120,164" fill="#db2777" />
            <ellipse cx="120" cy="102" rx="64" ry="70" fill="#ec4899" stroke="#be185d" strokeWidth="5" />
            <ellipse cx="96" cy="74" rx="14" ry="24" transform="rotate(-20 96 74)" fill="#ffffff" opacity="0.4" />
            <circle cx="102" cy="102" r="6" fill="#1e293b" />
            <circle cx="138" cy="102" r="6" fill="#1e293b" />
            <path d="M106 118 Q120 132 134 118" fill="none" stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </svg>
      );
    }

    // 'roar'
    const roarScale = 0.92 + level * 0.28;
    return (
      <svg
        viewBox="0 0 240 220"
        style={{ width: 'min(95cqw, 92cqh, 280px)', height: 'min(95cqw, 92cqh, 250px)' }}
      >
        {/* Multi-ring fiery sound waves & sparks when roaring */}
        {level > 0.12 && (
          <g opacity={Math.min(1, 0.4 + level * 0.6)}>
            <circle cx="120" cy="110" r={68 + level * 22} fill="none" stroke="#ef4444" strokeWidth={4 + level * 2} opacity="0.72" />
            <circle cx="120" cy="110" r={82 + level * 28} fill="none" stroke="#fb923c" strokeWidth="4" opacity="0.65" />
            <circle cx="120" cy="110" r={96 + level * 34} fill="none" stroke="#facc15" strokeWidth="3.5" opacity="0.55" />
            <circle cx={42 - level * 14} cy="72" r={4 + level * 2.5} fill="#fb923c" />
            <circle cx={198 + level * 14} cy="72" r={4 + level * 2.5} fill="#facc15" />
            <circle cx={38 - level * 12} cy="152" r={3.5 + level * 2} fill="#ef4444" />
            <circle cx={202 + level * 12} cy="152" r={3.5 + level * 2} fill="#fb923c" />
          </g>
        )}
        <g transform={`translate(120 110) scale(${roarScale}) translate(-120 -110)`}>
          {/* Cute lion mane */}
          <circle cx="120" cy="110" r="64" fill="#f97316" stroke="#c2410c" strokeWidth="5" />
          {/* Ears */}
          <circle cx="72" cy="64" r="16" fill="#fbbf24" stroke="#b45309" strokeWidth="4" />
          <circle cx="168" cy="64" r="16" fill="#fbbf24" stroke="#b45309" strokeWidth="4" />
          {/* Face */}
          <circle cx="120" cy="114" r="46" fill="#fde047" stroke="#b45309" strokeWidth="4" />
          <circle cx="102" cy="102" r="6" fill="#1e293b" />
          <circle cx="138" cy="102" r="6" fill="#1e293b" />
          <polygon points="112,114 128,114 120,122" fill="#9a3412" />
          {level > 0.16 || sceneCelebrated ? (
            <ellipse cx="120" cy="136" rx="16" ry="15" fill="#fb7185" stroke="#1e293b" strokeWidth="3.5" />
          ) : (
            <path d="M106 132 Q120 142 134 132" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          )}
        </g>
      </svg>
    );
  };

  const scenePct =
    scene === 'candles'
      ? Math.round((candlesOut / CANDLE_COUNT) * 100)
      : scene === 'pinwheel'
        ? windProgress
        : scene === 'balloon'
          ? balloonProgress
          : roarProgress;

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-2.5 sm:px-5 py-1.5 sm:py-3 gap-1.5 overflow-hidden">
      {/* Top Scene Selector + Replay Voice */}
      <div className="w-full flex items-center justify-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex flex-nowrap items-center justify-center gap-1 sm:gap-2 bg-white/90 rounded-2xl sm:rounded-3xl p-1 sm:p-1.5 border-2 sm:border-4 border-sky-200 shadow-sm overflow-x-auto max-w-full">
          {SCENES.map((s) => {
            const active = scene === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectScene(s.id)}
                className={`kid-btn flex items-center gap-1 rounded-xl sm:rounded-2xl px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-black text-xs sm:text-base border-2 cursor-pointer transition-all shrink-0 ${
                  active
                    ? 'bg-sky-500 text-white border-sky-600 scale-105'
                    : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                }`}
              >
                <span className="text-lg sm:text-2xl leading-none">{s.emoji}</span>
                <span className="hidden sm:inline">{tUi(s.labelKey, lang)}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            voiceStartedAtRef.current = performance.now();
            speak(activeSceneMeta.clip, true);
          }}
          className="kid-btn flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer shrink-0"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>

      {/* Progress & Privacy Badge */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 bg-white/90 rounded-full px-3 py-1 border-2 border-amber-300 shadow-sm">
          {Array.from({ length: SCENES_FOR_ROUND_COMPLETE }).map((_, i) => (
            <span
              key={i}
              className={`h-3 rounded-full transition-all ${
                i < scenesDone ? 'w-6 bg-amber-400' : 'w-3 bg-amber-200'
              }`}
            />
          ))}
          <span className="font-black text-xs sm:text-sm text-amber-950 ml-1">
            ⭐ {scenesDone}/{SCENES_FOR_ROUND_COMPLETE}
          </span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border-2 border-emerald-300 px-2.5 py-0.5 text-[11px] sm:text-xs font-extrabold text-emerald-800 shadow-sm">
          <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
          <span>{tUi('micPrivacyBadge', lang)}</span>
        </div>
      </div>

      {/* Main Interactive Blow & Sound Stage */}
      <div
        className={`flex-1 min-h-0 w-full flex flex-col items-center justify-between rounded-[2rem] border-4 shadow-lg p-2.5 sm:p-4 gap-1.5 transition-colors duration-700 ${
          candlesDimmed
            ? 'bg-gradient-to-b from-indigo-950 via-slate-900 to-indigo-950 border-indigo-700'
            : 'bg-white/90 border-sky-200'
        }`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <MascotSvg
            id={mascot}
            mood={sceneCelebrated ? 'cheer' : level > 0.2 ? 'happy' : 'idle'}
            size={56}
            className="w-11 h-11 sm:w-14 sm:h-14"
          />
          <span
            className={`text-base sm:text-2xl font-black transition-colors duration-500 ${
              candlesDimmed ? 'text-amber-100' : 'text-sky-950'
            }`}
          >
            {tVoice(activeSceneMeta.clip, lang)}
          </span>
        </div>

        {/* Fluid Scene SVG */}
        <div
          className="flex-1 min-h-0 w-full flex items-center justify-center"
          style={{ containerType: 'size' }}
        >
          {renderSceneVisual()}
        </div>

        {/* Live Volume Meter & Scene Goal Progress */}
        <div className="w-full max-w-md flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-lg">🐭</span>
            <div
              className={`relative flex-1 h-4 rounded-full border-2 overflow-hidden p-0.5 transition-all duration-150 ${
                level > SCENE_THRESHOLDS[scene]
                  ? 'bg-amber-50 border-orange-400 shadow-[0_0_12px_rgba(251,146,60,0.65)]'
                  : candlesDimmed
                    ? 'bg-slate-800/80 border-indigo-700'
                    : 'bg-slate-100 border-slate-200'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-75 ${
                  level > SCENE_THRESHOLDS[scene]
                    ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-500'
                    : 'bg-sky-400'
                }`}
                style={{ width: `${Math.round(level * 100)}%` }}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 bottom-0 w-0.5 ${
                  candlesDimmed ? 'bg-amber-400/90' : 'bg-amber-600/75'
                }`}
                style={{ left: `${Math.round(SCENE_THRESHOLDS[scene] * 100)}%` }}
              />
            </div>
            <span
              className={`text-lg transition-transform duration-150 ${
                level > SCENE_THRESHOLDS[scene] ? 'scale-125 animate-pulse' : ''
              }`}
            >
              {level > SCENE_THRESHOLDS[scene] ? (scene === 'roar' ? '🔥' : '💨') : '🦁'}
            </span>
          </div>

          <div
            className={`w-full h-4 rounded-full border-2 overflow-hidden p-0.5 transition-all duration-150 ${
              level > SCENE_THRESHOLDS[scene]
                ? 'border-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.55)] bg-amber-50/70'
                : candlesDimmed
                  ? 'bg-indigo-900/70 border-indigo-700'
                  : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                level > SCENE_THRESHOLDS[scene]
                  ? 'bg-gradient-to-r from-emerald-400 via-yellow-400 to-orange-400'
                  : 'bg-gradient-to-r from-emerald-400 to-teal-500'
              }`}
              style={{ width: `${sceneCelebrated ? 100 : scenePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Mic Status, Sensitivity Toggle & Action Button */}
      <div className="w-full max-w-lg flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 pb-1">
        {micError ? (
          <button
            type="button"
            onClick={() => {
              playPop(2);
              setMicRetryKey((k) => k + 1);
            }}
            className="kid-btn flex items-center gap-1 rounded-2xl bg-slate-100 border-2 border-slate-300 text-slate-700 font-black text-xs px-2.5 py-2 cursor-pointer shrink-0"
          >
            <MicOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <RefreshCw className="w-3 h-3 shrink-0" />
            <span>{tUi(micNeedsHttps ? 'micHttpsHint' : 'retryMicBtn', lang)}</span>
          </button>
        ) : micReady && micSuspended ? (
          <button
            type="button"
            onClick={() => {
              audioCtxRef.current
                ?.resume()
                .then(() => {
                  if (mountedRef.current && audioCtxRef.current) {
                    setMicSuspended(audioCtxRef.current.state !== 'running');
                  }
                })
                .catch(() => {});
            }}
            className="kid-btn flex items-center gap-1 rounded-2xl bg-amber-100 border-2 border-amber-400 text-amber-950 font-black text-xs px-2.5 py-2 cursor-pointer shrink-0 animate-pulse"
          >
            <Mic className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{tUi('micWakeBtn', lang)}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1 rounded-2xl bg-white/90 border-2 border-sky-200 px-2.5 py-2 text-xs font-black text-sky-800 shrink-0">
            <Mic className={`w-3.5 h-3.5 shrink-0 ${micReady ? 'text-emerald-500 animate-pulse' : 'text-slate-400'}`} />
            <span>{micReady ? tUi('micListeningLabel', lang) : tUi('micStartingLabel', lang)}</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            playPop(1);
            setSensitivity((prev) => {
              const idx = SENSITIVITY_ORDER.indexOf(prev);
              return SENSITIVITY_ORDER[(idx + 1) % SENSITIVITY_ORDER.length];
            });
          }}
          className="kid-btn rounded-2xl bg-white/90 border-2 border-sky-200 text-sky-900 font-black text-xs px-2.5 py-2 cursor-pointer shrink-0"
        >
          {tUi(SENSITIVITY_PRESETS[sensitivity].labelKey, lang)}
        </button>

        {sceneCelebrated ? (
          <button
            type="button"
            onClick={() => {
              playPop(2);
              resetCurrentSceneState(scene);
            }}
            className="kid-btn flex-1 min-w-0 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-400 hover:brightness-105 text-emerald-950 font-black text-sm sm:text-base py-2.5 px-3 sm:px-4 border-4 border-emerald-500 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="truncate">{tUi('resetSceneBtn', lang)}</span>
          </button>
        ) : (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              handleTapBlow();
            }}
            className="kid-btn flex-1 min-w-0 flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-400 to-cyan-500 hover:brightness-105 text-white font-black text-sm sm:text-lg py-2.5 px-3 sm:px-4 border-4 border-sky-600 cursor-pointer"
          >
            <Wind className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="truncate">{tUi('tapBlowBtn', lang)}</span>
          </button>
        )}
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={SCENES_FOR_ROUND_COMPLETE}
          title={tUi('magicBlowCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
