import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { FaceCharacterSvg } from '../components/FaceCharacterSvg';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { CameraMatchStage, FrameMapper } from '../components/CameraMatchStage';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';
import { SimpleLandmark, createFaceLandmarker } from '../vision/mediapipeLoader';
import {
  BlendshapeCategory,
  FaceExpressionId,
  evaluateFaceExpression,
} from '../vision/faceMatcher';

interface FaceMatchGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

const ALL_EXPRESSIONS: FaceExpressionId[] = [
  'smile',
  'surprise',
  'pucker',
  'eyebrows_up',
  'head_tilt',
  'peekaboo_blink',
];

const TOTAL_ROUNDS = 5;
const HOLD_TARGET_MS = 650;

function makeRounds(): FaceExpressionId[] {
  return [...ALL_EXPRESSIONS].sort(() => Math.random() - 0.5).slice(0, TOTAL_ROUNDS);
}

export const FaceMatchGame: React.FC<FaceMatchGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [rounds, setRounds] = useState<FaceExpressionId[]>(() => makeRounds());
  const [roundIdx, setRoundIdx] = useState(0);
  const [matched, setMatched] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [matchProgress, setMatchProgress] = useState(0);
  const [faceFeedback, setFaceFeedback] = useState<{
    faceVisible: boolean;
    isMatching: boolean;
  }>({ faceVisible: false, isMatching: false });
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);

  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const holdMsRef = useRef(0);
  const poppedHalfRef = useRef(false);
  const lastReportedProgressRef = useRef(0);
  const faceFeedbackRef = useRef({ faceVisible: false, isMatching: false });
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

  const targetExpression = rounds[roundIdx] ?? 'smile';
  const promptClip = `face_${targetExpression}` as VoiceClipId;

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
    faceFeedbackRef.current = { faceVisible: false, isMatching: false };
    setMatchProgress(0);
    setFaceFeedback({ faceVisible: false, isMatching: false });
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
    faceFeedbackRef.current = { faceVisible: false, isMatching: false };
    setRounds(makeRounds());
    setRoundIdx(0);
    setMatched(false);
    setCompleted(false);
    setMatchProgress(0);
    setFaceFeedback({ faceVisible: false, isMatching: false });
  };

  const handleFrame = useCallback(
    (
      video: HTMLVideoElement,
      timestampMs: number,
      deltaMs: number,
      ctx: CanvasRenderingContext2D,
      mapper: FrameMapper,
    ) => {
      const landmarker = faceLandmarkerRef.current;
      if (!landmarker || matched) return;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestampMs);
      } catch {
        return;
      }

      const landmarks = result.faceLandmarks?.[0] as SimpleLandmark[] | undefined;
      const categories = result.faceBlendshapes?.[0]?.categories as BlendshapeCategory[] | undefined;
      const evalRes = evaluateFaceExpression(landmarks, categories, targetExpression, mapper.aspect);

      // Draw playful glowing cheek sparkles & forehead star (non-clinical AR overlay)
      if (landmarks && landmarks.length >= 455) {
        const leftCheek = mapper.toCanvas(landmarks[116]);
        const rightCheek = mapper.toCanvas(landmarks[345]);
        const forehead = mapper.toCanvas(landmarks[10]);

        ctx.save();
        for (const cheek of [leftCheek, rightCheek]) {
          ctx.fillStyle = evalRes.matched
            ? 'rgba(250, 204, 21, 0.85)'
            : 'rgba(251, 113, 133, 0.5)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cheek.x, cheek.y, evalRes.matched ? 11 : 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        ctx.font = evalRes.matched ? '28px sans-serif' : '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(evalRes.matched ? '🌟' : '⭐', forehead.x, forehead.y - 18);
        ctx.restore();
      }

      if (
        evalRes.faceVisible !== faceFeedbackRef.current.faceVisible ||
        evalRes.matched !== faceFeedbackRef.current.isMatching
      ) {
        faceFeedbackRef.current = {
          faceVisible: evalRes.faceVisible,
          isMatching: evalRes.matched,
        };
        setFaceFeedback(faceFeedbackRef.current);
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
    [matched, targetExpression, triggerMatchSuccess],
  );

  const detectedBadge = faceFeedback.isMatching ? (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500 border-2 border-white text-white px-3.5 py-1.5 font-black text-sm sm:text-base shadow">
      <span>😄</span>
      <span>{tUi('faceMatchedLabel', lang)}</span>
    </div>
  ) : !faceFeedback.faceVisible ? (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/85 border-2 border-amber-300 text-amber-900 px-3 py-1.5 font-black text-xs sm:text-sm shadow">
      <span>😊</span>
      <span>{tUi('showFaceHint', lang)}</span>
    </div>
  ) : (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white/90 border-2 border-pink-300 text-pink-900 px-3.5 py-1.5 font-black text-xs sm:text-sm shadow">
      <span>✨</span>
      <span>{tVoice(promptClip, lang)}</span>
    </div>
  );

  return (
    <>
      <CameraMatchStage
        totalRounds={TOTAL_ROUNDS}
        roundIdx={roundIdx}
        accentBorderClass="border-pink-300"
        progressDotActiveClass="bg-pink-500"
        progressDotPendingClass="bg-pink-200"
        promptText={tVoice(promptClip, lang)}
        onReplayPrompt={() => speak(promptClip, true)}
        characterVisual={
          <div
            className="w-full h-full min-h-0 min-w-0 flex items-center justify-center"
            style={{ containerType: 'size' }}
          >
            <FaceCharacterSvg
              mascot={mascot}
              expression={targetExpression}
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
        helperTip={tUi('showFaceHint', lang)}
        onSkipRound={handleSkipRound}
        onFrame={handleFrame}
      />

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          title={tUi('faceCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
