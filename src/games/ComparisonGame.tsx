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

interface ComparisonGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type ComparisonKind = 'bigger' | 'smaller' | 'more' | 'less' | 'taller' | 'longer';

interface ComparisonRound {
  kind: ComparisonKind;
  questionClip: VoiceClipId;
  emoji: string;
  correctSide: 'left' | 'right';
}

const SCENARIOS: { kind: ComparisonKind; questionClip: VoiceClipId; emojis: string[] }[] = [
  { kind: 'bigger', questionClip: 'q_bigger', emojis: ['🐘', '🐳', '🍉', '🐻', '🎈'] },
  { kind: 'smaller', questionClip: 'q_smaller', emojis: ['🐥', '🍓', '🐝', '🐭', '⭐'] },
  { kind: 'more', questionClip: 'q_more', emojis: ['🍎', '⭐', '🐠', '🍪', '🌸'] },
  { kind: 'less', questionClip: 'q_less', emojis: ['🍌', '🧁', '🦋', '🎈', '🍓'] },
  { kind: 'taller', questionClip: 'q_taller', emojis: ['🦒', '🌲', '🚀', '🏰'] },
  { kind: 'longer', questionClip: 'q_longer', emojis: ['🚂', '🐛', '🌈', '🖍️'] },
];

const TAPPED_OTHER_SIDE_CLIP: Record<ComparisonKind, VoiceClipId> = {
  bigger: 'ans_smaller',
  smaller: 'ans_bigger',
  more: 'ans_less',
  less: 'ans_more',
  taller: 'ans_shorter_height',
  longer: 'ans_shorter_len',
};

function makeRound(roundIdx: number): ComparisonRound {
  const scenario = SCENARIOS[(roundIdx + Math.floor(Math.random() * 2)) % SCENARIOS.length];
  const emoji = scenario.emojis[Math.floor(Math.random() * scenario.emojis.length)];
  const correctSide = Math.random() < 0.5 ? 'left' : 'right';
  return {
    kind: scenario.kind,
    questionClip: scenario.questionClip,
    emoji,
    correctSide,
  };
}

export const ComparisonGame: React.FC<ComparisonGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const totalRounds = turnMode ? 6 : 5;
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [round, setRound] = useState<ComparisonRound>(() => makeRound(0));
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongSide, setWrongSide] = useState<'left' | 'right' | null>(null);
  const [missCount, setMissCount] = useState(0);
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
    (idx: number, nextPlayer: TwinPlayer, isTurnMode: boolean) => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const next = makeRound(idx);
      setRound(next);
      setMood('idle');
      setWrongSide(null);
      setMissCount(0);
      setLocked(false);
      announceRound(next.questionClip, isTurnMode, nextPlayer);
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

  const handlePick = (side: 'left' | 'right') => {
    if (locked) return;
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (side === round.correctSide) {
      setLocked(true);
      setWrongSide(null);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 } });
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
          startRound(nextIdx, nextPlayer, turnMode);
        }
      }, 1350);
    } else {
      setMissCount((c) => c + 1);
      setWrongSide(side);
      setMood('encourage');
      playGentleTryAgain();
      playVoiceSequence([TAPPED_OTHER_SIDE_CLIP[round.kind], round.questionClip], lang);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongSide(null);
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

  const renderSideContent = (side: 'left' | 'right') => {
    const isGreater =
      round.kind === 'bigger' || round.kind === 'more' || round.kind === 'taller' || round.kind === 'longer'
        ? side === round.correctSide
        : side !== round.correctSide;

    if (round.kind === 'bigger' || round.kind === 'smaller') {
      return (
        <span
          className="leading-none transition-transform"
          style={{ fontSize: isGreater ? '6.5rem' : '2.7rem' }}
        >
          {round.emoji}
        </span>
      );
    }

    if (round.kind === 'more' || round.kind === 'less') {
      const count = isGreater ? 6 : 2;
      return (
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-[160px]">
          {Array.from({ length: count }).map((_, i) => (
            <span key={i} className="text-4xl sm:text-5xl leading-none">
              {round.emoji}
            </span>
          ))}
        </div>
      );
    }

    if (round.kind === 'taller') {
      const blocks = isGreater ? 5 : 2;
      return (
        <div className="flex flex-col items-center justify-end h-44 gap-1">
          <span className="text-4xl">{round.emoji}</span>
          {Array.from({ length: blocks }).map((_, i) => (
            <div
              key={i}
              className="w-16 h-5 sm:h-6 rounded-lg bg-gradient-to-r from-amber-400 to-orange-400 border-2 border-orange-500 shadow-sm"
            />
          ))}
        </div>
      );
    }

    const segments = isGreater ? 5 : 2;
    return (
      <div className="flex items-center justify-center gap-1">
        <span className="text-4xl">{round.emoji}</span>
        {Array.from({ length: segments }).map((_, i) => (
          <div
            key={i}
            className="w-6 sm:w-9 h-8 sm:h-9 rounded-lg bg-gradient-to-b from-amber-400 to-orange-500 border-2 border-orange-600 shadow-sm"
          />
        ))}
      </div>
    );
  };

  const wrongDetail =
    wrongSide !== null ? tVoice(TAPPED_OTHER_SIDE_CLIP[round.kind], lang) : null;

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
                    ? 'w-9 sm:w-10 bg-violet-500'
                    : 'w-3 sm:w-3.5 bg-violet-200'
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
              announceRound(round.questionClip, true, swapped);
            }}
          />
        )}

        {/* Prompt */}
        <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-4 py-2 sm:px-5 sm:py-3 shadow-md border-4 border-violet-200 shrink-0">
          <MascotSvg id={mascot} mood={mood} size={74} className="w-14 h-14 sm:w-[78px] sm:h-[78px]" />
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              speak(round.questionClip, true);
            }}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <span className="text-lg sm:text-3xl font-black text-violet-950">
              {tVoice(round.questionClip, lang)}
            </span>
            <Volume2 className="w-6 h-6 sm:w-7 sm:h-7 text-violet-500 shrink-0" />
          </button>
        </div>

        <TryAgainBanner visible={wrongSide !== null} detailText={wrongDetail} />

        {/* Side-by-side comparison cards */}
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 sm:gap-8 w-full max-w-3xl items-center my-1">
          {(['left', 'right'] as const).map((side) => {
            const isWrong = wrongSide === side;
            const showHint = !locked && missCount >= 2 && side === round.correctSide;
            return (
              <button
                key={side}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handlePick(side);
                }}
                className={`kid-btn flex items-center justify-center h-full max-h-96 portrait:max-h-[460px] min-h-0 rounded-[2rem] sm:rounded-[2.5rem] border-4 p-3 sm:p-4 cursor-pointer overflow-hidden ${
                  isWrong
                    ? 'animate-wiggle border-amber-400 bg-amber-50'
                    : showHint
                      ? 'border-amber-400 bg-amber-50/60 ring-4 ring-amber-400 animate-pulse'
                      : 'border-violet-300 bg-white hover:border-violet-500'
                }`}
              >
                {renderSideContent(side)}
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
