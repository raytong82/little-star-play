import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { FrameMapper } from '../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../components/FullCameraCanvasStage';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';
import { SimpleLandmark, createHandLandmarker } from '../vision/mediapipeLoader';
import { getArObjectOpacity } from '../storage/arOpacityStore';

interface AirBubblesGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface FloatingBubble {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  swayPhase: number;
  color: string;
  isStar: boolean;
}

interface PopSparkle {
  x: number;
  y: number;
  color: string;
  ageMs: number;
  maxAgeMs: number;
}

interface HandPoint {
  x: number;
  y: number;
  updatedAt: number;
}

const TARGET_POPS = 15;
const BUBBLE_COLORS = ['#f472b6', '#38bdf8', '#facc15', '#4ade80', '#a78bfa', '#fb923c'];
const TOUCH_LANDMARKS = [4, 8, 12, 9];

export const AirBubblesGame: React.FC<AirBubblesGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [pops, setPops] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [handsVisible, setHandsVisible] = useState(false);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const bubblesRef = useRef<FloatingBubble[]>([]);
  const sparklesRef = useRef<PopSparkle[]>([]);
  const handPointsRef = useRef<HandPoint[]>([]);
  const handsVisibleRef = useRef(false);
  const nextBubbleIdRef = useRef(1);
  const spawnAccumRef = useRef(0);
  const popsRef = useRef(0);
  const completedRef = useRef(false);
  const completeTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    speak('airbubbles_intro', true);
    return () => {
      mountedRef.current = false;
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
      }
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

  const registerPop = useCallback(
    (x: number, y: number, color: string) => {
      if (completedRef.current) return;

      sparklesRef.current.push({ x, y, color, ageMs: 0, maxAgeMs: 420 });
      const next = popsRef.current + 1;
      popsRef.current = next;
      setPops(next);
      playPop(next % 6);

      if (next % 3 === 0) {
        onEarnStar();
        playSuccessChime();
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.65 } });
        playRandomPraise(langRef.current);
      }

      if (next >= TARGET_POPS) {
        completedRef.current = true;
        if (completeTimerRef.current !== null) {
          window.clearTimeout(completeTimerRef.current);
        }
        completeTimerRef.current = window.setTimeout(() => {
          completeTimerRef.current = null;
          if (mountedRef.current) {
            setCompleted(true);
          }
        }, 650);
      }
    },
    [onEarnStar],
  );

  const handleDetectFrame = useCallback(
    (video: HTMLVideoElement, timestampMs: number, mapper: FrameMapper) => {
      const landmarker = handLandmarkerRef.current;
      if (!landmarker || completedRef.current) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const hands = (result.landmarks ?? []) as SimpleLandmark[][];
      const now = performance.now();
      const pts: HandPoint[] = [];

      for (const hand of hands) {
        for (const idx of TOUCH_LANDMARKS) {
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
    },
    [],
  );

  const handleRenderFrame = useCallback(
    (deltaMs: number, ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const dt = deltaMs / 1000;
      const now = performance.now();
      const activeHands = handPointsRef.current.filter((p) => now - p.updatedAt < 280);

      if (!completedRef.current) {
        spawnAccumRef.current += deltaMs;
        if (bubblesRef.current.length < 7 && spawnAccumRef.current >= 520) {
          spawnAccumRef.current = 0;
          const r = 30 + Math.random() * 14;
          bubblesRef.current.push({
            id: nextBubbleIdRef.current++,
            x: r + 12 + Math.random() * Math.max(40, width - (r + 12) * 2),
            y: height + r + 10,
            r,
            vy: 65 + Math.random() * 50,
            swayPhase: Math.random() * Math.PI * 2,
            color: BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)],
            isStar: Math.random() < 0.25,
          });
        }
      }

      // Move bubbles & test air-hand intersections
      const keptBubbles: FloatingBubble[] = [];
      for (const b of bubblesRef.current) {
        b.y -= b.vy * dt;
        b.swayPhase += dt * 2.4;
        const drawX = Math.max(b.r, Math.min(width - b.r, b.x + Math.sin(b.swayPhase) * 14));

        if (b.y < -b.r - 20) continue;

        let popped = false;
        if (!completedRef.current) {
          for (const hp of activeHands) {
            if (Math.hypot(hp.x - drawX, hp.y - b.y) <= b.r + 22) {
              popped = true;
              registerPop(drawX, b.y, b.color);
              break;
            }
          }
        }

        if (!popped) {
          keptBubbles.push(b);

          // Render glossy bubble
          const op = getArObjectOpacity();
          ctx.save();
          ctx.globalAlpha = 0.76 * op;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(drawX, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = Math.min(1, 0.95 * op + 0.12);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Specular shine
          ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * op).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(drawX - b.r * 0.34, b.y - b.r * 0.34, b.r * 0.22, 0, Math.PI * 2);
          ctx.fill();

          if (b.isStar) {
            ctx.globalAlpha = op;
            ctx.font = `${Math.round(b.r * 0.8)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⭐', drawX, b.y + 2);
          }
          ctx.restore();
        }
      }
      bubblesRef.current = keptBubbles;

      const op = getArObjectOpacity();

      // Render pop sparkle rings
      const nextSparkles: PopSparkle[] = [];
      for (const sp of sparklesRef.current) {
        sp.ageMs += deltaMs;
        if (sp.ageMs >= sp.maxAgeMs) continue;
        nextSparkles.push(sp);

        const p = sp.ageMs / sp.maxAgeMs;
        const ringR = 16 + p * 44;
        ctx.save();
        ctx.globalAlpha = (1 - p) * op;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI * 2 * k) / 6 + p * 1.2;
          const sx = sp.x + Math.cos(ang) * ringR;
          const sy = sp.y + Math.sin(ang) * ringR;
          ctx.fillStyle = k % 2 === 0 ? '#facc15' : sp.color;
          ctx.beginPath();
          ctx.arc(sx, sy, 5 * (1 - p) + 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      sparklesRef.current = nextSparkles;

      // Render glowing magic halos on active fingertips
      for (const hp of activeHands) {
        ctx.save();
        ctx.fillStyle = `rgba(250, 204, 21, ${(0.82 * op).toFixed(2)})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, 0.9 * op + 0.1).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    },
    [registerPop],
  );

  const handleCanvasPointerDown = useCallback(
    (x: number, y: number) => {
      if (completedRef.current) return;
      for (let i = bubblesRef.current.length - 1; i >= 0; i--) {
        const b = bubblesRef.current[i];
        const drawX = b.x + Math.sin(b.swayPhase) * 14;
        if (Math.hypot(x - drawX, y - b.y) <= b.r + 16) {
          bubblesRef.current.splice(i, 1);
          registerPop(drawX, b.y, b.color);
          break;
        }
      }
    },
    [registerPop],
  );

  const handlePlayAgain = () => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    bubblesRef.current = [];
    sparklesRef.current = [];
    popsRef.current = 0;
    completedRef.current = false;
    spawnAccumRef.current = 0;
    setPops(0);
    setCompleted(false);
    speak('airbubbles_intro', true);
  };

  return (
    <>
      <FullCameraCanvasStage
        accentBorderClass="border-fuchsia-300"
        headerLeft={
          <div className="flex items-center gap-1.5 sm:gap-2 bg-white/90 rounded-full px-3 py-1 border-2 border-fuchsia-300 shadow-sm">
            <span className="text-base sm:text-xl">🫧</span>
            <div className="flex items-center gap-0.5 sm:gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 sm:h-3 rounded-full transition-all ${
                    pops >= (i + 1) * 3 ? 'w-4 bg-amber-400' : 'w-2.5 bg-fuchsia-200'
                  }`}
                />
              ))}
            </div>
            <span className="font-black text-xs sm:text-base text-fuchsia-950 ml-1">
              {pops}/{TARGET_POPS}
            </span>
          </div>
        }
        headerRight={
          <button
            type="button"
            onClick={() => speak('airbubbles_intro', true)}
            className="kid-btn flex items-center gap-1.5 rounded-full bg-amber-300 border-2 border-amber-400 text-amber-950 font-black text-xs sm:text-sm px-3 py-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden sm:inline">{tVoice('airbubbles_intro', lang)}</span>
          </button>
        }
        statusBanner={
          modelStatus === 'ready' && !handsVisible ? (
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1 font-black text-xs sm:text-sm shadow">
              <span>👋</span>
              <span>{tUi('waveHandHint', lang)}</span>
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
          title={tUi('airBubblesCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
