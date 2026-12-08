import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { PoseCharacterSvg } from '../components/PoseCharacterSvg';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { CameraMatchStage, FrameMapper } from '../components/CameraMatchStage';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';
import { SimpleLandmark, createPoseLandmarker } from '../vision/mediapipeLoader';
import { PoseId, UPPER_BODY_CONNECTIONS, evaluatePose } from '../vision/poseMatcher';

interface PoseMatchGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

const ALL_POSES: PoseId[] = [
  'hands_up',
  'airplane',
  'hands_on_head',
  'wave_one_hand',
  'strong_flex',
  'big_hug',
];

const TOTAL_ROUNDS = 5;
const HOLD_TARGET_MS = 800;

function makeRounds(): PoseId[] {
  return [...ALL_POSES].sort(() => Math.random() - 0.5).slice(0, TOTAL_ROUNDS);
}

const UPPER_JOINTS = [0, 11, 12, 13, 14, 15, 16];

export const PoseMatchGame: React.FC<PoseMatchGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [rounds, setRounds] = useState<PoseId[]>(() => makeRounds());
  const [roundIdx, setRoundIdx] = useState(0);
  const [matched, setMatched] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [matchProgress, setMatchProgress] = useState(0);
  const [poseFeedback, setPoseFeedback] = useState<{
    bodyVisible: boolean;
    isMatching: boolean;
  }>({ bodyVisible: false, isMatching: false });
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const holdMsRef = useRef(0);
  const poppedHalfRef = useRef(false);
  const lastReportedProgressRef = useRef(0);
  const poseFeedbackRef = useRef({ bodyVisible: false, isMatching: false });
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

  // Load MediaPipe PoseLandmarker lazily on mount
  useEffect(() => {
    let cancelled = false;
    setModelStatus('loading');

    createPoseLandmarker()
      .then((landmarker) => {
        if (cancelled) {
          landmarker.close();
          return;
        }
        poseLandmarkerRef.current = landmarker;
        setModelStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setModelStatus('error');
        }
      });

    return () => {
      cancelled = true;
      if (poseLandmarkerRef.current) {
        poseLandmarkerRef.current.close();
        poseLandmarkerRef.current = null;
      }
    };
  }, [modelRetryKey]);

  const targetPose = rounds[roundIdx] ?? 'hands_up';
  const promptClip = `pose_${targetPose}` as VoiceClipId;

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
    poseFeedbackRef.current = { bodyVisible: false, isMatching: false };
    setMatchProgress(0);
    setPoseFeedback({ bodyVisible: false, isMatching: false });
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
    poseFeedbackRef.current = { bodyVisible: false, isMatching: false };
    setRounds(makeRounds());
    setRoundIdx(0);
    setMatched(false);
    setCompleted(false);
    setMatchProgress(0);
    setPoseFeedback({ bodyVisible: false, isMatching: false });
  };

  const handleFrame = useCallback(
    (
      video: HTMLVideoElement,
      timestampMs: number,
      deltaMs: number,
      ctx: CanvasRenderingContext2D,
      mapper: FrameMapper,
    ) => {
      const landmarker = poseLandmarkerRef.current;
      if (!landmarker || matched) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const poseLandmarks = result.landmarks?.[0] as SimpleLandmark[] | undefined;
      const evalRes = evaluatePose(poseLandmarks, targetPose, mapper.aspect);

      // Draw playful glowing upper-body skeleton lines & sparkly joints
      if (poseLandmarks && poseLandmarks.length >= 17) {
        ctx.save();
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.strokeStyle = evalRes.matched
          ? 'rgba(52, 211, 153, 0.92)'
          : 'rgba(56, 189, 248, 0.72)';

        for (const [startIdx, endIdx] of UPPER_BODY_CONNECTIONS) {
          const a = poseLandmarks[startIdx];
          const b = poseLandmarks[endIdx];
          if (!a || !b || (a.visibility ?? 1) < 0.42 || (b.visibility ?? 1) < 0.42) continue;
          const p1 = mapper.toCanvas(a);
          const p2 = mapper.toCanvas(b);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }

        const activeSet = new Set(evalRes.activeJoints);
        for (const idx of UPPER_JOINTS) {
          const lm = poseLandmarks[idx];
          if (!lm || (lm.visibility ?? 1) < 0.42) continue;
          const pt = mapper.toCanvas(lm);
          const isActive = activeSet.has(idx);
          ctx.fillStyle = isActive ? '#facc15' : '#ffffff';
          ctx.strokeStyle = evalRes.matched ? '#10b981' : '#0284c7';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isActive ? 10 : 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      if (
        evalRes.bodyVisible !== poseFeedbackRef.current.bodyVisible ||
        evalRes.matched !== poseFeedbackRef.current.isMatching
      ) {
        poseFeedbackRef.current = {
          bodyVisible: evalRes.bodyVisible,
          isMatching: evalRes.matched,
        };
        setPoseFeedback(poseFeedbackRef.current);
      }

      if (evalRes.matched) {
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
    [matched, targetPose, triggerMatchSuccess],
  );

  const detectedBadge = poseFeedback.isMatching ? (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 border-2 border-white text-white px-3.5 py-1.5 font-black text-sm sm:text-base shadow">
      <span>✨</span>
      <span>{tUi('poseMatchedLabel', lang)}</span>
    </div>
  ) : !poseFeedback.bodyVisible ? (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1.5 font-black text-xs sm:text-sm shadow">
      <span>👀</span>
      <span>{tUi('stepBackHint', lang)}</span>
    </div>
  ) : (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/90 border-2 border-sky-300 text-sky-900 px-3.5 py-1.5 font-black text-xs sm:text-sm shadow">
      <span>🤸</span>
      <span>{tVoice(promptClip, lang)}</span>
    </div>
  );

  return (
    <>
      <CameraMatchStage
        totalRounds={TOTAL_ROUNDS}
        roundIdx={roundIdx}
        accentBorderClass="border-cyan-300"
        progressDotActiveClass="bg-cyan-500"
        progressDotPendingClass="bg-cyan-200"
        promptText={tVoice(promptClip, lang)}
        onReplayPrompt={() => speak(promptClip, true)}
        characterVisual={
          <div
            className="w-full h-full min-h-0 min-w-0 flex items-center justify-center"
            style={{ containerType: 'size' }}
          >
            <PoseCharacterSvg
              mascot={mascot}
              pose={targetPose}
              celebrating={matched}
              style={{
                width: 'min(96cqw, 92cqh, 240px)',
                height: 'min(96cqw, 92cqh, 240px)',
              }}
            />
          </div>
        }
        modelStatus={modelStatus}
        onRetryModel={() => setModelRetryKey((k) => k + 1)}
        paused={paused || completed}
        isMatched={matched}
        matchProgress={matchProgress}
        detectedBadge={detectedBadge}
        helperTip={tUi('stepBackHint', lang)}
        onSkipRound={handleSkipRound}
        onFrame={handleFrame}
      />

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          title={tUi('poseCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
