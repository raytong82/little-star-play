import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Timer, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, tUi, tVoice } from '../i18n/translations';
import {
  DEFAULT_WHACK_SHOW_SECONDS,
  MascotId,
  clampWhackShowSeconds,
} from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playPop, playSuccessChime, playWhackBonk } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface WhackAMoleGameProps {
  mascot: MascotId;
  showSeconds?: number;
  mode?: '1p' | '2p';
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type WhackCharId = 'mole' | 'finny' | 'mimi' | 'pip' | 'frog' | 'duck';

interface WhackCharMeta {
  id: WhackCharId;
  emoji: string;
  label: Record<Language, string>;
}

const CHARACTERS: WhackCharMeta[] = [
  { id: 'mole', emoji: '🐹', label: { yue: '地鼠', en: 'Mole' } },
  { id: 'finny', emoji: '🦈', label: { yue: '小鯊魚', en: 'Finny' } },
  { id: 'mimi', emoji: '🐰', label: { yue: '米米兔', en: 'Mimi' } },
  { id: 'pip', emoji: '🦊', label: { yue: '星星狐', en: 'Pip' } },
  { id: 'frog', emoji: '🐸', label: { yue: '青蛙', en: 'Frog' } },
  { id: 'duck', emoji: '🐥', label: { yue: '小鴨', en: 'Duck' } },
];

type HoleStatus = 'hidden' | 'up' | 'dizzy';

interface HoleState {
  status: HoleStatus;
  remainingMs: number;
  hitId: number;
}

const HOLE_COUNT = 6;
const TARGET_HITS_1P = 10;
const TARGET_HITS_2P = 16;
const TICK_MS = 100;
const DIZZY_DURATION_MS = 950;

function createInitialHoles(): HoleState[] {
  return Array.from({ length: HOLE_COUNT }, () => ({
    status: 'hidden',
    remainingMs: 0,
    hitId: 0,
  }));
}

const DizzyOverlay: React.FC = () => (
  <g>
    {/* Spinning dizzy halo swirl + stars above head */}
    <ellipse
      cx="70"
      cy="16"
      rx="30"
      ry="8"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="3.5"
      strokeDasharray="10 6"
    />
    <g style={{ transformOrigin: '70px 16px' }} className="animate-dizzy-spin">
      <polygon
        points="40,14 42.5,19 48,19.5 44,23 45,28.5 40,25.5 35,28.5 36,23 32,19.5 37.5,19"
        fill="#facc15"
        stroke="#b45309"
        strokeWidth="1.5"
      />
      <polygon
        points="100,10 102.5,15 108,15.5 104,19 105,24.5 100,21.5 95,24.5 96,19 92,15.5 97.5,15"
        fill="#fde047"
        stroke="#b45309"
        strokeWidth="1.5"
      />
      <circle cx="70" cy="7" r="4" fill="#fb7185" />
    </g>
  </g>
);

const SpiralEye: React.FC<{ cx: number; cy: number }> = ({ cx, cy }) => (
  <g style={{ transformOrigin: `${cx}px ${cy}px` }} className="animate-dizzy-spin">
    <circle cx={cx} cy={cy} r="8" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
    <path
      d={`M ${cx} ${cy} m -5 0 a 5 5 0 1 1 10 0 a 3.5 3.5 0 1 1 -7 0 a 2 2 0 1 1 4 0`}
      fill="none"
      stroke="#0f172a"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </g>
);

const WhackCharacterSvg: React.FC<{ character: WhackCharId; dizzy: boolean }> = ({
  character,
  dizzy,
}) => {
  const animClass = dizzy ? 'animate-mole-dizzy' : '';

  const renderFace = (eyeY: number, mouthY: number, eyeSpread = 18) => {
    const leftX = 70 - eyeSpread;
    const rightX = 70 + eyeSpread;
    if (dizzy) {
      return (
        <>
          <SpiralEye cx={leftX} cy={eyeY} />
          <SpiralEye cx={rightX} cy={eyeY} />
          <ellipse cx={leftX - 10} cy={eyeY + 12} rx="7" ry="4.5" fill="#fb7185" opacity="0.65" />
          <ellipse cx={rightX + 10} cy={eyeY + 12} rx="7" ry="4.5" fill="#fb7185" opacity="0.65" />
          {/* Cute stunned "o" wavy mouth */}
          <ellipse cx="70" cy={mouthY + 4} rx="7" ry="6" fill="#be123c" stroke="#0f172a" strokeWidth="2.5" />
        </>
      );
    }
    return (
      <>
        <circle cx={leftX} cy={eyeY} r="6.5" fill="#0f172a" />
        <circle cx={leftX + 2} cy={eyeY - 2.2} r="2.2" fill="#ffffff" />
        <circle cx={rightX} cy={eyeY} r="6.5" fill="#0f172a" />
        <circle cx={rightX + 2} cy={eyeY - 2.2} r="2.2" fill="#ffffff" />
        <ellipse cx={leftX - 10} cy={eyeY + 11} rx="6.5" ry="4" fill="#fb7185" opacity="0.55" />
        <ellipse cx={rightX + 10} cy={eyeY + 11} rx="6.5" ry="4" fill="#fb7185" opacity="0.55" />
        <path
          d={`M 60 ${mouthY} Q 70 ${mouthY + 11} 80 ${mouthY}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </>
    );
  };

  if (character === 'finny') {
    return (
      <svg viewBox="0 0 140 145" className={`w-full h-full drop-shadow-md ${animClass}`}>
        {dizzy && <DizzyOverlay />}
        <path d="M58 34 Q72 10 86 36 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" strokeLinejoin="round" />
        <path d="M18 88 Q4 96 22 108 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" strokeLinejoin="round" />
        <path d="M122 88 Q136 96 118 108 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" strokeLinejoin="round" />
        <ellipse cx="70" cy="88" rx="46" ry="46" fill="#38bdf8" stroke="#0284c7" strokeWidth="4.5" />
        <ellipse cx="70" cy="104" rx="33" ry="26" fill="#f0f9ff" />
        <path d="M70 36 l3 6 6.5 1-4.5 4.5 1 6.5-6-3-6 3 1-6.5-4.5-4.5 6.5-1z" fill="#facc15" stroke="#eab308" strokeWidth="2" />
        {renderFace(76, 94)}
      </svg>
    );
  }

  if (character === 'mimi') {
    return (
      <svg viewBox="0 0 140 145" className={`w-full h-full drop-shadow-md ${animClass}`}>
        {dizzy && <DizzyOverlay />}
        <path d="M44 60 Q28 18 46 22 Q58 24 58 56 Z" fill="#a855f7" stroke="#6b21a8" strokeWidth="4" strokeLinejoin="round" />
        <path d="M96 60 Q112 18 94 22 Q82 24 82 56 Z" fill="#a855f7" stroke="#6b21a8" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="38" cy="24" r="6" fill="#f472b6" stroke="#be185d" strokeWidth="2.5" />
        <circle cx="102" cy="24" r="6" fill="#f472b6" stroke="#be185d" strokeWidth="2.5" />
        <ellipse cx="70" cy="92" rx="45" ry="42" fill="#a855f7" stroke="#6b21a8" strokeWidth="4.5" />
        <ellipse cx="70" cy="98" rx="34" ry="30" fill="#ffffff" />
        <ellipse cx="70" cy="98" rx="4.5" ry="3" fill="#f472b6" />
        {renderFace(86, 106, 16)}
      </svg>
    );
  }

  if (character === 'pip') {
    return (
      <svg viewBox="0 0 140 145" className={`w-full h-full drop-shadow-md ${animClass}`}>
        {dizzy && <DizzyOverlay />}
        <path d="M30 70 L24 28 L56 50 Z" fill="#fb7185" stroke="#be123c" strokeWidth="4" strokeLinejoin="round" />
        <path d="M34 60 L31 38 L48 51 Z" fill="#ffe4e6" />
        <path d="M110 70 L116 28 L84 50 Z" fill="#fb7185" stroke="#be123c" strokeWidth="4" strokeLinejoin="round" />
        <path d="M106 60 L109 38 L92 51 Z" fill="#ffe4e6" />
        <path d="M54 44 L58 26 L70 36 L82 26 L86 44 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="70" cy="92" rx="45" ry="42" fill="#fb7185" stroke="#be123c" strokeWidth="4.5" />
        <path d="M29 94 Q48 84 70 100 Q92 84 111 94 Q108 128 70 130 Q32 128 29 94 Z" fill="#fff1f2" />
        <ellipse cx="70" cy="96" rx="5.5" ry="4" fill="#1e293b" />
        {renderFace(82, 105, 17)}
      </svg>
    );
  }

  if (character === 'frog') {
    return (
      <svg viewBox="0 0 140 145" className={`w-full h-full drop-shadow-md ${animClass}`}>
        {dizzy && <DizzyOverlay />}
        {/* Big frog eye bumps */}
        <circle cx="48" cy="58" r="18" fill="#4ade80" stroke="#15803d" strokeWidth="4.5" />
        <circle cx="92" cy="58" r="18" fill="#4ade80" stroke="#15803d" strokeWidth="4.5" />
        {/* Round frog body/head */}
        <ellipse cx="70" cy="96" rx="47" ry="39" fill="#4ade80" stroke="#15803d" strokeWidth="4.5" />
        <ellipse cx="70" cy="110" rx="34" ry="23" fill="#dcfce7" />
        {renderFace(58, 92, 22)}
      </svg>
    );
  }

  if (character === 'duck') {
    return (
      <svg viewBox="0 0 140 145" className={`w-full h-full drop-shadow-md ${animClass}`}>
        {dizzy && <DizzyOverlay />}
        {/* Little head tuft */}
        <path d="M66 42 Q70 22 78 36 Q84 26 82 42 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="3.5" strokeLinejoin="round" />
        {/* Side wings */}
        <path d="M22 92 Q8 100 22 114 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="4" strokeLinejoin="round" />
        <path d="M118 92 Q132 100 118 114 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="4" strokeLinejoin="round" />
        <ellipse cx="70" cy="88" rx="46" ry="46" fill="#fde047" stroke="#ca8a04" strokeWidth="4.5" />
        {renderFace(76, 102, 18)}
        {/* Cute orange duck bill */}
        <ellipse cx="70" cy="94" rx="14" ry="8" fill="#fb923c" stroke="#c2410c" strokeWidth="3" />
      </svg>
    );
  }

  // Default: Cute cheerful garden mole!
  return (
    <svg viewBox="0 0 140 145" className={`w-full h-full drop-shadow-md ${animClass}`}>
      {dizzy && <DizzyOverlay />}
      {/* Cute round mole ears */}
      <circle cx="34" cy="64" r="13" fill="#a16207" stroke="#713f12" strokeWidth="4" />
      <circle cx="34" cy="64" r="6" fill="#fda4af" />
      <circle cx="106" cy="64" r="13" fill="#a16207" stroke="#713f12" strokeWidth="4" />
      <circle cx="106" cy="64" r="6" fill="#fda4af" />
      {/* Yellow hard hat / cute crown tuft */}
      <path d="M44 54 Q70 30 96 54 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="4" strokeLinejoin="round" />
      <rect x="40" y="51" width="60" height="8" rx="4" fill="#fde047" stroke="#ca8a04" strokeWidth="3" />
      {/* Round brown mole head & body */}
      <ellipse cx="70" cy="94" rx="45" ry="43" fill="#b45309" stroke="#78350f" strokeWidth="4.5" />
      {/* Cream snout patch */}
      <ellipse cx="70" cy="102" rx="28" ry="22" fill="#fef3c7" />
      {/* Little pink nose */}
      <ellipse cx="70" cy="92" rx="8" ry="6" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" />
      {/* Little whiskers */}
      <line x1="34" y1="96" x2="48" y2="98" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
      <line x1="34" y1="104" x2="48" y2="103" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
      <line x1="106" y1="96" x2="92" y2="98" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
      <line x1="106" y1="104" x2="92" y2="103" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
      {renderFace(78, 105, 17)}
    </svg>
  );
};

export const WhackAMoleGame: React.FC<WhackAMoleGameProps> = ({
  mascot,
  showSeconds = DEFAULT_WHACK_SHOW_SECONDS,
  mode = '1p',
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const isTwoPlayer = mode === '2p';
  const targetHits = isTwoPlayer ? TARGET_HITS_2P : TARGET_HITS_1P;
  const effectiveShowSeconds = clampWhackShowSeconds(showSeconds);
  const showMs = Math.round(effectiveShowSeconds * 1000);

  const { lang, speak } = useLanguage();
  const [character, setCharacter] = useState<WhackCharId>('mole');
  const [holes, setHoles] = useState<HoleState[]>(createInitialHoles);
  const [hits, setHits] = useState(0);
  const [pinkHits, setPinkHits] = useState(0);
  const [yellowHits, setYellowHits] = useState(0);
  const [completed, setCompleted] = useState(false);

  const holesRef = useRef<HoleState[]>(createInitialHoles());
  const hitsRef = useRef(0);
  const finishingRef = useRef(false);
  const lastHoleRef = useRef<number | null>(null);
  const spawnCooldownRef = useRef(250);
  const completeTimerRef = useRef<number | null>(null);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    speak('whack_intro', true);
    return () => {
      if (completeTimerRef.current !== null) {
        window.clearTimeout(completeTimerRef.current);
      }
    };
  }, [speak]);

  // Reset cleanly if mode switches between 1P and 2P
  useEffect(() => {
    const fresh = createInitialHoles();
    holesRef.current = fresh;
    hitsRef.current = 0;
    finishingRef.current = false;
    lastHoleRef.current = null;
    spawnCooldownRef.current = 200;
    setHoles(fresh);
    setHits(0);
    setPinkHits(0);
    setYellowHits(0);
    setCompleted(false);
  }, [isTwoPlayer]);

  // Main game loop (100ms tick)
  useEffect(() => {
    if (paused || completed) return;

    const timer = window.setInterval(() => {
      const next = holesRef.current.map((h) => ({ ...h }));
      let changed = false;

      for (let i = 0; i < next.length; i++) {
        if (next[i].status !== 'hidden') {
          next[i].remainingMs -= TICK_MS;
          if (next[i].remainingMs <= 0) {
            next[i].status = 'hidden';
            next[i].remainingMs = 0;
          }
          changed = true;
        }
      }

      if (!finishingRef.current) {
        if (isTwoPlayer) {
          // Keep at least 1 critter active on each sister's side (0..2 Pink, 3..5 Yellow)
          for (const range of [
            [0, 1, 2],
            [3, 4, 5],
          ]) {
            const sideUp = range.filter((i) => next[i].status === 'up').length;
            if (sideUp === 0) {
              const hiddenSide = range.filter((i) => next[i].status === 'hidden');
              if (hiddenSide.length > 0) {
                const chosen = hiddenSide[Math.floor(Math.random() * hiddenSide.length)];
                next[chosen].status = 'up';
                next[chosen].remainingMs = showMs;
                changed = true;
              }
            }
          }
        } else {
          const upCount = next.filter((h) => h.status === 'up').length;
          spawnCooldownRef.current -= TICK_MS;

          const shouldSpawn =
            (upCount === 0 && spawnCooldownRef.current <= 0) ||
            (upCount === 1 && spawnCooldownRef.current <= -700 && Math.random() < 0.35);

          if (shouldSpawn && upCount < 2) {
            const hiddenIndices = next
              .map((h, idx) => (h.status === 'hidden' ? idx : -1))
              .filter((idx) => idx !== -1);

            if (hiddenIndices.length > 0) {
              const preferred =
                hiddenIndices.length > 1
                  ? hiddenIndices.filter((idx) => idx !== lastHoleRef.current)
                  : hiddenIndices;
              const chosenIdx = preferred[Math.floor(Math.random() * preferred.length)];
              next[chosenIdx].status = 'up';
              next[chosenIdx].remainingMs = showMs;
              lastHoleRef.current = chosenIdx;
              spawnCooldownRef.current = 420;
              changed = true;
            }
          }
        }
      }

      if (changed) {
        holesRef.current = next;
        setHoles(next);
      }
    }, TICK_MS);

    return () => window.clearInterval(timer);
  }, [paused, completed, showMs, isTwoPlayer]);

  const handleTapHole = (idx: number) => {
    if (paused || completed || finishingRef.current) return;
    const currentHole = holesRef.current[idx];
    if (!currentHole || currentHole.status !== 'up') return;

    const nextHoles = holesRef.current.map((h, i) =>
      i === idx
        ? { status: 'dizzy' as const, remainingMs: DIZZY_DURATION_MS, hitId: h.hitId + 1 }
        : h,
    );
    holesRef.current = nextHoles;
    setHoles(nextHoles);

    playWhackBonk();

    const nextHits = hitsRef.current + 1;
    hitsRef.current = nextHits;
    setHits(nextHits);
    if (isTwoPlayer) {
      if (idx < 3) setPinkHits((p) => p + 1);
      else setYellowHits((y) => y + 1);
    }

    if (nextHits % 2 === 0) {
      onEarnStar();
      playSuccessChime();
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.65 } });
      playRandomPraise(langRef.current);
    }

    if (nextHits >= targetHits) {
      finishingRef.current = true;
      completeTimerRef.current = window.setTimeout(() => {
        setCompleted(true);
      }, DIZZY_DURATION_MS);
    }
  };

  const handlePlayAgain = () => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    const fresh = createInitialHoles();
    holesRef.current = fresh;
    hitsRef.current = 0;
    finishingRef.current = false;
    lastHoleRef.current = null;
    spawnCooldownRef.current = 200;
    setHoles(fresh);
    setHits(0);
    setPinkHits(0);
    setYellowHits(0);
    setCompleted(false);
    speak('whack_intro', true);
  };

  const activeChar = CHARACTERS.find((c) => c.id === character) || CHARACTERS[0];
  const hitSummary =
    lang === 'yue'
      ? `${activeChar.emoji} 篤中咗 ${hits} 次！`
      : `${activeChar.emoji} Bonked ${hits} times!`;

  const renderHole = (idx: number) => {
    const hole = holes[idx];
    const isVisible = hole.status !== 'hidden';
    const isDizzy = hole.status === 'dizzy';
    return (
      <button
        key={idx}
        type="button"
        data-testid={`whack-hole-${idx}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          handleTapHole(idx);
        }}
        aria-label={
          isVisible ? `${activeChar.label[lang]} hole ${idx + 1}` : `Empty hole ${idx + 1}`
        }
        className="relative w-full h-full min-h-0 min-w-0 max-w-[260px] mx-auto flex flex-col items-center justify-end cursor-pointer select-none focus:outline-none touch-none"
      >
        {isDizzy && (
          <span
            key={hole.hitId}
            className="animate-bonk-pop pointer-events-none absolute top-0 left-1/2 z-30 text-2xl sm:text-4xl font-black drop-shadow"
          >
            💫⭐
          </span>
        )}
        <div
          className="flex-1 min-h-0 w-[92%] relative flex items-end justify-center overflow-hidden rounded-t-[3rem]"
          style={{ containerType: 'size' }}
        >
          <div className="absolute bottom-0 w-full h-[26%] min-h-[16px] max-h-[44px] rounded-[50%] bg-amber-950 border-2 sm:border-4 border-amber-800 shadow-inner" />
          <div
            style={{ width: 'min(94cqw, 94cqh)', height: 'min(94cqw, 94cqh)' }}
            className={`relative z-10 transition-transform duration-300 ease-out ${
              isVisible ? 'translate-y-[6%]' : 'translate-y-[120%]'
            }`}
          >
            <WhackCharacterSvg character={character} dizzy={isDizzy} />
          </div>
        </div>
        <div className="relative z-20 shrink-0 w-[96%] h-[20%] min-h-[20px] max-h-[44px] -mt-[8%] rounded-[50%] bg-gradient-to-b from-lime-400 via-emerald-500 to-amber-700 border-2 sm:border-4 border-emerald-700 shadow-md flex items-center justify-center">
          <div className="w-[70%] h-1.5 sm:h-2 rounded-full bg-lime-200/40 -mt-1.5 sm:-mt-2.5" />
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col items-center h-full w-full max-w-5xl mx-auto px-2 sm:px-5 py-1.5 sm:py-2.5 gap-1.5 overflow-hidden bg-gradient-to-b from-sky-100 via-lime-50 to-emerald-100">
      {/* Top Character Selector + Replay Instructions */}
      <div className="w-full flex items-center justify-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex flex-nowrap items-center justify-center gap-1 sm:gap-2 bg-white/90 rounded-2xl sm:rounded-3xl p-1 sm:p-1.5 border-2 sm:border-4 border-emerald-200 shadow-sm overflow-x-auto max-w-full">
          {CHARACTERS.map((c) => {
            const active = character === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  playPop(2);
                  setCharacter(c.id);
                }}
                className={`kid-btn flex items-center gap-1 rounded-xl sm:rounded-2xl px-2 py-1 sm:px-3 sm:py-1.5 font-black text-xs sm:text-base border-2 cursor-pointer transition-all shrink-0 ${
                  active
                    ? 'bg-emerald-500 text-white border-emerald-600 scale-105'
                    : 'bg-emerald-50 text-emerald-950 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                <span className="text-lg sm:text-2xl leading-none">{c.emoji}</span>
                <span className="hidden md:inline">{c.label[lang]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => speak('whack_intro', true)}
          className="kid-btn flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer shrink-0"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-4 h-4 sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* Hit Progress & Configured Show Time HUD */}
      <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
        {isTwoPlayer && (
          <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 border-2 border-pink-300 px-2.5 py-0.5 text-xs sm:text-sm font-black text-pink-900">
            🩷 {pinkHits}
          </span>
        )}
        <div className="flex items-center gap-1.5 bg-white/90 rounded-full px-3 py-1 border-2 border-emerald-300 shadow-sm">
          <div className="hidden sm:flex items-center gap-1">
            {Array.from({ length: Math.min(targetHits, 16) }).map((_, i) => (
              <span
                key={i}
                className={`h-2.5 rounded-full transition-all ${
                  i < hits ? 'w-3 bg-amber-400' : 'w-2 bg-emerald-200'
                }`}
              />
            ))}
          </div>
          <span className="font-black text-xs sm:text-sm text-emerald-950 ml-1">
            🔨 {hits}/{targetHits}
          </span>
        </div>
        {isTwoPlayer && (
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 border-2 border-yellow-400 px-2.5 py-0.5 text-xs sm:text-sm font-black text-amber-950">
            💛 {yellowHits}
          </span>
        )}

        <div className="inline-flex items-center gap-1 rounded-full bg-white/90 border-2 border-sky-200 px-3 py-1 text-xs sm:text-sm font-black text-sky-900 shadow-sm">
          <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-500" />
          <span>
            {effectiveShowSeconds}
            {tUi('secondsShort', lang)}
          </span>
        </div>
      </div>

      {/* Meadow Burrows (1P 6-grid OR 2P Split Pink/Yellow Meadows) */}
      {isTwoPlayer ? (
        <div
          data-testid="whack-split-meadow"
          className="flex-1 min-h-0 w-full max-w-5xl grid grid-cols-2 gap-2 sm:gap-4"
        >
          <div className="flex flex-col gap-1.5 rounded-3xl bg-pink-100/70 border-4 border-pink-300 p-2 min-h-0">
            <div className="text-center font-black text-xs sm:text-sm text-pink-800 shrink-0">
              🩷 {tUi('pinkSister', lang)}
            </div>
            <div className="flex-1 min-h-0 grid grid-rows-3 gap-1.5">
              {[0, 1, 2].map((idx) => renderHole(idx))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5 rounded-3xl bg-yellow-100/70 border-4 border-yellow-400 p-2 min-h-0">
            <div className="text-center font-black text-xs sm:text-sm text-amber-900 shrink-0">
              💛 {tUi('yellowSister', lang)}
            </div>
            <div className="flex-1 min-h-0 grid grid-rows-3 gap-1.5">
              {[3, 4, 5].map((idx) => renderHole(idx))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-3 sm:grid-cols-3 sm:grid-rows-2 gap-x-2.5 gap-y-1.5 sm:gap-4 w-full max-w-5xl place-items-stretch">
          {holes.map((_, idx) => renderHole(idx))}
        </div>
      )}

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={isTwoPlayer ? 8 : 5}
          title={tUi('whackCompleteTitle', lang)}
          subtitle={hitSummary}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
