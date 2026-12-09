import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { Music, Star, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { FrameMapper } from '../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../components/FullCameraCanvasStage';
import { playNote, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';
import { SimpleLandmark, createHandLandmarker } from '../vision/mediapipeLoader';
import { getArObjectOpacity } from '../storage/arOpacityStore';

interface AirXylophoneGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface BellNote {
  id: number;
  label: string;
  freq: number;
  color: string;
}

interface BellBurst {
  x: number;
  y: number;
  color: string;
  ageMs: number;
}

const BELLS: BellNote[] = [
  { id: 0, label: 'Do', freq: 523.25, color: '#ef4444' },
  { id: 1, label: 'Re', freq: 587.33, color: '#f97316' },
  { id: 2, label: 'Mi', freq: 659.25, color: '#facc15' },
  { id: 3, label: 'Fa', freq: 698.46, color: '#22c55e' },
  { id: 4, label: 'Sol', freq: 783.99, color: '#38bdf8' },
  { id: 5, label: 'La', freq: 880.0, color: '#a855f7' },
];

// "Twinkle Twinkle Little Star" opening 7 notes: C C G G A A G
const TWINKLE_SEQUENCE = [0, 0, 4, 4, 5, 5, 4];
const BELL_COOLDOWN_MS = 420;
const HAND_TRIGGER_LANDMARKS = [8, 12, 9];

export const AirXylophoneGame: React.FC<AirXylophoneGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [mode, setMode] = useState<'song' | 'free'>('song');
  const [songStep, setSongStep] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [handsVisible, setHandsVisible] = useState(false);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const handPointsRef = useRef<{ x: number; y: number; updatedAt: number }[]>([]);
  const handsVisibleRef = useRef(false);
  const bellCooldownsRef = useRef<number[]>(new Array(BELLS.length).fill(0));
  const bellPulseRef = useRef<number[]>(new Array(BELLS.length).fill(0));
  const burstsRef = useRef<BellBurst[]>([]);
  const canvasSizeRef = useRef({ w: 640, h: 480 });
  const modeRef = useRef<'song' | 'free'>('song');
  const songStepRef = useRef(0);
  const completedRef = useRef(false);
  const completeTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    mountedRef.current = true;
    speak('xylophone_intro', true);
    return () => {
      mountedRef.current = false;
      if (completeTimerRef.current !== null) window.clearTimeout(completeTimerRef.current);
    };
  }, [speak]);

  useEffect(() => {
    let cancelled = false;
    setModelStatus('loading');

    createHandLandmarker()
      .then((lm) => {
        if (cancelled) {
          lm.close();
          return;
        }
        handLandmarkerRef.current = lm;
        setModelStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setModelStatus('error');
      });

    return () => {
      cancelled = true;
      if (handLandmarkerRef.current) {
        handLandmarkerRef.current.close();
        handLandmarkerRef.current = null;
      }
    };
  }, [modelRetryKey]);

  const getBellLayout = (width: number, height: number) => {
    const paddingX = Math.max(24, width * 0.08);
    const usableW = Math.max(120, width - paddingX * 2);
    const stepX = usableW / (BELLS.length - 1);
    const r = Math.min(34, Math.max(20, stepX * 0.38));
    const baseY = Math.max(r + 56, height * 0.25);

    return BELLS.map((bell, idx) => ({
      ...bell,
      x: paddingX + idx * stepX,
      y: baseY + (idx % 2 === 0 ? 0 : 14),
      r,
    }));
  };

  const triggerBell = useCallback(
    (bellIdx: number, x: number, y: number) => {
      const now = performance.now();
      if (now < bellCooldownsRef.current[bellIdx]) return;

      bellCooldownsRef.current[bellIdx] = now + BELL_COOLDOWN_MS;
      bellPulseRef.current[bellIdx] = 1;
      const bell = BELLS[bellIdx];
      playNote(bell.freq, 0.48);
      burstsRef.current.push({ x, y, color: bell.color, ageMs: 0 });

      if (modeRef.current === 'song' && !completedRef.current) {
        const expectedBell = TWINKLE_SEQUENCE[songStepRef.current];
        if (bellIdx === expectedBell) {
          const nextStep = songStepRef.current + 1;
          songStepRef.current = nextStep;
          setSongStep(nextStep);

          if ([1, 2, 4, 5, 6].includes(nextStep)) {
            onEarnStar();
          }

          if (nextStep >= TWINKLE_SEQUENCE.length) {
            completedRef.current = true;
            playSuccessChime();
            confetti({ particleCount: 65, spread: 75, origin: { y: 0.45 } });
            playRandomPraise(langRef.current);
            if (completeTimerRef.current !== null) {
              window.clearTimeout(completeTimerRef.current);
            }
            completeTimerRef.current = window.setTimeout(() => {
              completeTimerRef.current = null;
              if (mountedRef.current) setCompleted(true);
            }, 950);
          }
        }
      }
    },
    [onEarnStar],
  );

  const handleDetectFrame = useCallback(
    (video: HTMLVideoElement, timestampMs: number, mapper: FrameMapper) => {
      const landmarker = handLandmarkerRef.current;
      if (!landmarker) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const hands = (result.landmarks ?? []) as SimpleLandmark[][];
      const now = performance.now();
      const pts: { x: number; y: number; updatedAt: number }[] = [];

      for (const hand of hands) {
        for (const idx of HAND_TRIGGER_LANDMARKS) {
          const lm = hand[idx];
          if (!lm) continue;
          const mapped = mapper.toCanvas(lm);
          pts.push({ x: mapped.x, y: mapped.y, updatedAt: now });
        }
      }

      handPointsRef.current = pts;
      const visibleNow = pts.length > 0;
      if (visibleNow !== handsVisibleRef.current) {
        handsVisibleRef.current = visibleNow;
        setHandsVisible(visibleNow);
      }

      const { w, h } = canvasSizeRef.current;
      const bells = getBellLayout(w, h);
      for (const pt of pts) {
        for (const bell of bells) {
          if (Math.hypot(pt.x - bell.x, pt.y - bell.y) <= bell.r + 18) {
            triggerBell(bell.id, bell.x, bell.y);
          }
        }
      }
    },
    [triggerBell],
  );

  const handleRenderFrame = useCallback(
    (deltaMs: number, ctx: CanvasRenderingContext2D, width: number, height: number) => {
      canvasSizeRef.current = { w: width, h: height };
      const bells = getBellLayout(width, height);
      const targetBellId =
        modeRef.current === 'song' && !completedRef.current
          ? TWINKLE_SEQUENCE[songStepRef.current]
          : -1;
      const now = performance.now();
      const pulsePhase = 0.5 + 0.5 * Math.sin(now / 170);

      // Draw rainbow xylophone bells across top band
      for (const bell of bells) {
        const hitPulse = bellPulseRef.current[bell.id];
        if (hitPulse > 0) {
          bellPulseRef.current[bell.id] = Math.max(0, hitPulse - deltaMs * 0.004);
        }

        const isTarget = bell.id === targetBellId;
        const r = bell.r * (1 + hitPulse * 0.25 + (isTarget ? pulsePhase * 0.14 : 0));

        const op = getArObjectOpacity();
        ctx.save();
        if (isTarget) {
          ctx.globalAlpha = Math.min(1, 0.95 * op + 0.1);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(bell.x, bell.y, r + 9, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.globalAlpha = 0.86 * op;
        ctx.fillStyle = bell.color;
        ctx.beginPath();
        ctx.arc(bell.x, bell.y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = Math.min(1, 0.95 * op + 0.12);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.round(bell.r * 0.68)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bell.label, bell.x, bell.y + 1);

        if (isTarget) {
          ctx.font = '20px sans-serif';
          ctx.fillText('⭐', bell.x, bell.y + r + 16);
        }
        ctx.restore();
      }

      const op = getArObjectOpacity();

      // Note ring bursts
      const nextBursts: BellBurst[] = [];
      for (const b of burstsRef.current) {
        b.ageMs += deltaMs;
        if (b.ageMs >= 420) continue;
        nextBursts.push(b);
        const p = b.ageMs / 420;
        ctx.save();
        ctx.globalAlpha = (1 - p) * op;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 26 + p * 40, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      burstsRef.current = nextBursts;

      // Active hand cursors
      const activeHands = handPointsRef.current.filter((pt) => now - pt.updatedAt < 280);
      for (const pt of activeHands) {
        ctx.save();
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.9 * op).toFixed(2)})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, 0.95 * op + 0.05).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    },
    [],
  );

  const handleCanvasPointerDown = useCallback(
    (x: number, y: number, width: number, height: number) => {
      const bells = getBellLayout(width, height);
      for (const bell of bells) {
        if (Math.hypot(x - bell.x, y - bell.y) <= bell.r + 16) {
          bellCooldownsRef.current[bell.id] = 0; // Allow rapid intentional taps
          triggerBell(bell.id, bell.x, bell.y);
          break;
        }
      }
    },
    [triggerBell],
  );

  const handleResetSong = () => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    songStepRef.current = 0;
    completedRef.current = false;
    setSongStep(0);
    setCompleted(false);
  };

  return (
    <>
      <FullCameraCanvasStage
        accentBorderClass="border-violet-300"
        headerLeft={
          <div className="flex items-center gap-1 bg-white/95 p-1 rounded-2xl border-2 border-violet-200 shadow-sm">
            <button
              type="button"
              onClick={() => {
                playPop(2);
                handleResetSong();
                setMode('song');
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-black text-xs sm:text-sm cursor-pointer transition-all ${
                mode === 'song' ? 'bg-amber-400 text-amber-950 shadow' : 'text-slate-700'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>{tUi('xyloSongMode', lang)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playPop(1);
                setMode('free');
                completedRef.current = false;
                setCompleted(false);
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-black text-xs sm:text-sm cursor-pointer transition-all ${
                mode === 'free' ? 'bg-violet-500 text-white shadow' : 'text-slate-700'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>{tUi('xyloFreeMode', lang)}</span>
            </button>
          </div>
        }
        headerRight={
          <div className="flex items-center gap-1.5">
            {mode === 'song' && (
              <div className="hidden xs:flex items-center gap-1 bg-white/90 rounded-full px-2.5 py-1 border-2 border-amber-300 shadow-sm">
                {TWINKLE_SEQUENCE.map((_, i) => (
                  <span
                    key={i}
                    className={`w-2.5 h-2.5 rounded-full ${
                      i < songStep ? 'bg-amber-400' : 'bg-amber-100 border border-amber-300'
                    }`}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => speak('xylophone_intro', true)}
              className="kid-btn flex items-center justify-center w-9 h-9 rounded-full bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer"
              aria-label="Replay instructions"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        }
        statusBanner={
          modelStatus === 'ready' && !handsVisible ? (
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1 font-black text-xs sm:text-sm shadow">
              <span>🎵</span>
              <span>{tUi('reachBellHint', lang)}</span>
            </div>
          ) : null
        }
        modelStatus={modelStatus}
        onRetryModel={() => setModelRetryKey((k) => k + 1)}
        paused={paused || completed}
        onDetectFrame={handleDetectFrame}
        onRenderFrame={handleRenderFrame}
        onCanvasPointerDown={handleCanvasPointerDown}
      />

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={5}
          title={tUi('xyloCompleteTitle', lang)}
          onPlayAgain={handleResetSong}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
