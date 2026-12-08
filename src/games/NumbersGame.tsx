import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoice, playVoiceSequence } from '../audio/audioManager';

interface NumbersGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

const TOTAL_ROUNDS = 5;
const ITEM_EMOJIS = ['🐠', '⭐', '🍎', '🍓', '🦆', '🎈', '🧁', '🦋'];

interface RoundData {
  target: number;
  emoji: string;
  options: number[];
}

function makeRound(roundIndex: number): RoundData {
  const maxNum = roundIndex < 2 ? 5 : 8;
  const target = Math.floor(Math.random() * maxNum) + 1;
  const emoji = ITEM_EMOJIS[Math.floor(Math.random() * ITEM_EMOJIS.length)];

  const opts = new Set<number>([target]);
  while (opts.size < 3) {
    const candidate = Math.floor(Math.random() * Math.max(6, maxNum)) + 1;
    opts.add(candidate);
  }
  const options = Array.from(opts).sort(() => Math.random() - 0.5);
  return { target, emoji, options };
}

export const NumbersGame: React.FC<NumbersGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState<RoundData>(() => makeRound(0));
  const [countedIndices, setCountedIndices] = useState<number[]>([]);
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongOption, setWrongOption] = useState<number | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [locked, setLocked] = useState(false);
  const [completed, setCompleted] = useState(false);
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

  const startRound = useCallback(
    (idx: number) => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const next = makeRound(idx);
      setRound(next);
      setCountedIndices([]);
      setReviewCount(null);
      setMood('idle');
      setWrongOption(null);
      setMissCount(0);
      setLocked(false);
      speak('q_count', true);
    },
    [speak],
  );

  useEffect(() => {
    speak('q_count', true);
  }, [speak]);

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

      if (roundIdx + 1 >= TOTAL_ROUNDS) {
        setCompleted(true);
      } else {
        const nextIdx = roundIdx + 1;
        setRoundIdx(nextIdx);
        startRound(nextIdx);
      }
    } else {
      setMissCount((c) => c + 1);
      setWrongOption(num);
      setMood('encourage');
      playGentleTryAgain();
      // Positive label ("That's XXX!") + positive redirect ("How many are there? Let's count!")
      playVoiceSequence([`that_num_${num}` as VoiceClipId, 'q_count'], lang);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongOption(null);
        setMood('idle');
      }, 700);
    }
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    startRound(0);
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-3xl mx-auto px-4 py-3 sm:py-5">
      {/* Progress dots */}
      <div className="flex items-center gap-2">
        {Array.from({ length: TOTAL_ROUNDS }).map((_, i) => (
          <div
            key={i}
            className={`h-3.5 rounded-full transition-all ${
              i < roundIdx
                ? 'w-8 bg-amber-400'
                : i === roundIdx
                  ? 'w-10 bg-sky-500'
                  : 'w-3.5 bg-sky-200'
            }`}
          />
        ))}
      </div>

      {/* Mascot & Prompt Banner */}
      <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-5 py-3 shadow-md border-4 border-sky-200">
        <MascotSvg id={mascot} mood={mood} size={82} />
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            speak('q_count', true);
          }}
          className="flex items-center gap-2 text-left cursor-pointer"
        >
          <span className="text-xl sm:text-3xl font-black text-sky-900">
            {reviewCount !== null ? `${reviewCount}!` : tVoice('q_count', lang)}
          </span>
          <Volume2 className="w-7 h-7 text-sky-500 shrink-0" />
        </button>
      </div>

      {/* Countable Objects Grid */}
      <div className="flex-1 flex items-center justify-center w-full my-3">
        <div
          className={`flex flex-wrap items-center justify-center gap-4 sm:gap-6 bg-white/75 rounded-[2.5rem] border-4 shadow-inner p-6 sm:p-8 w-full max-w-xl min-h-[190px] transition-all ${
            !locked && (wrongOption !== null || missCount >= 2)
              ? 'border-amber-300 ring-4 ring-amber-200 animate-pulse'
              : 'border-white'
          }`}
        >
          {Array.from({ length: round.target }).map((_, i) => {
            const countedOrder = countedIndices.indexOf(i);
            const isCounted = countedOrder !== -1;
            const isActiveReview = reviewCount === i + 1;
            return (
              <button
                key={`${roundIdx}-${i}`}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleTapItem(i);
                }}
                className={`relative flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-3xl transition-transform cursor-pointer ${
                  isActiveReview
                    ? 'bg-emerald-200 ring-4 ring-emerald-500 scale-125 shadow-lg'
                    : isCounted
                      ? 'bg-yellow-100 ring-4 ring-yellow-400 scale-110'
                      : 'bg-sky-50 hover:scale-105'
                }`}
              >
                <span className="text-5xl sm:text-6xl leading-none">{round.emoji}</span>
                {isCounted && (
                  <span
                    className={`absolute -top-2 -right-2 w-8 h-8 rounded-full font-black text-lg flex items-center justify-center shadow ${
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
      <div className="grid grid-cols-3 gap-4 sm:gap-6 w-full max-w-lg pb-2">
        {round.options.map((num) => {
          const isWrong = wrongOption === num;
          const showHint = !locked && missCount >= 2 && num === round.target;
          return (
            <button
              key={num}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                handlePickNumber(num);
              }}
              className={`kid-btn rounded-[2rem] py-5 sm:py-7 text-5xl sm:text-6xl font-black border-4 cursor-pointer ${
                isWrong
                  ? 'animate-wiggle bg-sky-100 border-sky-400 text-sky-900'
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
          starsEarned={TOTAL_ROUNDS}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
