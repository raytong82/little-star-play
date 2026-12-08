import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../audio/audioManager';

interface ColorsGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface ColorItem {
  id: 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'purple' | 'pink';
  hex: string;
  border: string;
  questionClip: VoiceClipId;
  nameClip: VoiceClipId;
}

const COLORS: ColorItem[] = [
  { id: 'red', hex: '#ef4444', border: '#b91c1c', questionClip: 'q_color_red', nameClip: 'color_red' },
  { id: 'blue', hex: '#3b82f6', border: '#1d4ed8', questionClip: 'q_color_blue', nameClip: 'color_blue' },
  { id: 'yellow', hex: '#facc15', border: '#ca8a04', questionClip: 'q_color_yellow', nameClip: 'color_yellow' },
  { id: 'green', hex: '#22c55e', border: '#15803d', questionClip: 'q_color_green', nameClip: 'color_green' },
  { id: 'orange', hex: '#f97316', border: '#c2410c', questionClip: 'q_color_orange', nameClip: 'color_orange' },
  { id: 'purple', hex: '#a855f7', border: '#7e22ce', questionClip: 'q_color_purple', nameClip: 'color_purple' },
  { id: 'pink', hex: '#ec4899', border: '#be185d', questionClip: 'q_color_pink', nameClip: 'color_pink' },
];

const TOTAL_ROUNDS = 5;

function makeRound(prevId?: string) {
  const pool = COLORS.filter((c) => c.id !== prevId);
  const target = pool[Math.floor(Math.random() * pool.length)];
  const distractors = COLORS.filter((c) => c.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

export const ColorsGame: React.FC<ColorsGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState(() => makeRound());
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [poppedId, setPoppedId] = useState<string | null>(null);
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
    (prevId?: string) => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const next = makeRound(prevId);
      setRound(next);
      setMood('idle');
      setWrongId(null);
      setMissCount(0);
      setPoppedId(null);
      setLocked(false);
      speak(next.target.questionClip, true);
    },
    [speak],
  );

  useEffect(() => {
    speak(round.target.questionClip, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      confetti({
        particleCount: 50,
        spread: 65,
        colors: [item.hex, '#facc15', '#ffffff'],
        origin: { y: 0.65 },
      });
      playRandomPraise(lang);

      window.setTimeout(() => {
        if (roundIdx + 1 >= TOTAL_ROUNDS) {
          setCompleted(true);
        } else {
          setRoundIdx((r) => r + 1);
          startRound(item.id);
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
                  ? 'w-10 bg-pink-500'
                  : 'w-3.5 bg-pink-200'
            }`}
          />
        ))}
      </div>

      {/* Mascot & Spoken Prompt */}
      <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-5 py-3 shadow-md border-4 border-pink-200">
        <MascotSvg id={mascot} mood={mood} size={82} />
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
          <span className="text-xl sm:text-3xl font-black text-slate-800">
            {tVoice(round.target.questionClip, lang)}
          </span>
          <Volume2 className="w-7 h-7 text-pink-500 shrink-0" />
        </button>
      </div>

      {/* 4 Big Glossy Balloons */}
      <div className="flex-1 grid grid-cols-2 gap-5 sm:gap-8 w-full max-w-xl place-items-center my-4">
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
              <svg width="136" height="162" viewBox="0 0 136 162" className="drop-shadow-lg">
                {/* Balloon string */}
                <path
                  d="M68 124 Q60 142 72 158"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {/* Balloon knot */}
                <polygon points="62,122 74,122 68,113" fill={item.border} />
                {/* Balloon body */}
                <ellipse
                  cx="68"
                  cy="64"
                  rx="52"
                  ry="58"
                  fill={item.hex}
                  stroke={item.border}
                  strokeWidth="5"
                />
                {/* Glossy highlight */}
                <ellipse
                  cx="48"
                  cy="42"
                  rx="12"
                  ry="20"
                  transform="rotate(-20 48 42)"
                  fill="#ffffff"
                  opacity="0.4"
                />
                {/* Cute smiley face on balloon */}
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
          starsEarned={TOTAL_ROUNDS}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
