import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from '../components/Mascots';
import { FingerHandSvg } from '../components/FingerHandSvg';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { CameraMatchStage, FrameMapper } from '../components/CameraMatchStage';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';
import { SimpleLandmark, createHandLandmarker } from '../vision/mediapipeLoader';
import { HAND_CONNECTIONS, analyzeHands } from '../vision/fingerMatcher';

interface FingerMatchGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type FingerCount = 1 | 2 | 3 | 4 | 5;

const TOTAL_ROUNDS = 5;
const HOLD_TARGET_MS = 700;

function makeRounds(): FingerCount[] {
  return ([1, 2, 3, 4, 5] as FingerCount[]).sort(() => Math.random() - 0.5);
}

export const FingerMatchGame: React.FC<FingerMatchGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [rounds, setRounds] = useState<FingerCount[]>(() => makeRounds());
  const [roundIdx, setRoundIdx] = useState(0);
  const [matched, setMatched] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [matchProgress, setMatchProgress] = useState(0);
  const [detectedInfo, setDetectedInfo] = useState<{ count: number; handsDetected: number }>({
    count: 0,
    handsDetected: 0,
  });
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const holdMsRef = useRef(0);
  const poppedHalfRef = useRef(false);
  const lastReportedProgressRef = useRef(0);
  const detectedInfoRef = useRef({ count: 0, handsDetected: 0 });
  const advanceTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    };
  }, []);

  // Load MediaPipe HandLandmarker lazily on mount
  useEffect(() => {
    let cancelled = false;
    setModelStatus('loading');

    createHandLandmarker()
      .then((landmarker) => {
        if (cancelled) {
          landmarker.close();
          return;
        }
        handLandmarkerRef.current = landmarker;
        setModelStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setModelStatus('error');
        }
      });

    return () => {
      cancelled = true;
      if (handLandmarkerRef.current) {
        handLandmarkerRef.current.close();
        handLandmarkerRef.current = null;
      }
    };
  }, [modelRetryKey]);

  const targetCount = rounds[roundIdx] ?? 1;
  const promptClip = `finger_show_${targetCount}` as VoiceClipId;

  useEffect(() => {
    if (!completed) {
      speak(promptClip, true);
    }
  }, [promptClip, completed, speak]);

  useEffect(() => {
    if (paused) {
      holdMsRef.current = 0;
      poppedHalfRef.current = false;
      lastReportedProgressRef.current = 0;
      setMatchProgress(0);
    }
  }, [paused]);

  const advanceToNextRound = useCallback(() => {
    holdMsRef.current = 0;
    poppedHalfRef.current = false;
    lastReportedProgressRef.current = 0;
    detectedInfoRef.current = { count: 0, handsDetected: 0 };
    setMatchProgress(0);
    setDetectedInfo({ count: 0, handsDetected: 0 });
    setMatched(false);

    if (roundIdx + 1 >= TOTAL_ROUNDS) {
      setCompleted(true);
    } else {
      setRoundIdx((r) => r + 1);
    }
  }, [roundIdx]);

  const triggerMatchSuccess = useCallback(() => {
    if (matched) return;
    setMatched(true);
    holdMsRef.current = HOLD_TARGET_MS;
    lastReportedProgressRef.current = 1;
    setMatchProgress(1);
    playSuccessChime();
    onEarnStar();
    confetti({ particleCount: 55, spread: 70, origin: { y: 0.6 } });
    playRandomPraise(langRef.current);

    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
    }
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      if (!mountedRef.current) return;
      advanceToNextRound();
    }, 1450);
  }, [matched, onEarnStar, advanceToNextRound]);

  const handleSkipRound = useCallback(() => {
    if (matched || completed) return;
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    advanceToNextRound();
  }, [matched, completed, advanceToNextRound]);

  const handlePlayAgain = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    holdMsRef.current = 0;
    poppedHalfRef.current = false;
    lastReportedProgressRef.current = 0;
    detectedInfoRef.current = { count: 0, handsDetected: 0 };
    setRounds(makeRounds());
    setRoundIdx(0);
    setMatched(false);
    setCompleted(false);
    setMatchProgress(0);
    setDetectedInfo({ count: 0, handsDetected: 0 });
  };

  const handleFrame = useCallback(
    (
      video: HTMLVideoElement,
      timestampMs: number,
      deltaMs: number,
      ctx: CanvasRenderingContext2D,
      mapper: FrameMapper,
    ) => {
      const landmarker = handLandmarkerRef.current;
      if (!landmarker || matched) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const rawHands = (result.landmarks ?? []) as SimpleLandmark[][];
      const summary = analyzeHands(rawHands, mapper.aspect);
      const isMatchingNow = summary.handsDetected > 0 && summary.totalCount === targetCount;

      // Draw playful glowing hand skeleton + bright extended fingertip stars
      for (const hand of summary.hands) {
        const pts = hand.landmarks.map((lm) => mapper.toCanvas(lm));

        ctx.save();
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.strokeStyle = isMatchingNow
          ? 'rgba(52, 211, 153, 0.9)'
          : 'rgba(56, 189, 248, 0.78)';

        for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
          const p1 = pts[startIdx];
          const p2 = pts[endIdx];
          if (!p1 || !p2) continue;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }

        // Subtle joint dots
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Highlight extended fingertips
        for (const tipIdx of hand.extendedTipIndices) {
          const tip = pts[tipIdx];
          if (!tip) continue;
          ctx.fillStyle = isMatchingNow ? '#34d399' : '#facc15';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      if (
        summary.totalCount !== detectedInfoRef.current.count ||
        summary.handsDetected !== detectedInfoRef.current.handsDetected
      ) {
        detectedInfoRef.current = {
          count: summary.totalCount,
          handsDetected: summary.handsDetected,
        };
        setDetectedInfo(detectedInfoRef.current);
      }

      if (isMatchingNow) {
        holdMsRef.current = Math.min(HOLD_TARGET_MS, holdMsRef.current + deltaMs);
        if (!poppedHalfRef.current && holdMsRef.current >= HOLD_TARGET_MS * 0.4) {
          poppedHalfRef.current = true;
          playPop(4);
        }
        if (holdMsRef.current >= HOLD_TARGET_MS) {
          triggerMatchSuccess();
          return;
        }
      } else {
        holdMsRef.current = Math.max(0, holdMsRef.current - deltaMs * 0.65);
        if (holdMsRef.current < HOLD_TARGET_MS * 0.25) {
          poppedHalfRef.current = false;
        }
      }

      const nextProgress = Math.min(1, holdMsRef.current / HOLD_TARGET_MS);
      if (
        Math.abs(nextProgress - lastReportedProgressRef.current) >= 0.03 ||
        (nextProgress === 0 && lastReportedProgressRef.current !== 0)
      ) {
        lastReportedProgressRef.current = nextProgress;
        setMatchProgress(nextProgress);
      }
    },
    [matched, targetCount, triggerMatchSuccess],
  );

  const detectedBadge =
    detectedInfo.handsDetected > 0 ? (
      <div
        className={`inline-flex items-center gap-2 rounded-2xl px-3.5 py-1.5 font-black text-sm sm:text-base border-2 shadow ${
          detectedInfo.count === targetCount
            ? 'bg-emerald-500 border-white text-white'
            : 'bg-white/90 border-sky-300 text-sky-900'
        }`}
      >
        <span>✋</span>
        <span>
          {tUi('fingersDetectedLabel', lang)}: {detectedInfo.count}
        </span>
      </div>
    ) : (
      <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1.5 font-black text-xs sm:text-sm shadow">
        <span>👋</span>
        <span>{tUi('showHandHint', lang)}</span>
      </div>
    );

  return (
    <>
      <CameraMatchStage
        totalRounds={TOTAL_ROUNDS}
        roundIdx={roundIdx}
        accentBorderClass="border-amber-300"
        progressDotActiveClass="bg-amber-500"
        progressDotPendingClass="bg-amber-200"
        promptText={tVoice(promptClip, lang)}
        onReplayPrompt={() => speak(promptClip, true)}
        characterVisual={
          <div className="flex flex-row items-center justify-center w-full h-full min-h-0 gap-2 sm:gap-4 px-1">
            <div className="h-[72%] max-h-24 aspect-square shrink-0 flex items-center justify-center">
              <MascotSvg
                id={mascot}
                mood={matched ? 'cheer' : matchProgress > 0.2 ? 'happy' : 'idle'}
                className="w-full h-full"
              />
            </div>
            <div
              className="h-full flex-1 max-w-[200px] min-w-0 min-h-0 flex items-center justify-center"
              style={{ containerType: 'size' }}
            >
              <FingerHandSvg
                count={targetCount}
                celebrating={matched}
                style={{ width: 'min(96cqw, 92cqh)', height: 'min(96cqw, 92cqh)' }}
              />
            </div>
          </div>
        }
        modelStatus={modelStatus}
        onRetryModel={() => setModelRetryKey((k) => k + 1)}
        paused={paused || completed}
        isMatched={matched}
        matchProgress={matchProgress}
        detectedBadge={detectedBadge}
        helperTip={tUi('showHandHint', lang)}
        onSkipRound={handleSkipRound}
        onFrame={handleFrame}
      />

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          title={tUi('fingerCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
