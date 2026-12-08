import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { CameraMatchStage, FrameMapper } from '../components/CameraMatchStage';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../audio/audioManager';
import { HuntColorId, sampleCenterColor } from '../vision/colorMatcher';

interface ColorHuntGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface ColorMeta {
  id: HuntColorId;
  hex: string;
  questionClip: VoiceClipId;
  nameClip: VoiceClipId;
}

const HUNT_COLORS: ColorMeta[] = [
  { id: 'red', hex: '#ef4444', questionClip: 'q_color_red', nameClip: 'color_red' },
  { id: 'blue', hex: '#3b82f6', questionClip: 'q_color_blue', nameClip: 'color_blue' },
  { id: 'yellow', hex: '#facc15', questionClip: 'q_color_yellow', nameClip: 'color_yellow' },
  { id: 'green', hex: '#22c55e', questionClip: 'q_color_green', nameClip: 'color_green' },
  { id: 'orange', hex: '#f97316', questionClip: 'q_color_orange', nameClip: 'color_orange' },
  { id: 'purple', hex: '#a855f7', questionClip: 'q_color_purple', nameClip: 'color_purple' },
];

const TOTAL_ROUNDS = 5;
const HOLD_TARGET_MS = 700;

function makeRounds(): ColorMeta[] {
  return [...HUNT_COLORS].sort(() => Math.random() - 0.5).slice(0, TOTAL_ROUNDS);
}

export const ColorHuntGame: React.FC<ColorHuntGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [rounds, setRounds] = useState<ColorMeta[]>(() => makeRounds());
  const [roundIdx, setRoundIdx] = useState(0);
  const [matched, setMatched] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [matchProgress, setMatchProgress] = useState(0);
  const [sampleInfo, setSampleInfo] = useState<{
    detectedColor: HuntColorId | null;
    avgCssColor: string;
  }>({ detectedColor: null, avgCssColor: '#cbd5e1' });

  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const holdMsRef = useRef(0);
  const poppedHalfRef = useRef(false);
  const lastReportedProgressRef = useRef(0);
  const lastSampledColorRef = useRef<HuntColorId | null>(null);
  const lastSampleUpdateAtRef = useRef(0);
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
      }
    };
  }, []);

  const targetColor = rounds[roundIdx] ?? HUNT_COLORS[0];

  useEffect(() => {
    if (completed) return;
    if (roundIdx === 0) {
      playVoiceSequence(['colorhunt_intro', targetColor.questionClip], langRef.current);
    } else {
      speak(targetColor.questionClip, true);
    }
  }, [roundIdx, targetColor.questionClip, completed, speak]);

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
    setMatchProgress(0);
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
    confetti({
      particleCount: 55,
      spread: 70,
      colors: [targetColor.hex, '#facc15', '#ffffff'],
      origin: { y: 0.6 },
    });
    playRandomPraise(langRef.current);

    if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      if (!mountedRef.current) return;
      advanceToNextRound();
    }, 1450);
  }, [matched, onEarnStar, targetColor.hex, advanceToNextRound]);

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
    setRounds(makeRounds());
    setRoundIdx(0);
    setMatched(false);
    setCompleted(false);
    setMatchProgress(0);
  };

  const handleFrame = useCallback(
    (
      video: HTMLVideoElement,
      _timestampMs: number,
      deltaMs: number,
      _ctx: CanvasRenderingContext2D,
      _mapper: FrameMapper,
    ) => {
      if (matched) return;
      if (!scratchCanvasRef.current) {
        scratchCanvasRef.current = document.createElement('canvas');
      }

      const sample = sampleCenterColor(video, scratchCanvasRef.current, targetColor.id);
      const now = performance.now();

      if (
        sample.detectedColor !== lastSampledColorRef.current ||
        now - lastSampleUpdateAtRef.current > 240
      ) {
        lastSampledColorRef.current = sample.detectedColor;
        lastSampleUpdateAtRef.current = now;
        setSampleInfo({
          detectedColor: sample.detectedColor,
          avgCssColor: sample.avgCssColor,
        });
      }

      if (sample.matched) {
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
    [matched, targetColor.id, triggerMatchSuccess],
  );

  const detectedNameClip = sampleInfo.detectedColor
    ? (`color_${sampleInfo.detectedColor}` as VoiceClipId)
    : null;

  const detectedBadge = (
    <div
      className={`inline-flex items-center gap-2 rounded-2xl px-3 py-1.5 font-black text-xs sm:text-sm border-2 shadow ${
        sampleInfo.detectedColor === targetColor.id
          ? 'bg-emerald-500 border-white text-white'
          : 'bg-white/90 border-sky-300 text-slate-800'
      }`}
    >
      <span
        className="w-4 h-4 rounded-full border border-white shadow-sm shrink-0"
        style={{ backgroundColor: sampleInfo.avgCssColor }}
      />
      <span>{detectedNameClip ? tVoice(detectedNameClip, lang) : tUi('pointCameraColorHint', lang)}</span>
    </div>
  );

  return (
    <>
      <CameraMatchStage
        totalRounds={TOTAL_ROUNDS}
        roundIdx={roundIdx}
        accentBorderClass="border-emerald-300"
        progressDotActiveClass="bg-emerald-500"
        progressDotPendingClass="bg-emerald-200"
        promptText={tVoice(targetColor.questionClip, lang)}
        onReplayPrompt={() => speak(targetColor.questionClip, true)}
        characterVisual={
          <div className="flex flex-row items-center justify-center w-full h-full min-h-0 gap-3 sm:gap-5 px-2">
            <div className="h-[68%] max-h-24 aspect-square shrink-0 flex items-center justify-center">
              <MascotSvg
                id={mascot}
                mood={matched ? 'cheer' : matchProgress > 0.2 ? 'happy' : 'idle'}
                className="w-full h-full"
              />
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`w-20 h-20 sm:w-28 sm:h-28 rounded-full border-4 border-white shadow-xl transition-transform ${
                  matched ? 'scale-110 ring-4 ring-emerald-400' : 'animate-float-slow'
                }`}
                style={{ backgroundColor: targetColor.hex }}
              />
              <span className="font-black text-base sm:text-xl text-slate-800">
                {tVoice(targetColor.nameClip, lang)}
              </span>
            </div>
          </div>
        }
        modelStatus="ready"
        initialFacingMode="environment"
        centerOverlay={
          <div
            className={`w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-dashed transition-all ${
              matched || sampleInfo.detectedColor === targetColor.id
                ? 'scale-110 shadow-[0_0_24px_rgba(52,211,153,0.9)]'
                : 'opacity-90'
            }`}
            style={{
              borderColor:
                sampleInfo.detectedColor === targetColor.id ? '#34d399' : '#ffffff',
            }}
          />
        }
        paused={paused || completed}
        isMatched={matched}
        matchProgress={matchProgress}
        detectedBadge={detectedBadge}
        helperTip={tUi('pointCameraColorHint', lang)}
        onSkipRound={handleSkipRound}
        onFrame={handleFrame}
      />

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          title={tUi('colorHuntCompleteTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </>
  );
};
