import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoice, playVoiceSequence } from '../audio/audioManager';

interface NumbersGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

const ITEM_EMOJIS = ['🐠', '⭐', '🍎', '🍓', '🦆', '🎈', '🧁', '🦋'];

export interface NumberRoundData {
  target: number;
  emoji: string;
  options: number[];
}

export function makeNumberRound(roundIndex: number): NumberRoundData {
  const maxNum = roundIndex < 2 ? 5 : 8;
  const target = Math.floor(Math.random() * maxNum) + 1;
  const emoji = ITEM_EMOJIS[Math.floor(Math.random() * ITEM_EMOJIS.length)];

  const maxOption = Math.max(maxNum, target + 2);
  const nearCandidates = [-2, -1, 1, 2]
    .map((delta) => target + delta)
    .filter((n) => n >= 1 && n <= maxOption)
    .sort(() => Math.random() - 0.5);

  const opts = new Set<number>([target]);
  for (const candidate of nearCandidates) {
    if (opts.size >= 3) break;
    opts.add(candidate);
  }
  const options = Array.from(opts).sort(() => Math.random() - 0.5);
  return { target, emoji, options };
}

export const NumbersGame: React.FC<NumbersGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const totalRounds = turnMode ? 6 : 5;
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState<NumberRoundData>(() => makeNumberRound(0));
  const [countedIndices, setCountedIndices] = useState<number[]>([]);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongOption, setWrongOption] = useState<number | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [locked, setLocked] = useState(false);
  const [completed, setCompleted] = useState(false);

  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const wrongTimerRef = useRef<number | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
    };
  }, []);

  const announceRound = useCallback(
    (isTurnMode: boolean, nextPlayer: TwinPlayer) => {
      setCurrentPrompt('q_count');
      if (isTurnMode) {
        playVoiceSequence(
          [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow', 'q_count'],
          langRef.current,
        );
      } else {
        speak('q_count', true);
      }
    },
    [setCurrentPrompt, speak],
  );

  const startRound = useCallback(
    (idx: number, nextPlayer: TwinPlayer, isTurnMode: boolean) => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const next = makeNumberRound(idx);
      setRound(next);
      setCountedIndices([]);
      setReviewCount(null);
      setMood('idle');
      setWrongOption(null);
      setMissCount(0);
      setLocked(false);
      announceRound(isTurnMode, nextPlayer);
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

  const handleTapItem = (idx: number) => {
    if (locked) return;
    setCountedIndices((prev) => {
      const next = prev.includes(idx) ? prev : [...prev, idx];
      const countNum = Math.min(next.length, 10);
      playPop(countNum);
      speak(`num_${countNum}` as VoiceClipId, false);
      return next;
    });
  };

  const handlePickNumber = async (num: number) => {
    if (locked) return;
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (num === round.target) {
      setLocked(true);
      setWrongOption(null);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });

      // Brief celebration praise first
      await playRandomPraise(langRef.current);
      if (!mountedRef.current) return;

      // Count 1 by 1 quickly with audio & visual highlight up to the correct number!
      setCountedIndices([]);
      for (let step = 1; step <= round.target; step++) {
        if (!mountedRef.current) return;
        setReviewCount(step);
        setCountedIndices(Array.from({ length: step }, (_, i) => i));
        playPop(step);
        await playVoice(`num_${step}` as VoiceClipId, langRef.current, 1.45);
        if (!mountedRef.current) return;
        await new Promise((r) => window.setTimeout(r, 40));
      }

      if (!mountedRef.current) return;
      await new Promise((r) => window.setTimeout(r, 200));
      if (!mountedRef.current) return;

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
        startRound(nextIdx, nextPlayer, turnMode);
      }
    } else {
      setMissCount((c) => c + 1);
      setWrongOption(num);
      setMood('encourage');
      playGentleTryAgain();
      playVoiceSequence([`that_num_${num}` as VoiceClipId, 'q_count'], lang);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongOption(null);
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
    wrongOption !== null ? tVoice(`that_num_${wrongOption}` as VoiceClipId, lang) : null;

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full px-3 sm:px-4 py-2 sm:py-3.5 transition-colors ${
        turnMode ? getTurnBgClass(activePlayer) : ''
      }`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto gap-2 portrait:gap-3">
        {/* Progress dots */}
        <div className="flex items-center gap-2 shrink-0">
          {Array.from({ length: totalRounds }).map((_, i) => (
            <div
              key={i}
              className={`h-3 sm:h-3.5 rounded-full transition-all ${
                i < roundIdx
                  ? 'w-7 sm:w-8 bg-amber-400'
                  : i === roundIdx
                    ? 'w-9 sm:w-10 bg-amber-500'
                    : 'w-3 sm:w-3.5 bg-amber-200'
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
            canSwap={roundIdx === 0 && !locked && countedIndices.length === 0}
            onCheer={() => setCheerCount((c) => c + 1)}
            onSwapStarter={() => {
              const swapped: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
              setActivePlayer(swapped);
              announceRound(true, swapped);
            }}
          />
        )}

        {/* Mascot & Prompt Banner */}
        <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-4 py-2 sm:px-5 sm:py-3 shadow-md border-4 border-amber-200 shrink-0">
          <MascotSvg id={mascot} mood={mood} size={74} className="w-14 h-14 sm:w-[78px] sm:h-[78px]" />
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              speak('q_count', true);
            }}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="text-lg sm:text-3xl font-black text-sky-900">
              {reviewCount !== null ? `${reviewCount}!` : tVoice('q_count', lang)}
            </span>
            <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 text-amber-500 shrink-0" />
          </button>
        </div>

        {/* Visible Try Again Banner */}
        <TryAgainBanner visible={wrongOption !== null} detailText={wrongDetail} />

        {/* Countable Objects Grid */}
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center w-full gap-2">
          <div
            className={`relative flex flex-wrap items-center justify-center gap-3 sm:gap-5 bg-white/85 rounded-[2.25rem] border-4 shadow-inner p-4 sm:p-7 w-full max-w-2xl h-full max-h-[380px] portrait:max-h-[440px] min-h-[160px] transition-all ${
              !locked && (wrongOption !== null || missCount >= 2)
                ? 'border-amber-300 ring-4 ring-amber-200 animate-pulse'
                : 'border-white'
            }`}
          >
            {countedIndices.length === 0 && !locked && (
              <div className="w-full text-center -mt-1 mb-0.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border-2 border-amber-300 px-3 py-0.5 text-xs sm:text-sm font-black text-amber-900 animate-bounce">
                  👆 {tUi('tapToCountHint', lang)}
                </span>
              </div>
            )}

            {Array.from({ length: round.target }).map((_, i) => {
              const countedOrder = countedIndices.indexOf(i);
              const isCounted = countedOrder !== -1;
              const isActiveReview = reviewCount === i + 1;
              return (
                <button
                  key={`${roundIdx}-${i}`}
                  type="button"
                  data-testid={`count-item-${i}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleTapItem(i);
                  }}
                  className={`relative flex items-center justify-center w-20 h-20 portrait:w-24 portrait:h-24 sm:w-24 sm:h-24 rounded-3xl transition-transform cursor-pointer ${
                    isActiveReview
                      ? 'bg-emerald-200 ring-4 ring-emerald-500 scale-125 shadow-lg'
                      : isCounted
                        ? 'bg-yellow-100 ring-4 ring-yellow-400 scale-110'
                        : 'bg-sky-50 hover:scale-105'
                  }`}
                >
                  <span className="text-5xl portrait:text-6xl sm:text-6xl leading-none">{round.emoji}</span>
                  {isCounted && (
                    <span
                      className={`absolute -top-2 -right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full font-black text-base sm:text-lg flex items-center justify-center shadow ${
                        isActiveReview
                          ? 'bg-emerald-500 text-white scale-110'
                          : 'bg-amber-400 text-amber-950'
                      }`}
                    >
                      {countedOrder + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Big Number Choice Buttons */}
        <div className="grid grid-cols-3 gap-3 sm:gap-6 w-full max-w-xl pb-1 shrink-0">
          {round.options.map((num) => {
            const isWrong = wrongOption === num;
            const showHint = !locked && missCount >= 2 && num === round.target;
            return (
              <button
                key={num}
                type="button"
                data-testid={`number-option-${num}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handlePickNumber(num);
                }}
                className={`kid-btn rounded-[2rem] py-5 portrait:py-8 sm:py-6 text-5xl portrait:text-6xl sm:text-6xl font-black border-4 cursor-pointer ${
                  isWrong
                    ? 'animate-wiggle bg-amber-100 border-amber-400 text-amber-900'
                    : showHint
                      ? 'bg-gradient-to-b from-amber-300 to-amber-400 border-emerald-500 text-amber-950 ring-4 ring-emerald-400 animate-pulse'
                      : 'bg-gradient-to-b from-amber-300 to-amber-400 border-amber-500 text-amber-950 hover:brightness-105'
                }`}
              >
                {num}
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
