import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../audio/audioManager';

interface ShapesGameProps {
  mascot: MascotId;
  turnMode?: boolean;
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
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const totalRounds = turnMode ? 6 : 5;
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState(() => makeRound());
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongId, setWrongId] = useState<ShapeId | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [matched, setMatched] = useState(false);
  const [locked, setLocked] = useState(false);
  const [completed, setCompleted] = useState(false);

  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const langRef = useRef(lang);
  const wrongTimerRef = useRef<number | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
    };
  }, []);

  const announceRound = useCallback(
    (questionClip: VoiceClipId, isTurnMode: boolean, nextPlayer: TwinPlayer) => {
      setCurrentPrompt(questionClip);
      if (isTurnMode) {
        playVoiceSequence(
          [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow', questionClip],
          langRef.current,
        );
      } else {
        speak(questionClip, true);
      }
    },
    [setCurrentPrompt, speak],
  );

  const startRound = useCallback(
    (nextPlayer: TwinPlayer, isTurnMode: boolean, prevId?: ShapeId) => {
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
      announceRound(next.target.questionClip, isTurnMode, nextPlayer);
    },
    [announceRound],
  );

  useEffect(() => {
    setRoundIdx(0);
    setCompleted(false);
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    startRound('pink', turnMode);
  }, [turnMode, startRound]);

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
      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
      playRandomPraise(lang);

      window.setTimeout(() => {
        if (roundIdx + 1 >= totalRounds) {
          setCompleted(true);
        } else {
          const nextPlayer: TwinPlayer = turnMode
            ? activePlayer === 'pink'
              ? 'yellow'
              : 'pink'
            : 'pink';
          setRoundIdx((r) => r + 1);
          setActivePlayer(nextPlayer);
          startRound(nextPlayer, turnMode, shape.id);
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
      }, 1600);
    }
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    startRound('pink', turnMode);
  };

  const wrongDetail =
    wrongId !== null ? tVoice(`that_shape_${wrongId}` as VoiceClipId, lang) : null;

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full px-3 sm:px-4 py-2 sm:py-3.5 transition-colors ${
        turnMode ? getTurnBgClass(activePlayer) : ''
      }`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto gap-2 portrait:gap-3">
        {/* Progress bar */}
        <div className="flex items-center gap-2 shrink-0">
          {Array.from({ length: totalRounds }).map((_, i) => (
            <div
              key={i}
              className={`h-3 sm:h-3.5 rounded-full transition-all ${
                i < roundIdx
                  ? 'w-7 sm:w-8 bg-amber-400'
                  : i === roundIdx
                    ? 'w-9 sm:w-10 bg-emerald-500'
                    : 'w-3 sm:w-3.5 bg-emerald-200'
              }`}
            />
          ))}
        </div>

        {turnMode && (
          <TurnTakingBar
            activePlayer={activePlayer}
            pinkStars={pinkStars}
            yellowStars={yellowStars}
            cheerCount={cheerCount}
            canSwap={roundIdx === 0 && !locked}
            onCheer={() => setCheerCount((c) => c + 1)}
            onSwapStarter={() => {
              const swapped: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
              setActivePlayer(swapped);
              announceRound(round.target.questionClip, true, swapped);
            }}
          />
        )}

        {/* Mascot + Spoken Prompt */}
        <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-4 py-2 sm:px-5 sm:py-3 shadow-md border-4 border-emerald-200 shrink-0">
          <MascotSvg id={mascot} mood={mood} size={72} className="w-14 h-14 sm:w-[76px] sm:h-[76px]" />
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              speak(round.target.questionClip, true);
            }}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="text-lg sm:text-3xl font-black text-emerald-950">
              {tVoice(round.target.questionClip, lang)}
            </span>
            <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-500 shrink-0" />
          </button>
        </div>

        <TryAgainBanner visible={wrongId !== null} detailText={wrongDetail} />

        {/* Glowing Target Silhouette */}
        <div className="flex-1 min-h-0 flex items-center justify-center my-1">
          <div
            className={`flex items-center justify-center w-44 h-44 portrait:w-56 portrait:h-56 sm:w-52 sm:h-52 rounded-[2.5rem] border-4 border-dashed transition-all ${
              matched
                ? 'bg-emerald-100 border-emerald-400 scale-110 shadow-xl'
                : 'bg-white/80 border-amber-300 shadow-inner'
            }`}
          >
            <ShapeSvg
              id={round.target.id}
              fill={matched ? round.target.fill : '#e2e8f0'}
              stroke={matched ? round.target.stroke : '#94a3b8'}
              size={132}
              dashed={!matched}
            />
          </div>
        </div>

        {/* 3 Big Shape Buttons */}
        <div className="grid grid-cols-3 gap-3 sm:gap-6 w-full max-w-2xl pb-1 shrink-0">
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
                className={`kid-btn flex flex-col items-center justify-center gap-1.5 rounded-[2rem] border-4 py-4 portrait:py-7 sm:py-5 px-2 cursor-pointer ${
                  isWrong
                    ? 'animate-wiggle border-amber-400 bg-amber-50'
                    : showHint
                      ? 'border-amber-400 bg-amber-50/70 ring-4 ring-amber-400 animate-pulse'
                      : 'border-amber-200 bg-white hover:border-amber-400'
                }`}
              >
                <ShapeSvg id={shape.id} fill={shape.fill} stroke={shape.stroke} size={84} />
                <span className="font-black text-sm sm:text-xl text-slate-700">
                  {tVoice(shape.nameClip, lang)}
                </span>
              </button>
            );
          })}
        </div>

        {completed && (
          <RoundCompleteOverlay
            mascot={mascot}
            starsEarned={totalRounds}
            subtitle={
              turnMode
                ? `🩷 ${pinkStars} ⭐ · 💛 ${yellowStars} ⭐`
                : undefined
            }
            onPlayAgain={handlePlayAgain}
            onOpenPhotoBooth={onOpenPhotoBooth}
            onGoHome={onGoHome}
          />
        )}
      </div>
    </div>
  );
};
