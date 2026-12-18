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
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../audio/audioManager';

interface ColorsGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export type ColorId = 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'purple' | 'pink';

export interface ColorItem {
  id: ColorId;
  hex: string;
  border: string;
  questionClip: VoiceClipId;
  nameClip: VoiceClipId;
}

export const COLORS: ColorItem[] = [
  { id: 'red', hex: '#ef4444', border: '#b91c1c', questionClip: 'q_color_red', nameClip: 'color_red' },
  { id: 'blue', hex: '#3b82f6', border: '#1d4ed8', questionClip: 'q_color_blue', nameClip: 'color_blue' },
  { id: 'yellow', hex: '#facc15', border: '#ca8a04', questionClip: 'q_color_yellow', nameClip: 'color_yellow' },
  { id: 'green', hex: '#22c55e', border: '#15803d', questionClip: 'q_color_green', nameClip: 'color_green' },
  { id: 'orange', hex: '#f97316', border: '#c2410c', questionClip: 'q_color_orange', nameClip: 'color_orange' },
  { id: 'purple', hex: '#a855f7', border: '#7e22ce', questionClip: 'q_color_purple', nameClip: 'color_purple' },
  { id: 'pink', hex: '#ec4899', border: '#be185d', questionClip: 'q_color_pink', nameClip: 'color_pink' },
];

export const CONFUSABLE_COLOR_PAIRS: [ColorId, ColorId][] = [
  ['red', 'pink'],
  ['blue', 'purple'],
  ['yellow', 'orange'],
];

const CONFUSABLE_PARTNER: Partial<Record<ColorId, ColorId>> = {
  red: 'pink',
  pink: 'red',
  blue: 'purple',
  purple: 'blue',
  yellow: 'orange',
  orange: 'yellow',
};

export function makeColorRound(roundIndex: number, prevId?: string): {
  target: ColorItem;
  options: ColorItem[];
} {
  const pool = COLORS.filter((c) => c.id !== prevId);
  const target = pool[Math.floor(Math.random() * pool.length)];

  if (roundIndex < 3) {
    const blocked = new Set<ColorId>([target.id]);
    const targetPartner = CONFUSABLE_PARTNER[target.id];
    if (targetPartner) blocked.add(targetPartner);

    const eligible = COLORS.filter((c) => !blocked.has(c.id)).sort(() => Math.random() - 0.5);
    const distractors: ColorItem[] = [];
    for (const candidate of eligible) {
      if (distractors.length >= 3) break;
      const partner = CONFUSABLE_PARTNER[candidate.id];
      if (partner && distractors.some((d) => d.id === partner)) {
        continue;
      }
      distractors.push(candidate);
    }
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);
    return { target, options };
  }

  const distractors = COLORS.filter((c) => c.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

export const ColorsGame: React.FC<ColorsGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const totalRounds = turnMode ? 6 : 5;
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState(() => makeColorRound(0));
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongId, setWrongId] = useState<ColorId | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [poppedId, setPoppedId] = useState<string | null>(null);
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
    (idx: number, nextPlayer: TwinPlayer, isTurnMode: boolean, prevId?: string) => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const next = makeColorRound(idx, prevId);
      setRound(next);
      setMood('idle');
      setWrongId(null);
      setMissCount(0);
      setPoppedId(null);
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
    startRound(0, 'pink', turnMode);
  }, [turnMode, startRound]);

  const handleTapBalloon = (item: ColorItem) => {
    if (locked) return;
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (item.id === round.target.id) {
      setLocked(true);
      setWrongId(null);
      setPoppedId(item.id);
      setMood('cheer');
      playPop(4);
      playSuccessChime();
      onEarnStar();
      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }
      confetti({
        particleCount: 50,
        spread: 65,
        colors: [item.hex, '#facc15', '#ffffff'],
        origin: { y: 0.65 },
      });
      playRandomPraise(lang);

      window.setTimeout(() => {
        if (roundIdx + 1 >= totalRounds) {
          setCompleted(true);
        } else {
          const nextIdx = roundIdx + 1;
          const nextPlayer: TwinPlayer = turnMode
            ? activePlayer === 'pink'
              ? 'yellow'
              : 'pink'
            : 'pink';
          setRoundIdx(nextIdx);
          setActivePlayer(nextPlayer);
          startRound(nextIdx, nextPlayer, turnMode, item.id);
        }
      }, 1350);
    } else {
      setMissCount((c) => c + 1);
      setWrongId(item.id);
      setMood('encourage');
      playGentleTryAgain();
      playVoiceSequence([`that_color_${item.id}` as VoiceClipId, round.target.questionClip], lang);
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
    startRound(0, 'pink', turnMode);
  };

  const wrongDetail =
    wrongId !== null ? tVoice(`that_color_${wrongId}` as VoiceClipId, lang) : null;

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
                    ? 'w-9 sm:w-10 bg-pink-500'
                    : 'w-3 sm:w-3.5 bg-pink-200'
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

        {/* Mascot & Spoken Prompt */}
        <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-4 py-2 sm:px-5 sm:py-3 shadow-md border-4 border-pink-200 shrink-0">
          <MascotSvg id={mascot} mood={mood} size={74} className="w-14 h-14 sm:w-[78px] sm:h-[78px]" />
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              speak(round.target.questionClip, true);
            }}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <span
              className="w-8 h-8 rounded-full border-2 border-white shadow shrink-0"
              style={{ backgroundColor: round.target.hex }}
            />
            <span className="text-lg sm:text-3xl font-black text-slate-800">
              {tVoice(round.target.questionClip, lang)}
            </span>
            <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 text-pink-500 shrink-0" />
          </button>
        </div>

        {/* Visible Try Again Banner */}
        <TryAgainBanner visible={wrongId !== null} detailText={wrongDetail} />

        {/* 4 Big Glossy Balloons */}
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-4 sm:gap-6 w-full max-w-2xl place-items-center my-1">
          {round.options.map((item, idx) => {
            const isPopped = poppedId === item.id;
            const isWrong = wrongId === item.id;
            const showHint = !locked && missCount >= 2 && item.id === round.target.id;
            return (
              <button
                key={item.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleTapBalloon(item);
                }}
                className={`relative flex flex-col items-center justify-center rounded-[3rem] px-3 py-1 transition-all cursor-pointer ${
                  isPopped
                    ? 'scale-125 opacity-0 duration-300'
                    : isWrong
                      ? 'animate-wiggle drop-shadow-[0_0_16px_rgba(251,191,36,0.9)]'
                      : showHint
                        ? 'ring-4 ring-amber-400 bg-amber-100/50 animate-pulse'
                        : 'animate-float-slow hover:scale-105 active:scale-95'
                }`}
                style={!isPopped && !isWrong && !showHint ? { animationDelay: `${idx * 220}ms` } : undefined}
                aria-label={tVoice(item.nameClip, lang)}
              >
                <svg width="150" height="176" viewBox="0 0 136 162" className="drop-shadow-lg w-32 h-40 portrait:w-40 portrait:h-48 sm:w-40 sm:h-48">
                  <path
                    d="M68 124 Q60 142 72 158"
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  <polygon points="62,122 74,122 68,113" fill={item.border} />
                  <ellipse
                    cx="68"
                    cy="64"
                    rx="52"
                    ry="58"
                    fill={item.hex}
                    stroke={item.border}
                    strokeWidth="5"
                  />
                  <ellipse
                    cx="48"
                    cy="42"
                    rx="12"
                    ry="20"
                    transform="rotate(-20 48 42)"
                    fill="#ffffff"
                    opacity="0.4"
                  />
                  <circle cx="53" cy="64" r="5" fill="#1e293b" />
                  <circle cx="83" cy="64" r="5" fill="#1e293b" />
                  <path
                    d="M57 76 Q68 86 79 76"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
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
