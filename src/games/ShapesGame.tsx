import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playGentleTryAgain, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../audio/audioManager';

interface ShapesGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type ShapeId = 'circle' | 'square' | 'triangle' | 'star' | 'heart';

interface ShapeDef {
  id: ShapeId;
  fill: string;
  stroke: string;
  questionClip: VoiceClipId;
  nameClip: VoiceClipId;
}

const SHAPES: ShapeDef[] = [
  { id: 'circle', fill: '#38bdf8', stroke: '#0284c7', questionClip: 'q_shape_circle', nameClip: 'shape_circle' },
  { id: 'square', fill: '#4ade80', stroke: '#16a34a', questionClip: 'q_shape_square', nameClip: 'shape_square' },
  { id: 'triangle', fill: '#fb923c', stroke: '#ea580c', questionClip: 'q_shape_triangle', nameClip: 'shape_triangle' },
  { id: 'star', fill: '#facc15', stroke: '#ca8a04', questionClip: 'q_shape_star', nameClip: 'shape_star' },
  { id: 'heart', fill: '#f472b6', stroke: '#db2777', questionClip: 'q_shape_heart', nameClip: 'shape_heart' },
];

const TOTAL_ROUNDS = 5;

const ShapeSvg: React.FC<{ id: ShapeId; fill: string; stroke: string; size?: number; dashed?: boolean }> = ({
  id,
  fill,
  stroke,
  size = 96,
  dashed = false,
}) => {
  const dashAttr = dashed ? '8 6' : undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      {id === 'circle' && (
        <circle cx="50" cy="50" r="40" fill={fill} stroke={stroke} strokeWidth="6" strokeDasharray={dashAttr} />
      )}
      {id === 'square' && (
        <rect
          x="14"
          y="14"
          width="72"
          height="72"
          rx="14"
          fill={fill}
          stroke={stroke}
          strokeWidth="6"
          strokeDasharray={dashAttr}
        />
      )}
      {id === 'triangle' && (
        <polygon
          points="50,10 90,86 10,86"
          fill={fill}
          stroke={stroke}
          strokeWidth="6"
          strokeLinejoin="round"
          strokeDasharray={dashAttr}
        />
      )}
      {id === 'star' && (
        <polygon
          points="50,8 62,36 93,39 69,59 76,90 50,74 24,90 31,59 7,39 38,36"
          fill={fill}
          stroke={stroke}
          strokeWidth="6"
          strokeLinejoin="round"
          strokeDasharray={dashAttr}
        />
      )}
      {id === 'heart' && (
        <path
          d="M50 86 C20 64 10 46 10 32 C10 18 22 10 34 10 C42 10 47 15 50 21 C53 15 58 10 66 10 C78 10 90 18 90 32 C90 46 80 64 50 86 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="6"
          strokeLinejoin="round"
          strokeDasharray={dashAttr}
        />
      )}
    </svg>
  );
};

function makeRound(prevId?: ShapeId) {
  const pool = SHAPES.filter((s) => s.id !== prevId);
  const target = pool[Math.floor(Math.random() * pool.length)];
  const distractors = SHAPES.filter((s) => s.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

export const ShapesGame: React.FC<ShapesGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState(() => makeRound());
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongId, setWrongId] = useState<ShapeId | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [matched, setMatched] = useState(false);
  const [locked, setLocked] = useState(false);
  const [completed, setCompleted] = useState(false);
  const wrongTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
    };
  }, []);

  const startRound = useCallback(
    (prevId?: ShapeId) => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const next = makeRound(prevId);
      setRound(next);
      setMood('idle');
      setWrongId(null);
      setMissCount(0);
      setMatched(false);
      setLocked(false);
      speak(next.target.questionClip, true);
    },
    [speak],
  );

  useEffect(() => {
    speak(round.target.questionClip, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePickShape = (shape: ShapeDef) => {
    if (locked) return;
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (shape.id === round.target.id) {
      setLocked(true);
      setWrongId(null);
      setMatched(true);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
      playRandomPraise(lang);

      window.setTimeout(() => {
        if (roundIdx + 1 >= TOTAL_ROUNDS) {
          setCompleted(true);
        } else {
          setRoundIdx((r) => r + 1);
          startRound(shape.id);
        }
      }, 1350);
    } else {
      setMissCount((c) => c + 1);
      setWrongId(shape.id);
      setMood('encourage');
      playGentleTryAgain();
      playVoiceSequence([`that_shape_${shape.id}` as VoiceClipId, round.target.questionClip], lang);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongId(null);
        setMood('idle');
      }, 600);
    }
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    startRound();
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-3xl mx-auto px-4 py-3 sm:py-5">
      {/* Progress bar */}
      <div className="flex items-center gap-2">
        {Array.from({ length: TOTAL_ROUNDS }).map((_, i) => (
          <div
            key={i}
            className={`h-3.5 rounded-full transition-all ${
              i < roundIdx
                ? 'w-8 bg-amber-400'
                : i === roundIdx
                  ? 'w-10 bg-emerald-500'
                  : 'w-3.5 bg-emerald-200'
            }`}
          />
        ))}
      </div>

      {/* Mascot + Spoken Prompt */}
      <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-5 py-3 shadow-md border-4 border-emerald-200">
        <MascotSvg id={mascot} mood={mood} size={80} />
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            speak(round.target.questionClip, true);
          }}
          className="flex items-center gap-2 text-left cursor-pointer"
        >
          <span className="text-xl sm:text-3xl font-black text-emerald-950">
            {tVoice(round.target.questionClip, lang)}
          </span>
          <Volume2 className="w-7 h-7 text-emerald-500 shrink-0" />
        </button>
      </div>

      {/* Glowing Target Silhouette */}
      <div className="flex-1 flex items-center justify-center my-2">
        <div
          className={`flex items-center justify-center w-40 h-40 sm:w-48 sm:h-48 rounded-[2.5rem] border-4 border-dashed transition-all ${
            matched
              ? 'bg-emerald-100 border-emerald-400 scale-110 shadow-xl'
              : 'bg-white/80 border-sky-300 shadow-inner'
          }`}
        >
          <ShapeSvg
            id={round.target.id}
            fill={matched ? round.target.fill : '#e2e8f0'}
            stroke={matched ? round.target.stroke : '#94a3b8'}
            size={120}
            dashed={!matched}
          />
        </div>
      </div>

      {/* 3 Big Shape Buttons */}
      <div className="grid grid-cols-3 gap-4 sm:gap-6 w-full max-w-xl pb-2">
        {round.options.map((shape) => {
          const isWrong = wrongId === shape.id;
          const showHint = !locked && missCount >= 2 && shape.id === round.target.id;
          return (
            <button
              key={shape.id}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                handlePickShape(shape);
              }}
              className={`kid-btn flex flex-col items-center justify-center gap-2 rounded-[2rem] border-4 py-4 px-2 cursor-pointer ${
                isWrong
                  ? 'animate-wiggle border-amber-400 bg-amber-50'
                  : showHint
                    ? 'border-amber-400 bg-amber-50/70 ring-4 ring-amber-400 animate-pulse'
                    : 'border-sky-200 bg-white hover:border-sky-400'
              }`}
            >
              <ShapeSvg id={shape.id} fill={shape.fill} stroke={shape.stroke} size={84} />
              <span className="font-black text-base sm:text-xl text-slate-700">
                {tVoice(shape.nameClip, lang)}
              </span>
            </button>
          );
        })}
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
