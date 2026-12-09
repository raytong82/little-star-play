import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { FrameMapper } from '../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../components/FullCameraCanvasStage';
import { playChomp, playSuccessChime } from '../audio/sfx';
import { playVoice } from '../audio/audioManager';
import { SimpleLandmark, createFaceLandmarker } from '../vision/mediapipeLoader';
import { BlendshapeCategory, getMouthMetrics } from '../vision/faceMatcher';

interface FeedMascotGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface FloatingSnack {
  id: number;
  emoji: string;
  x: number;
  y: number;
  phase: number;
  speed: number;
  zappedToMouth?: boolean;
}

interface CrumbBurst {
  x: number;
  y: number;
  emoji: string;
  ageMs: number;
}

const SNACKS = ['🍎', '🍌', '🍓', '🥕', '🍉', '🍇', '🥦', '🍑'];
const TARGET_EATEN = 8;

export const FeedMascotGame: React.FC<FeedMascotGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [eaten, setEaten] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [faceVisible, setFaceVisible] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const mouthStateRef = useRef({
    x: 320,
    y: 260,
    radius: 50,
    visible: false,
    isOpen: false,
    updatedAt: 0,
  });
  const snacksRef = useRef<FloatingSnack[]>([]);
  const burstsRef = useRef<CrumbBurst[]>([]);
  const nextSnackIdRef = useRef(1);
  const spawnAccumRef = useRef(0);
  const eatenRef = useRef(0);
  const completedRef = useRef(false);
  const faceVisibleRef = useRef(false);
  const mouthOpenRef = useRef(false);
  const completeTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    speak('feed_intro', true);
    return () => {
      mountedRef.current = false;
      if (completeTimerRef.current !== null) window.clearTimeout(completeTimerRef.current);
    };
  }, [speak]);

  useEffect(() => {
    let cancelled = false;
    setModelStatus('loading');

    createFaceLandmarker()
      .then((lm) => {
        if (cancelled) {
          lm.close();
          return;
        }
        faceLandmarkerRef.current = lm;
        setModelStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setModelStatus('error');
      });

    return () => {
      cancelled = true;
      if (faceLandmarkerRef.current) {
        faceLandmarkerRef.current.close();
        faceLandmarkerRef.current = null;
      }
    };
  }, [modelRetryKey]);

  const registerChomp = useCallback(
    (x: number, y: number, emoji: string) => {
      if (completedRef.current) return;
      playChomp();
      burstsRef.current.push({ x, y, emoji, ageMs: 0 });

      const next = eatenRef.current + 1;
      eatenRef.current = next;
      setEaten(next);

      if (next % 2 === 0) {
        onEarnStar();
        playSuccessChime();
        confetti({ particleCount: 38, spread: 60, origin: { y: 0.6 } });
      }

      if (next >= TARGET_EATEN) {
        completedRef.current = true;
        playVoice('feed_complete', langRef.current);
        if (completeTimerRef.current !== null) window.clearTimeout(completeTimerRef.current);
        completeTimerRef.current = window.setTimeout(() => {
          completeTimerRef.current = null;
          if (mountedRef.current) setCompleted(true);
        }, 1250);
      }
    },
    [onEarnStar],
  );

  const handleDetectFrame = useCallback(
    (video: HTMLVideoElement, timestampMs: number, mapper: FrameMapper) => {
      const landmarker = faceLandmarkerRef.current;
      if (!landmarker || completedRef.current) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const landmarks = result.faceLandmarks?.[0] as SimpleLandmark[] | undefined;
      const categories = result.faceBlendshapes?.[0]?.categories as BlendshapeCategory[] | undefined;
      const metrics = getMouthMetrics(landmarks, categories, mapper.aspect);
      const now = performance.now();

      if (metrics.faceVisible) {
        const mappedMouth = mapper.toCanvas({
          x: metrics.mouthCenter.x,
          y: metrics.mouthCenter.y,
          z: 0,
        });
        const faceRadiusPx = Math.max(42, Math.min(72, metrics.faceWidth * mapper.width * 0.24));
        mouthStateRef.current = {
          x: mappedMouth.x,
          y: mappedMouth.y,
          radius: faceRadiusPx,
          visible: true,
          isOpen: metrics.isOpen,
          updatedAt: now,
        };
      } else {
        mouthStateRef.current = {
          ...mouthStateRef.current,
          visible: false,
          isOpen: false,
        };
      }

      if (metrics.faceVisible !== faceVisibleRef.current) {
        faceVisibleRef.current = metrics.faceVisible;
        setFaceVisible(metrics.faceVisible);
      }
      if (metrics.isOpen !== mouthOpenRef.current) {
        mouthOpenRef.current = metrics.isOpen;
        setMouthOpen(metrics.isOpen);
      }
    },
    [],
  );

  const handleRenderFrame = useCallback(
    (deltaMs: number, ctx: CanvasRenderingContext2D, width: number, height: number) => {
      const dt = deltaMs / 1000;
      const now = performance.now();
      const mouth = mouthStateRef.current;
      const targetX = mouth.visible && now - mouth.updatedAt < 400 ? mouth.x : width / 2;
      const targetY = mouth.visible && now - mouth.updatedAt < 400 ? mouth.y : height * 0.56;

      if (!completedRef.current) {
        spawnAccumRef.current += deltaMs;
        if (snacksRef.current.length < 3 && spawnAccumRef.current >= 900) {
          spawnAccumRef.current = 0;
          const fromLeft = Math.random() < 0.5;
          snacksRef.current.push({
            id: nextSnackIdRef.current++,
            emoji: SNACKS[Math.floor(Math.random() * SNACKS.length)],
            x: fromLeft ? -24 : width + 24,
            y: height * (0.25 + Math.random() * 0.5),
            phase: Math.random() * Math.PI * 2,
            speed: 55 + Math.random() * 25,
          });
        }
      }

      // Draw gentle target halo at child's mouth when face visible
      if (mouth.visible && !completedRef.current) {
        ctx.save();
        ctx.strokeStyle = mouth.isOpen ? '#34d399' : '#fbbf24';
        ctx.lineWidth = mouth.isOpen ? 5 : 3;
        ctx.setLineDash(mouth.isOpen ? [] : [8, 6]);
        ctx.beginPath();
        ctx.arc(targetX, targetY, mouth.radius * (mouth.isOpen ? 1.05 : 0.85), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Move snacks gently toward mouth zone
      const keptSnacks: FloatingSnack[] = [];
      for (const s of snacksRef.current) {
        s.phase += dt * 3;
        const dx = targetX - s.x;
        const dy = targetY - s.y;
        const dist = Math.hypot(dx, dy);

        const moveSpeed = s.zappedToMouth ? 360 : s.speed;
        // Hover just outside mouth circle until child opens wide!
        const hoverDist = mouth.radius * 0.95;
        if (dist > (mouth.isOpen || s.zappedToMouth ? 8 : hoverDist)) {
          s.x += (dx / Math.max(dist, 1)) * moveSpeed * dt;
          s.y += (dy / Math.max(dist, 1)) * moveSpeed * dt + Math.sin(s.phase) * 0.6;
        }

        const canChomp =
          !completedRef.current &&
          dist <= mouth.radius + 14 &&
          ((mouth.visible && mouth.isOpen) || s.zappedToMouth);

        if (canChomp) {
          registerChomp(targetX, targetY, s.emoji);
          continue;
        }

        keptSnacks.push(s);
        const snackPx = Math.round(Math.max(54, Math.min(92, Math.min(width, height) * 0.19)));
        ctx.save();
        ctx.font = `${snackPx}px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.emoji, s.x, s.y);
        ctx.restore();
      }
      snacksRef.current = keptSnacks;

      // Crumb & "Yum!" bursts
      const nextBursts: CrumbBurst[] = [];
      for (const b of burstsRef.current) {
        b.ageMs += deltaMs;
        if (b.ageMs >= 550) continue;
        nextBursts.push(b);
        const p = b.ageMs / 550;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#facc15';
        ctx.fillText(`😋 ✨`, b.x, b.y - p * 38);
        ctx.restore();
      }
      burstsRef.current = nextBursts;
    },
    [registerChomp],
  );

  const handleCanvasPointerDown = useCallback((x: number, y: number) => {
    if (completedRef.current) return;
    for (const s of snacksRef.current) {
      if (Math.hypot(x - s.x, y - s.y) <= 44) {
        s.zappedToMouth = true;
        break;
      }
    }
  }, []);

  const handlePlayAgain = () => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    snacksRef.current = [];
    burstsRef.current = [];
    eatenRef.current = 0;
    completedRef.current = false;
    spawnAccumRef.current = 0;
    setEaten(0);
    setCompleted(false);
    speak('feed_intro', true);
  };

  return (
    <>
      <FullCameraCanvasStage
        accentBorderClass="border-rose-300"
        headerLeft={
          <div className="flex items-center gap-1.5 sm:gap-2 bg-white/95 rounded-full px-3 py-1 border-2 border-rose-300 shadow-sm">
            <span className="text-base sm:text-xl">🍎</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: TARGET_EATEN }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 sm:h-3 rounded-full transition-all ${
                    i < eaten ? 'w-3.5 bg-amber-400' : 'w-2.5 bg-rose-200'
                  }`}
                />
              ))}
            </div>
            <span className="font-black text-xs sm:text-base text-rose-950 ml-1">
              {eaten}/{TARGET_EATEN}
            </span>
          </div>
        }
        headerRight={
          <button
            type="button"
            onClick={() => speak('feed_intro', true)}
            className="kid-btn flex items-center gap-1.5 rounded-full bg-amber-300 border-2 border-amber-400 text-amber-950 font-black text-xs sm:text-sm px-3 py-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden sm:inline">{tVoice('feed_intro', lang)}</span>
          </button>
        }
        statusBanner={
          modelStatus === 'ready' ? (
            !faceVisible ? (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1 font-black text-xs sm:text-sm shadow">
                <span>😊</span>
                <span>{tUi('showFaceHint', lang)}</span>
              </div>
            ) : (
              <div
                className={`inline-flex items-center gap-1.5 rounded-2xl px-3 py-1 font-black text-xs sm:text-sm border-2 shadow ${
                  mouthOpen
                    ? 'bg-emerald-500 border-white text-white'
                    : 'bg-white/90 border-rose-300 text-rose-900'
                }`}
              >
                <span>{mouthOpen ? '😋' : '😮'}</span>
                <span>{tUi(mouthOpen ? 'chompNowHint' : 'openMouthHint', lang)}</span>
              </div>
            )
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
          starsEarned={4}
          title={tUi('feedCompleteTitle', lang)}
          subtitle={tVoice('feed_complete', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
