import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { FrameMapper } from '../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../components/FullCameraCanvasStage';
import {
  playDanceBeatStep,
  playFreezeChime,
  playPop,
  playSuccessChime,
} from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';
import { SimpleLandmark, createPoseLandmarker } from '../vision/mediapipeLoader';

interface FreezeDanceGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type DancePhase = 'dance' | 'freeze' | 'celebrate';

const TOTAL_ROUNDS = 5;
const FREEZE_HOLD_MS = 2000;
const UPPER_JOINTS = [0, 11, 12, 13, 14, 15, 16];

export const FreezeDanceGame: React.FC<FreezeDanceGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, muted, speak } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<DancePhase>('dance');
  const [freezeProgress, setFreezeProgress] = useState(0);
  const [bodyVisible, setBodyVisible] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const phaseRef = useRef<DancePhase>('dance');
  const prevLandmarksRef = useRef<SimpleLandmark[] | null>(null);
  const lastDetectNowRef = useRef(0);
  const freezeHoldRef = useRef(0);
  const freezeGraceRef = useRef(0);
  const lastReportedPctRef = useRef(0);
  const bodyVisibleRef = useRef(false);
  const latestPtsRef = useRef<{ x: number; y: number }[]>([]);
  const latestPtsAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const danceDurationTimerRef = useRef<number | null>(null);
  const beatStepRef = useRef(0);
  const animTimeRef = useRef(0);
  const mountedRef = useRef(true);
  const mutedRef = useRef(muted);
  const langRef = useRef(lang);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (danceDurationTimerRef.current !== null) window.clearTimeout(danceDurationTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setModelStatus('loading');

    createPoseLandmarker()
      .then((lm) => {
        if (cancelled) {
          lm.close();
          return;
        }
        poseLandmarkerRef.current = lm;
        setModelStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setModelStatus('error');
      });

    return () => {
      cancelled = true;
      if (poseLandmarkerRef.current) {
        poseLandmarkerRef.current.close();
        poseLandmarkerRef.current = null;
      }
    };
  }, [modelRetryKey]);

  // Green light dance beat + auto-switch to Red Light freeze cue
  useEffect(() => {
    if (paused || completed || modelStatus !== 'ready' || phase !== 'dance') {
      if (danceDurationTimerRef.current !== null) {
        window.clearTimeout(danceDurationTimerRef.current);
        danceDurationTimerRef.current = null;
      }
      return;
    }

    speak('freeze_dance_go', true);

    const beatInterval = window.setInterval(() => {
      if (!mutedRef.current && phaseRef.current === 'dance') {
        beatStepRef.current += 1;
        playDanceBeatStep(beatStepRef.current);
      }
    }, 390);

    const danceMs = 3800 + Math.floor(Math.random() * 1800);
    danceDurationTimerRef.current = window.setTimeout(() => {
      danceDurationTimerRef.current = null;
      if (!mountedRef.current) return;
      prevLandmarksRef.current = null;
      freezeHoldRef.current = 0;
      freezeGraceRef.current = 550;
      lastReportedPctRef.current = 0;
      setFreezeProgress(0);
      setPhase('freeze');
      playFreezeChime();
      speak('freeze_dance_stop', true);
    }, danceMs);

    return () => {
      window.clearInterval(beatInterval);
      if (danceDurationTimerRef.current !== null) {
        window.clearTimeout(danceDurationTimerRef.current);
        danceDurationTimerRef.current = null;
      }
    };
  }, [phase, paused, completed, modelStatus, speak]);

  const triggerFreezeWin = useCallback(() => {
    if (phaseRef.current !== 'freeze') return;
    phaseRef.current = 'celebrate';
    setPhase('celebrate');
    setFreezeProgress(1);
    playSuccessChime();
    onEarnStar();
    confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
    playRandomPraise(langRef.current);

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (!mountedRef.current) return;
      if (roundIdx + 1 >= TOTAL_ROUNDS) {
        setCompleted(true);
      } else {
        setRoundIdx((r) => r + 1);
        setFreezeProgress(0);
        setPhase('dance');
      }
    }, 1400);
  }, [onEarnStar, roundIdx]);

  const handleDetectFrame = useCallback(
    (video: HTMLVideoElement, timestampMs: number, mapper: FrameMapper) => {
      const landmarker = poseLandmarkerRef.current;
      if (!landmarker) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const now = performance.now();
      const dtMs =
        lastDetectNowRef.current > 0 ? Math.min(now - lastDetectNowRef.current, 220) : 95;
      lastDetectNowRef.current = now;

      const lms = result.landmarks?.[0] as SimpleLandmark[] | undefined;
      if (!lms || lms.length < 17) {
        if (bodyVisibleRef.current) {
          bodyVisibleRef.current = false;
          setBodyVisible(false);
        }
        prevLandmarksRef.current = null;
        return;
      }

      const lShoulder = lms[11];
      const rShoulder = lms[12];
      const visible =
        (lShoulder.visibility ?? 1) >= 0.4 && (rShoulder.visibility ?? 1) >= 0.4;

      if (visible !== bodyVisibleRef.current) {
        bodyVisibleRef.current = visible;
        setBodyVisible(visible);
      }

      const pts: { x: number; y: number }[] = [];
      for (const idx of UPPER_JOINTS) {
        const lm = lms[idx];
        if (!lm || (lm.visibility ?? 1) < 0.4) continue;
        pts.push(mapper.toCanvas(lm));
      }
      latestPtsRef.current = pts;
      latestPtsAtRef.current = now;

      if (phaseRef.current !== 'freeze' || !visible) {
        prevLandmarksRef.current = lms;
        return;
      }

      if (freezeGraceRef.current > 0) {
        freezeGraceRef.current = Math.max(0, freezeGraceRef.current - dtMs);
        prevLandmarksRef.current = lms;
        return;
      }

      const prev = prevLandmarksRef.current;
      prevLandmarksRef.current = lms;
      if (!prev || prev.length < 17) return;

      const sw = Math.max(
        Math.hypot((lShoulder.x - rShoulder.x) * mapper.aspect, lShoulder.y - rShoulder.y),
        0.08,
      );

      let deltaSum = 0;
      let count = 0;
      for (const idx of UPPER_JOINTS) {
        const curPt = lms[idx];
        const prevPt = prev[idx];
        if (
          !curPt ||
          !prevPt ||
          (curPt.visibility ?? 1) < 0.4 ||
          (prevPt.visibility ?? 1) < 0.4
        ) {
          continue;
        }
        deltaSum += Math.hypot((curPt.x - prevPt.x) * mapper.aspect, curPt.y - prevPt.y);
        count++;
      }

      const avgNormDelta = count > 0 ? deltaSum / count / sw : 1;
      const isStill = avgNormDelta < 0.07;

      if (isStill) {
        freezeHoldRef.current = Math.min(FREEZE_HOLD_MS, freezeHoldRef.current + dtMs);
        if (freezeHoldRef.current >= FREEZE_HOLD_MS) {
          triggerFreezeWin();
          return;
        }
      } else {
        freezeHoldRef.current = Math.max(0, freezeHoldRef.current - dtMs * 0.55);
      }

      const pct = Math.min(1, freezeHoldRef.current / FREEZE_HOLD_MS);
      if (Math.abs(pct - lastReportedPctRef.current) >= 0.04 || (pct === 0 && lastReportedPctRef.current !== 0)) {
        lastReportedPctRef.current = pct;
        setFreezeProgress(pct);
      }
    },
    [triggerFreezeWin],
  );

  const handleRenderFrame = useCallback(
    (deltaMs: number, ctx: CanvasRenderingContext2D, width: number, height: number) => {
      animTimeRef.current += deltaMs / 1000;
      const t = animTimeRef.current;
      const now = performance.now();

      // Subtle glowing sparkles on detected body joints
      if (now - latestPtsAtRef.current < 300) {
        ctx.save();
        for (const pt of latestPtsRef.current) {
          ctx.fillStyle =
            phaseRef.current === 'freeze'
              ? 'rgba(125, 211, 252, 0.85)'
              : 'rgba(250, 204, 21, 0.85)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      if (phaseRef.current === 'dance') {
        // Floating cheerful musical notes during Green Light
        ctx.save();
        const notes = ['🎵', '🎶', '⭐', '💃'];
        for (let i = 0; i < 4; i++) {
          const x = width * (0.15 + i * 0.23) + Math.sin(t * 2.2 + i) * 18;
          const y = height * 0.25 + Math.cos(t * 2.8 + i * 1.4) * 24;
          ctx.font = '32px sans-serif';
          ctx.fillText(notes[i], x, y);
        }
        ctx.restore();
      } else if (phaseRef.current === 'freeze') {
        // Icy freeze ring / snowflakes
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, width - 10, height - 10);

        for (let i = 0; i < 5; i++) {
          const x = width * (0.1 + i * 0.2);
          const y = ((t * 45 + i * 70) % (height + 40)) - 20;
          ctx.font = '26px sans-serif';
          ctx.fillText('❄️', x, y);
        }
        ctx.restore();
      }
    },
    [],
  );

  const handlePlayAgain = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (danceDurationTimerRef.current !== null) {
      window.clearTimeout(danceDurationTimerRef.current);
      danceDurationTimerRef.current = null;
    }
    freezeHoldRef.current = 0;
    lastReportedPctRef.current = 0;
    setRoundIdx(0);
    setFreezeProgress(0);
    setCompleted(false);
    setPhase('dance');
  };

  const borderClass =
    phase === 'celebrate'
      ? 'border-emerald-400 ring-4 ring-emerald-300'
      : phase === 'freeze'
        ? 'border-sky-400 ring-4 ring-sky-300'
        : 'border-emerald-400';

  return (
    <>
      <FullCameraCanvasStage
        accentBorderClass={borderClass}
        headerLeft={
          <div className="flex items-center gap-2 bg-white/95 rounded-2xl px-3 py-1 border-2 border-sky-200 shadow-sm">
            <MascotSvg
              id={mascot}
              mood={phase === 'celebrate' ? 'cheer' : phase === 'dance' ? 'happy' : 'idle'}
              size={40}
              className="w-8 h-8 sm:w-10 sm:h-10 shrink-0"
            />
            <div className="flex items-center gap-1">
              {Array.from({ length: TOTAL_ROUNDS }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 sm:h-3 rounded-full transition-all ${
                    i < roundIdx
                      ? 'w-5 bg-amber-400'
                      : i === roundIdx
                        ? 'w-7 bg-sky-500'
                        : 'w-2.5 bg-sky-200'
                  }`}
                />
              ))}
            </div>
          </div>
        }
        headerRight={
          <div className="flex items-center gap-1.5">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-black text-xs sm:text-base border-2 shadow-sm ${
                phase === 'freeze'
                  ? 'bg-sky-500 border-sky-600 text-white animate-pulse'
                  : phase === 'celebrate'
                    ? 'bg-emerald-500 border-emerald-600 text-white'
                    : 'bg-lime-400 border-lime-500 text-lime-950'
              }`}
            >
              <span>{phase === 'freeze' ? '🛑' : phase === 'celebrate' ? '⭐' : '🟢'}</span>
              <span>
                {phase === 'freeze'
                  ? tUi('freezeRedLightLabel', lang)
                  : phase === 'celebrate'
                    ? tUi('freezeGreatLabel', lang)
                    : tUi('freezeGreenLightLabel', lang)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                playPop(2);
                speak(phase === 'freeze' ? 'freeze_dance_stop' : 'freeze_dance_go', true);
              }}
              className="kid-btn flex items-center justify-center w-9 h-9 rounded-full bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer"
              aria-label="Replay instructions"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        }
        statusBanner={
          modelStatus === 'ready' ? (
            !bodyVisible ? (
              <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1 font-black text-xs sm:text-sm shadow">
                <span>👀</span>
                <span>{tUi('stepBackHint', lang)}</span>
              </div>
            ) : phase === 'freeze' ? (
              <div className="flex flex-col gap-1 bg-white/95 rounded-2xl border-2 border-sky-400 px-3 py-1.5 shadow-lg min-w-[170px]">
                <span className="font-black text-xs sm:text-sm text-sky-900">
                  🧊 {tUi('freezeHoldStillLabel', lang)}
                </span>
                <div className="w-full h-3 rounded-full bg-sky-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-100"
                    style={{ width: `${Math.round(freezeProgress * 100)}%` }}
                  />
                </div>
              </div>
            ) : null
          ) : null
        }
        modelStatus={modelStatus}
        onRetryModel={() => setModelRetryKey((k) => k + 1)}
        paused={paused || completed}
        onDetectFrame={handleDetectFrame}
        onRenderFrame={handleRenderFrame}
      />

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          title={tUi('freezeCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
