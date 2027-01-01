import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Eye, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, tUi, tVoice } from '../i18n/translations';
import {
  DEFAULT_MEMORY_PAIRS,
  DEFAULT_MEMORY_PREVIEW_SECONDS,
  MascotId,
  clampMemoryPairs,
  clampMemoryPreviewSeconds,
} from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface MemoryGameProps {
  mascot: MascotId;
  pairCount?: number;
  previewSeconds?: number;
  turnMode?: boolean;
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type CardKind = 'character' | 'shape';
type ShapeKind = 'star' | 'heart' | 'circle' | 'triangle' | 'square';

interface CardTemplate {
  pairId: string;
  kind: CardKind;
  mascotId?: MascotId;
  shapeId?: ShapeKind;
  fill?: string;
  stroke?: string;
  cardBg: string;
  cardBorder: string;
  label: Record<Language, string>;
}

interface DeckCard extends CardTemplate {
  uid: string;
}

const CHARACTER_CARDS: CardTemplate[] = [
  {
    pairId: 'char_finny',
    kind: 'character',
    mascotId: 'finny',
    cardBg: 'bg-sky-100',
    cardBorder: 'border-sky-400',
    label: { yue: '小鯊魚', en: 'Finny' },
  },
  {
    pairId: 'char_mimi',
    kind: 'character',
    mascotId: 'mimi',
    cardBg: 'bg-purple-100',
    cardBorder: 'border-purple-400',
    label: { yue: '米米兔', en: 'Mimi' },
  },
  {
    pairId: 'char_pip',
    kind: 'character',
    mascotId: 'pip',
    cardBg: 'bg-pink-100',
    cardBorder: 'border-pink-400',
    label: { yue: '星星狐', en: 'Pip' },
  },
];

const SHAPE_CARDS: CardTemplate[] = [
  {
    pairId: 'shape_star',
    kind: 'shape',
    shapeId: 'star',
    fill: '#facc15',
    stroke: '#ca8a04',
    cardBg: 'bg-amber-50',
    cardBorder: 'border-amber-400',
    label: { yue: '星形', en: 'Star' },
  },
  {
    pairId: 'shape_heart',
    kind: 'shape',
    shapeId: 'heart',
    fill: '#f43f5e',
    stroke: '#be123c',
    cardBg: 'bg-rose-50',
    cardBorder: 'border-rose-400',
    label: { yue: '心形', en: 'Heart' },
  },
  {
    pairId: 'shape_circle',
    kind: 'shape',
    shapeId: 'circle',
    fill: '#38bdf8',
    stroke: '#0284c7',
    cardBg: 'bg-cyan-50',
    cardBorder: 'border-cyan-400',
    label: { yue: '圓形', en: 'Circle' },
  },
  {
    pairId: 'shape_triangle',
    kind: 'shape',
    shapeId: 'triangle',
    fill: '#fb923c',
    stroke: '#ea580c',
    cardBg: 'bg-orange-50',
    cardBorder: 'border-orange-400',
    label: { yue: '三角形', en: 'Triangle' },
  },
  {
    pairId: 'shape_square',
    kind: 'shape',
    shapeId: 'square',
    fill: '#4ade80',
    stroke: '#16a34a',
    cardBg: 'bg-emerald-50',
    cardBorder: 'border-emerald-400',
    label: { yue: '正方形', en: 'Square' },
  },
];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeMemoryDeck(pairCount: number): DeckCard[] {
  const clamped = clampMemoryPairs(pairCount);
  const shuffledChars = shuffleArray(CHARACTER_CARDS);
  const shuffledShapes = shuffleArray(SHAPE_CARDS);

  // Balance cartoon characters and colored shapes so every round includes both
  const charCount = Math.min(shuffledChars.length, Math.max(1, Math.floor(clamped / 2)));
  const pickedChars = shuffledChars.slice(0, charCount);
  const remainingNeeded = clamped - pickedChars.length;
  const pickedShapes = shuffledShapes.slice(0, remainingNeeded);
  const extraChars =
    pickedChars.length + pickedShapes.length < clamped
      ? shuffledChars.slice(charCount, charCount + (clamped - pickedChars.length - pickedShapes.length))
      : [];

  const chosenPairs = [...pickedChars, ...pickedShapes, ...extraChars];
  const doubled: DeckCard[] = chosenPairs.flatMap((item) => [
    { ...item, uid: `${item.pairId}_a` },
    { ...item, uid: `${item.pairId}_b` },
  ]);

  return shuffleArray(doubled);
}

const CuteShapeCardSvg: React.FC<{ shape: ShapeKind; fill: string; stroke: string }> = ({
  shape,
  fill,
  stroke,
}) => (
  <svg viewBox="0 0 100 100" className="w-14 h-14 sm:w-20 sm:h-20 drop-shadow-sm">
    {shape === 'circle' && (
      <circle cx="50" cy="50" r="40" fill={fill} stroke={stroke} strokeWidth="6" />
    )}
    {shape === 'square' && (
      <rect x="14" y="14" width="72" height="72" rx="16" fill={fill} stroke={stroke} strokeWidth="6" />
    )}
    {shape === 'triangle' && (
      <polygon
        points="50,10 90,86 10,86"
        fill={fill}
        stroke={stroke}
        strokeWidth="6"
        strokeLinejoin="round"
      />
    )}
    {shape === 'star' && (
      <polygon
        points="50,8 62,36 93,39 69,59 76,90 50,74 24,90 31,59 7,39 38,36"
        fill={fill}
        stroke={stroke}
        strokeWidth="6"
        strokeLinejoin="round"
      />
    )}
    {shape === 'heart' && (
      <path
        d="M50 86 C20 64 10 46 10 32 C10 18 22 10 34 10 C42 10 47 15 50 21 C53 15 58 10 66 10 C78 10 90 18 90 32 C90 46 80 64 50 86 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="6"
        strokeLinejoin="round"
      />
    )}
    {/* Cute friendly smiling face on shape */}
    <circle cx="40" cy={shape === 'triangle' ? '56' : '47'} r="3.6" fill="#0f172a" />
    <circle cx="60" cy={shape === 'triangle' ? '56' : '47'} r="3.6" fill="#0f172a" />
    <path
      d={
        shape === 'triangle'
          ? 'M42 66 Q50 74 58 66'
          : 'M42 57 Q50 65 58 57'
      }
      fill="none"
      stroke="#0f172a"
      strokeWidth="3.5"
      strokeLinecap="round"
    />
  </svg>
);

export const MemoryGame: React.FC<MemoryGameProps> = ({
  mascot,
  pairCount = DEFAULT_MEMORY_PAIRS,
  previewSeconds = DEFAULT_MEMORY_PREVIEW_SECONDS,
  turnMode = false,
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const effectivePairs = clampMemoryPairs(pairCount);
  const effectivePreviewSeconds = clampMemoryPreviewSeconds(previewSeconds);
  const { lang, speak } = useLanguage();
  const [deck, setDeck] = useState<DeckCard[]>(() => makeMemoryDeck(effectivePairs));
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [completed, setCompleted] = useState(false);
  const [previewTimeLeft, setPreviewTimeLeft] = useState(effectivePreviewSeconds);
  const [roundId, setRoundId] = useState(0);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const activePlayerRef = useRef<TwinPlayer>('pink');
  activePlayerRef.current = activePlayer;
  const wasPreviewingRef = useRef(effectivePreviewSeconds > 0);

  const isPreviewing = previewTimeLeft > 0;

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  const resetGame = useCallback(
    (pairs: number, previewSec: number) => {
      clearTimers();
      setDeck(makeMemoryDeck(pairs));
      setFlippedUids([]);
      setMatchedPairIds([]);
      setChecking(false);
      setMood('idle');
      setCompleted(false);
      setActivePlayer('pink');
      activePlayerRef.current = 'pink';
      setPinkStars(0);
      setYellowStars(0);
      setCheerCount(0);
      wasPreviewingRef.current = previewSec > 0;
      setPreviewTimeLeft(previewSec);
      setRoundId((r) => r + 1);
      speak('memory_intro', true);
    },
    [clearTimers, speak],
  );

  useEffect(() => {
    resetGame(effectivePairs, effectivePreviewSeconds);
  }, [effectivePairs, effectivePreviewSeconds, resetGame]);

  // Initial card preview countdown
  useEffect(() => {
    if (!isPreviewing || paused) return;

    const interval = window.setInterval(() => {
      setPreviewTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isPreviewing, paused, roundId]);

  // Play a gentle pop once when preview transitions from > 0 to 0
  useEffect(() => {
    if (wasPreviewingRef.current && previewTimeLeft === 0) {
      wasPreviewingRef.current = false;
      playPop(1);
    } else if (previewTimeLeft > 0) {
      wasPreviewingRef.current = true;
    }
  }, [previewTimeLeft]);

  const handleCardTap = (card: DeckCard) => {
    if (isPreviewing || checking || completed) return;
    if (flippedUids.includes(card.uid) || matchedPairIds.includes(card.pairId)) return;

    playPop(flippedUids.length === 0 ? 2 : 3);
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length < 2) return;

    setChecking(true);
    const [firstUid, secondUid] = nextFlipped;
    const firstCard = deck.find((c) => c.uid === firstUid);
    const secondCard = deck.find((c) => c.uid === secondUid);
    const turnOwner = activePlayerRef.current;

    if (firstCard && secondCard && firstCard.pairId === secondCard.pairId) {
      const nextMatched = [...matchedPairIds, firstCard.pairId];
      timersRef.current.push(
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          playSuccessChime();
          onEarnStar();
          if (turnMode) {
            if (turnOwner === 'pink') setPinkStars((s) => s + 1);
            else setYellowStars((s) => s + 1);
          }
          setMood('cheer');
          confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 } });
          playRandomPraise(langRef.current);
          setMatchedPairIds(nextMatched);
          setFlippedUids([]);
          setChecking(false);

          if (nextMatched.length >= effectivePairs) {
            timersRef.current.push(
              window.setTimeout(() => {
                if (!mountedRef.current) return;
                setCompleted(true);
              }, 750),
            );
          } else {
            if (turnMode) {
              const nextP: TwinPlayer = turnOwner === 'pink' ? 'yellow' : 'pink';
              setActivePlayer(nextP);
              activePlayerRef.current = nextP;
            }
            timersRef.current.push(
              window.setTimeout(() => {
                if (!mountedRef.current) return;
                setMood('idle');
              }, 900),
            );
          }
        }, 750),
      );
    } else {
      timersRef.current.push(
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setMood('encourage');
          playGentleTryAgain();
        }, 750),
      );
      timersRef.current.push(
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setFlippedUids([]);
          setChecking(false);
          setMood('idle');
          if (turnMode) {
            const nextP: TwinPlayer = turnOwner === 'pink' ? 'yellow' : 'pink';
            setActivePlayer(nextP);
            activePlayerRef.current = nextP;
          }
        }, 1650),
      );
    }
  };

  const gridClasses =
    effectivePairs <= 2
      ? 'grid-cols-2 grid-rows-2 max-w-md'
      : effectivePairs === 3
        ? 'grid-cols-2 grid-rows-3 sm:grid-cols-3 sm:grid-rows-2 max-w-2xl'
        : effectivePairs === 4
          ? 'grid-cols-2 grid-rows-4 sm:grid-cols-4 sm:grid-rows-2 max-w-3xl'
          : effectivePairs <= 6
            ? 'grid-cols-3 grid-rows-4 sm:grid-cols-4 sm:grid-rows-3 max-w-3xl'
            : 'grid-cols-4 grid-rows-4 max-w-3xl';

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-2 sm:py-3 gap-1.5 overflow-hidden ${
        turnMode ? getTurnBgClass(activePlayer) : ''
      }`}
    >
      {turnMode && (
        <div className="w-full shrink-0">
          <TurnTakingBar
            activePlayer={activePlayer}
            pinkStars={pinkStars}
            yellowStars={yellowStars}
            cheerCount={cheerCount}
            onCheer={() => setCheerCount((c) => c + 1)}
            canSwap={matchedPairIds.length === 0 && flippedUids.length === 0}
            onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
          />
        </div>
      )}
      {/* Progress pair dots */}
      <div className="flex items-center gap-2 shrink-0">
        {Array.from({ length: effectivePairs }).map((_, i) => (
          <div
            key={i}
            className={`h-3 sm:h-3.5 rounded-full transition-all ${
              i < matchedPairIds.length
                ? 'w-7 sm:w-8 bg-emerald-400'
                : i === matchedPairIds.length
                  ? 'w-9 sm:w-10 bg-indigo-500'
                  : 'w-3 sm:w-3.5 bg-indigo-200'
            }`}
          />
        ))}
      </div>

      {/* Mascot & Prompt Banner */}
      <div className="flex items-center gap-2.5 sm:gap-5 bg-white/90 rounded-2xl sm:rounded-3xl py-1.5 px-3 sm:py-2.5 sm:px-5 shadow-md border-4 border-indigo-200 shrink-0">
        <MascotSvg
          id={mascot}
          mood={isPreviewing ? 'happy' : mood}
          size={70}
          className="w-12 h-12 sm:w-[70px] sm:h-[70px]"
        />
        {isPreviewing ? (
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 sm:w-7 sm:h-7 text-amber-500 shrink-0" />
            <span className="text-base sm:text-2xl font-black text-indigo-950">
              {tUi('memoryPreviewPrompt', lang)}
            </span>
            <span
              className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-black text-sm sm:text-xl text-white shrink-0 ${
                previewTimeLeft <= 2
                  ? 'bg-rose-500 animate-pulse'
                  : 'bg-amber-500'
              }`}
              aria-live="polite"
            >
              {previewTimeLeft}
              {tUi('secondsShort', lang)}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => speak('memory_intro', true)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="text-base sm:text-2xl font-black text-indigo-950">
              {tVoice('memory_intro', lang)}
            </span>
            <Volume2 className="w-5 h-5 sm:w-7 sm:h-7 text-indigo-500 shrink-0" />
          </button>
        )}
      </div>

      {/* Flipping Card Grid */}
      <div className="flex-1 min-h-0 flex items-center justify-center w-full">
        <div className={`grid ${gridClasses} gap-2 sm:gap-4 w-full h-full max-h-[540px]`}>
          {deck.map((card) => {
            const isMatched = matchedPairIds.includes(card.pairId);
            const isFlipped = isPreviewing || isMatched || flippedUids.includes(card.uid);

            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardTap(card)}
                disabled={isMatched || isPreviewing}
                aria-label={isFlipped ? card.label[lang] : 'Memory card'}
                className={`memory-card-perspective w-full h-full min-h-0 ${
                  isMatched || isPreviewing ? 'cursor-default' : 'cursor-pointer'
                } focus:outline-none`}
              >
                <div className={`memory-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
                  {/* Card Back (face-down) */}
                  <div className="memory-card-face memory-card-back rounded-[1.5rem] sm:rounded-[1.75rem] bg-gradient-to-br from-indigo-400 via-violet-400 to-purple-500 border-4 border-indigo-600 shadow-lg flex flex-col items-center justify-center gap-0.5 hover:brightness-105">
                    <span className="text-3xl sm:text-5xl drop-shadow">⭐</span>
                    <span className="text-xs sm:text-sm font-black text-white/90 tracking-wide">
                      ?
                    </span>
                  </div>

                  {/* Card Front (face-up) */}
                  <div
                    className={`memory-card-face memory-card-front rounded-[1.75rem] ${card.cardBg} border-4 ${
                      isMatched
                        ? 'border-emerald-400 ring-4 ring-emerald-300 shadow-xl'
                        : card.cardBorder
                    } shadow-lg flex flex-col items-center justify-center gap-1 p-2`}
                  >
                    {card.kind === 'character' && card.mascotId ? (
                      <MascotSvg
                        id={card.mascotId}
                        mood={isMatched ? 'cheer' : 'happy'}
                        size={76}
                        className="w-14 h-14 sm:w-20 sm:h-20"
                      />
                    ) : (
                      card.shapeId && (
                        <CuteShapeCardSvg
                          shape={card.shapeId}
                          fill={card.fill || '#38bdf8'}
                          stroke={card.stroke || '#0284c7'}
                        />
                      )
                    )}
                    <span className="font-black text-xs sm:text-base text-slate-800 leading-tight truncate max-w-full px-1">
                      {card.label[lang]}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={effectivePairs}
          onPlayAgain={() => resetGame(effectivePairs, effectivePreviewSeconds)}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
