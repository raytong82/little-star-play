import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Star, Volume2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Language, VoiceClipId, tUi, tVoice } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import { MascotMood, MascotSvg } from '../../components/Mascots';
import { RoundCompleteOverlay } from '../../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../../components/TurnTakingBar';
import { ColorId, makeColorRound } from '../ColorsGame';
import { makeNumberRound } from '../NumbersGame';
import { playGentleTryAgain, playPop, playSuccessChime } from '../../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../../audio/audioManager';

interface TwinStarsGameProps {
  mascot: MascotId;
  mode: 'turns' | 'coop';
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

const SHARED_GOAL = 10;

type ShapeKind = 'circle' | 'square' | 'triangle' | 'star' | 'heart';

const SHAPES_LIST: { id: ShapeKind; fill: string; stroke: string; label: Record<Language, string>; qClip: VoiceClipId }[] = [
  { id: 'circle', fill: '#38bdf8', stroke: '#0284c7', label: { yue: '圓形', en: 'Circle' }, qClip: 'q_shape_circle' },
  { id: 'square', fill: '#4ade80', stroke: '#16a34a', label: { yue: '正方形', en: 'Square' }, qClip: 'q_shape_square' },
  { id: 'triangle', fill: '#fb923c', stroke: '#ea580c', label: { yue: '三角形', en: 'Triangle' }, qClip: 'q_shape_triangle' },
  { id: 'star', fill: '#facc15', stroke: '#ca8a04', label: { yue: '星形', en: 'Star' }, qClip: 'q_shape_star' },
  { id: 'heart', fill: '#f472b6', stroke: '#db2777', label: { yue: '心形', en: 'Heart' }, qClip: 'q_shape_heart' },
];

const ANIMALS_LIST: { id: string; emoji: string; qClip: VoiceClipId; label: Record<Language, string> }[] = [
  { id: 'cat', emoji: '🐱', qClip: 'q_animal_cat', label: { yue: '貓咪', en: 'Cat' } },
  { id: 'dog', emoji: '🐶', qClip: 'q_animal_dog', label: { yue: '狗狗', en: 'Dog' } },
  { id: 'duck', emoji: '🦆', qClip: 'q_animal_duck', label: { yue: '小鴨', en: 'Duck' } },
  { id: 'cow', emoji: '🐮', qClip: 'q_animal_cow', label: { yue: '牛牛', en: 'Cow' } },
  { id: 'lion', emoji: '🦁', qClip: 'q_animal_lion', label: { yue: '獅子', en: 'Lion' } },
  { id: 'elephant', emoji: '🐘', qClip: 'q_animal_elephant', label: { yue: '大象', en: 'Elephant' } },
  { id: 'frog', emoji: '🐸', qClip: 'q_animal_frog', label: { yue: '青蛙', en: 'Frog' } },
  { id: 'chick', emoji: '🐥', qClip: 'q_animal_chick', label: { yue: '小雞', en: 'Chick' } },
];

type MiniQuestion =
  | {
      kind: 'color';
      targetId: ColorId;
      promptClip: VoiceClipId;
      colorHex: string;
      options: { id: string; hex: string; border: string; label: Record<Language, string> }[];
    }
  | {
      kind: 'count';
      targetNum: number;
      promptClip: VoiceClipId;
      emoji: string;
      options: number[];
    }
  | {
      kind: 'shape';
      targetShape: ShapeKind;
      promptClip: VoiceClipId;
      options: { id: ShapeKind; fill: string; stroke: string; label: Record<Language, string> }[];
    }
  | {
      kind: 'animal';
      targetAnimal: string;
      targetEmoji: string;
      promptClip: VoiceClipId;
      options: { id: string; emoji: string; label: Record<Language, string> }[];
    };

function makeMiniQuestion(qIndex: number): MiniQuestion {
  const kinds: ('color' | 'count' | 'shape' | 'animal')[] = ['color', 'count', 'shape', 'animal'];
  const kind = kinds[(qIndex + Math.floor(Math.random() * 2)) % kinds.length];

  if (kind === 'color') {
    const round = makeColorRound(qIndex < 5 ? 0 : 4);
    const threeOptions = [
      round.target,
      ...round.options.filter((o) => o.id !== round.target.id).slice(0, 2),
    ].sort(() => Math.random() - 0.5);
    return {
      kind: 'color',
      targetId: round.target.id,
      promptClip: round.target.questionClip,
      colorHex: round.target.hex,
      options: threeOptions.map((c) => ({
        id: c.id,
        hex: c.hex,
        border: c.border,
        label: { yue: tVoice(c.nameClip, 'yue'), en: tVoice(c.nameClip, 'en') },
      })),
    };
  }

  if (kind === 'count') {
    const numRound = makeNumberRound(0); // 1..5 with ±2 distractors
    return {
      kind: 'count',
      targetNum: numRound.target,
      promptClip: 'q_count',
      emoji: numRound.emoji,
      options: numRound.options,
    };
  }

  if (kind === 'shape') {
    const target = SHAPES_LIST[Math.floor(Math.random() * SHAPES_LIST.length)];
    const distractors = SHAPES_LIST.filter((s) => s.id !== target.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);
    return {
      kind: 'shape',
      targetShape: target.id,
      promptClip: target.qClip,
      options,
    };
  }

  const target = ANIMALS_LIST[Math.floor(Math.random() * ANIMALS_LIST.length)];
  const distractors = ANIMALS_LIST.filter((a) => a.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return {
    kind: 'animal',
    targetAnimal: target.id,
    targetEmoji: target.emoji,
    promptClip: target.qClip,
    options,
  };
}

const MiniShapeSvg: React.FC<{ id: ShapeKind; fill: string; stroke: string; size?: number }> = ({
  id,
  fill,
  stroke,
  size = 54,
}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    {id === 'circle' && <circle cx="50" cy="50" r="38" fill={fill} stroke={stroke} strokeWidth="6" />}
    {id === 'square' && <rect x="16" y="16" width="68" height="68" rx="14" fill={fill} stroke={stroke} strokeWidth="6" />}
    {id === 'triangle' && <polygon points="50,12 88,86 12,86" fill={fill} stroke={stroke} strokeWidth="6" strokeLinejoin="round" />}
    {id === 'star' && (
      <polygon
        points="50,10 61,37 91,40 68,59 75,88 50,73 25,88 32,59 9,40 39,37"
        fill={fill}
        stroke={stroke}
        strokeWidth="6"
        strokeLinejoin="round"
      />
    )}
    {id === 'heart' && (
      <path
        d="M50 84 C22 64 12 46 12 33 C12 20 23 12 35 12 C42 12 47 17 50 22 C53 17 58 12 65 12 C77 12 88 20 88 33 C88 46 78 64 50 84 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="6"
        strokeLinejoin="round"
      />
    )}
  </svg>
);

export const TwinStarsGame: React.FC<TwinStarsGameProps> = ({
  mascot,
  mode,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [sharedStars, setSharedStars] = useState(0);
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [cheerCount, setCheerCount] = useState(0);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [completed, setCompleted] = useState(false);

  // Turns mode question state
  const [turnQuestion, setTurnQuestion] = useState<MiniQuestion>(() => makeMiniQuestion(0));
  const [turnWrongOpt, setTurnWrongOpt] = useState<string | null>(null);
  const [turnMisses, setTurnMisses] = useState(0);
  const [turnLocked, setTurnLocked] = useState(false);

  // Co-op split-screen independent states
  const [pinkQ, setPinkQ] = useState<MiniQuestion>(() => makeMiniQuestion(0));
  const [yellowQ, setYellowQ] = useState<MiniQuestion>(() => makeMiniQuestion(1));
  const [pinkWrong, setPinkWrong] = useState<string | null>(null);
  const [yellowWrong, setYellowWrong] = useState<string | null>(null);
  const [pinkFlash, setPinkFlash] = useState(false);
  const [yellowFlash, setYellowFlash] = useState(false);

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const wrongTimersRef = useRef<{ turn: number | null; pink: number | null; yellow: number | null }>({
    turn: null,
    pink: null,
    yellow: null,
  });
  const sharedStarsRef = useRef(0);
  const initialTurnPromptRef = useRef(turnQuestion.promptClip);
  const prevModeRef = useRef<'turns' | 'coop' | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      Object.values(wrongTimersRef.current).forEach((id) => {
        if (id !== null) window.clearTimeout(id);
      });
    };
  }, []);

  useEffect(() => {
    const isModeSwitch = prevModeRef.current !== null && prevModeRef.current !== mode;
    prevModeRef.current = mode;

    sharedStarsRef.current = 0;
    setSharedStars(0);
    setPinkStars(0);
    setYellowStars(0);
    setActivePlayer('pink');
    setCheerCount(0);
    setMood('idle');
    setCompleted(false);
    setTurnWrongOpt(null);
    setTurnMisses(0);
    setTurnLocked(false);
    setPinkWrong(null);
    setYellowWrong(null);

    if (mode === 'turns') {
      if (isModeSwitch) {
        const q = makeMiniQuestion(0);
        setTurnQuestion(q);
        setCurrentPrompt(q.promptClip);
        playVoiceSequence(['twinstars_intro', q.promptClip], langRef.current);
      } else {
        setCurrentPrompt(initialTurnPromptRef.current);
        playVoiceSequence(['twinstars_intro', initialTurnPromptRef.current], langRef.current);
      }
    } else {
      if (isModeSwitch) {
        setPinkQ(makeMiniQuestion(0));
        setYellowQ(makeMiniQuestion(1));
      }
      speak('twinstars_coop_intro', true);
    }
  }, [mode, setCurrentPrompt, speak]);

  const handleTurnOption = (optionKey: string, isCorrect: boolean) => {
    if (turnLocked || completed) return;
    if (wrongTimersRef.current.turn !== null) {
      window.clearTimeout(wrongTimersRef.current.turn);
      wrongTimersRef.current.turn = null;
    }

    if (isCorrect) {
      setTurnLocked(true);
      setTurnWrongOpt(null);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      const nextShared = sharedStarsRef.current + 1;
      sharedStarsRef.current = nextShared;
      setSharedStars(nextShared);
      if (activePlayer === 'pink') setPinkStars((s) => s + 1);
      else setYellowStars((s) => s + 1);
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
      playRandomPraise(langRef.current);

      window.setTimeout(() => {
        if (!mountedRef.current) return;
        if (nextShared >= SHARED_GOAL) {
          setCompleted(true);
          return;
        }
        const nextPlayer: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
        const nextQ = makeMiniQuestion(nextShared);
        setActivePlayer(nextPlayer);
        setTurnQuestion(nextQ);
        setTurnMisses(0);
        setMood('idle');
        setTurnLocked(false);
        setCurrentPrompt(nextQ.promptClip);
        playVoiceSequence(
          [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow', nextQ.promptClip],
          langRef.current,
        );
      }, 1000);
    } else {
      setTurnMisses((m) => m + 1);
      setTurnWrongOpt(optionKey);
      setMood('encourage');
      playGentleTryAgain();
      speak('try_again', false);
      wrongTimersRef.current.turn = window.setTimeout(() => {
        wrongTimersRef.current.turn = null;
        if (!mountedRef.current) return;
        setTurnWrongOpt(null);
        setMood('idle');
      }, 1600);
    }
  };

  const handleCoopOption = (side: TwinPlayer, optionKey: string, isCorrect: boolean) => {
    if (completed) return;
    if (isCorrect) {
      playPop(4);
      playSuccessChime();
      onEarnStar();
      const nextShared = sharedStarsRef.current + 1;
      sharedStarsRef.current = nextShared;
      setSharedStars(nextShared);
      if (side === 'pink') {
        setPinkStars((s) => s + 1);
        setPinkWrong(null);
        setPinkFlash(true);
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setPinkFlash(false);
          setPinkQ(makeMiniQuestion(nextShared + 1));
        }, 380);
      } else {
        setYellowStars((s) => s + 1);
        setYellowWrong(null);
        setYellowFlash(true);
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          setYellowFlash(false);
          setYellowQ(makeMiniQuestion(nextShared + 2));
        }, 380);
      }
      confetti({
        particleCount: 28,
        spread: 50,
        origin: { x: side === 'pink' ? 0.25 : 0.75, y: 0.65 },
      });
      if (nextShared >= SHARED_GOAL) {
        window.setTimeout(() => {
          if (mountedRef.current) setCompleted(true);
        }, 500);
      }
    } else {
      playGentleTryAgain();
      if (side === 'pink') {
        setPinkWrong(optionKey);
        if (wrongTimersRef.current.pink !== null) window.clearTimeout(wrongTimersRef.current.pink);
        wrongTimersRef.current.pink = window.setTimeout(() => {
          wrongTimersRef.current.pink = null;
          setPinkWrong(null);
        }, 1600);
      } else {
        setYellowWrong(optionKey);
        if (wrongTimersRef.current.yellow !== null) window.clearTimeout(wrongTimersRef.current.yellow);
        wrongTimersRef.current.yellow = window.setTimeout(() => {
          wrongTimersRef.current.yellow = null;
          setYellowWrong(null);
        }, 1600);
      }
    }
  };

  const handlePlayAgain = () => {
    sharedStarsRef.current = 0;
    setSharedStars(0);
    setPinkStars(0);
    setYellowStars(0);
    setActivePlayer('pink');
    setCheerCount(0);
    setMood('idle');
    setCompleted(false);
    setTurnWrongOpt(null);
    setTurnMisses(0);
    setTurnLocked(false);
    setPinkWrong(null);
    setYellowWrong(null);
    if (mode === 'turns') {
      const q = makeMiniQuestion(0);
      setTurnQuestion(q);
      setCurrentPrompt(q.promptClip);
      playVoiceSequence(['twinstars_intro', q.promptClip], lang);
    } else {
      setPinkQ(makeMiniQuestion(0));
      setYellowQ(makeMiniQuestion(1));
      speak('twinstars_coop_intro', true);
    }
  };

  const renderQuestionVisual = (q: MiniQuestion, compact: boolean, showClue: boolean) => {
    if (q.kind === 'color') {
      return (
        <div className="flex items-center justify-center gap-2.5">
          <span
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-3 border-white shadow"
            style={{ backgroundColor: q.colorHex }}
          />
          <span className={compact ? 'text-base sm:text-xl font-black text-slate-800' : 'text-xl sm:text-3xl font-black text-slate-800'}>
            {tVoice(q.promptClip, lang)}
          </span>
        </div>
      );
    }

    if (q.kind === 'count') {
      return (
        <div className="flex flex-col items-center gap-1.5">
          <span className={compact ? 'text-sm sm:text-lg font-black text-slate-800' : 'text-lg sm:text-2xl font-black text-slate-800'}>
            {tVoice('q_count', lang)}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 rounded-2xl bg-amber-50 border-2 border-amber-200 px-3 py-1.5">
            {Array.from({ length: q.targetNum }).map((_, i) => (
              <span key={i} className={compact ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl'}>
                {q.emoji}
              </span>
            ))}
          </div>
        </div>
      );
    }

    if (q.kind === 'shape') {
      return (
        <div className="flex items-center justify-center gap-2.5">
          <MiniShapeSvg id={q.targetShape} fill="#e2e8f0" stroke="#64748b" size={compact ? 42 : 56} />
          <span className={compact ? 'text-sm sm:text-xl font-black text-slate-800' : 'text-xl sm:text-3xl font-black text-slate-800'}>
            {tVoice(q.promptClip, lang)}
          </span>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center gap-2">
        {(showClue || compact) && <span className="text-2xl sm:text-3xl">{q.targetEmoji}</span>}
        <span className={compact ? 'text-sm sm:text-xl font-black text-slate-800' : 'text-xl sm:text-3xl font-black text-slate-800'}>
          {tVoice(q.promptClip, lang)}
        </span>
      </div>
    );
  };

  const renderQuestionOptions = (
    q: MiniQuestion,
    wrongKey: string | null,
    onPick: (key: string, correct: boolean) => void,
    compact: boolean,
    testPrefix: string,
  ) => {
    const heightClass = compact
      ? 'h-full min-h-[78px] portrait:min-h-[96px]'
      : 'h-full min-h-[110px] portrait:min-h-[160px]';

    if (q.kind === 'color') {
      return (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full h-full">
          {q.options.map((opt) => {
            const isWrong = wrongKey === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`${testPrefix}-${opt.id === q.targetId ? 'correct' : opt.id}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onPick(opt.id, opt.id === q.targetId);
                }}
                className={`kid-btn flex flex-col items-center justify-center gap-1 rounded-3xl border-4 bg-white py-3 sm:py-5 cursor-pointer ${heightClass} ${
                  isWrong ? 'animate-wiggle border-amber-400 bg-amber-50' : 'border-slate-200'
                }`}
              >
                <span
                  className={`${compact ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-16 h-16 sm:w-20 sm:h-20'} rounded-full border-4 shadow`}
                  style={{ backgroundColor: opt.hex, borderColor: opt.border }}
                />
                <span className="text-xs sm:text-base font-black text-slate-700">{opt.label[lang]}</span>
              </button>
            );
          })}
        </div>
      );
    }

    if (q.kind === 'count') {
      return (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full h-full">
          {q.options.map((num) => {
            const key = String(num);
            const isWrong = wrongKey === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`${testPrefix}-${num === q.targetNum ? 'correct' : key}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onPick(key, num === q.targetNum);
                }}
                className={`kid-btn rounded-3xl border-4 py-4 sm:py-6 font-black cursor-pointer ${heightClass} ${
                  compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-6xl'
                } ${
                  isWrong
                    ? 'animate-wiggle bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-gradient-to-b from-amber-300 to-amber-400 border-amber-500 text-amber-950'
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>
      );
    }

    if (q.kind === 'shape') {
      return (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full h-full">
          {q.options.map((opt) => {
            const isWrong = wrongKey === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`${testPrefix}-${opt.id === q.targetShape ? 'correct' : opt.id}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onPick(opt.id, opt.id === q.targetShape);
                }}
                className={`kid-btn flex flex-col items-center justify-center gap-1 rounded-3xl border-4 bg-white py-3 sm:py-5 cursor-pointer ${heightClass} ${
                  isWrong ? 'animate-wiggle border-amber-400 bg-amber-50' : 'border-amber-200'
                }`}
              >
                <MiniShapeSvg id={opt.id} fill={opt.fill} stroke={opt.stroke} size={compact ? 48 : 68} />
                <span className="text-xs sm:text-base font-black text-slate-700">{opt.label[lang]}</span>
              </button>
            );
          })}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full h-full">
        {q.options.map((opt) => {
          const isWrong = wrongKey === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`${testPrefix}-${opt.id === q.targetAnimal ? 'correct' : opt.id}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onPick(opt.id, opt.id === q.targetAnimal);
              }}
              className={`kid-btn flex flex-col items-center justify-center gap-1 rounded-3xl border-4 bg-white py-3 sm:py-5 cursor-pointer ${heightClass} ${
                isWrong ? 'animate-wiggle border-amber-400 bg-amber-50' : 'border-emerald-200'
              }`}
            >
              <span className={compact ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl'}>{opt.emoji}</span>
              <span className="text-xs sm:text-base font-black text-slate-700">{opt.label[lang]}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const goalPct = Math.min(100, Math.round((sharedStars / SHARED_GOAL) * 100));

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full px-2.5 sm:px-5 py-2 sm:py-3.5 transition-colors ${
        mode === 'turns' ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-pink-50 to-yellow-50'
      }`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto gap-2 portrait:gap-3">
        {/* Shared 10-Star Rainbow Bar */}
        <div
          data-testid="twinstars-shared-bar"
          className="w-full max-w-3xl rounded-2xl bg-white/95 border-3 border-amber-300 px-3.5 py-2 shadow-sm shrink-0"
        >
          <div className="flex items-center justify-between text-xs sm:text-sm font-black text-amber-900 mb-1">
            <span>🌟 {tUi('twinStarsGoal', lang)}</span>
            <span className="flex items-center gap-2">
              <span className="text-pink-600">🩷 {pinkStars}⭐</span>
              <span className="text-amber-700">💛 {yellowStars}⭐</span>
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-amber-900">
                ⭐ {sharedStars} / {SHARED_GOAL}
              </span>
            </span>
          </div>
          <div className="w-full h-3.5 rounded-full bg-amber-100 border border-amber-200 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-pink-400 via-rose-300 to-amber-400 transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        {mode === 'turns' ? (
          <>
            <TurnTakingBar
              activePlayer={activePlayer}
              pinkStars={pinkStars}
              yellowStars={yellowStars}
              cheerCount={cheerCount}
              canSwap={sharedStars === 0 && !turnLocked}
              onCheer={() => setCheerCount((c) => c + 1)}
              onSwapStarter={() => {
                const swapped: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
                setActivePlayer(swapped);
                playVoiceSequence(
                  [swapped === 'pink' ? 'turn_pink' : 'turn_yellow', turnQuestion.promptClip],
                  lang,
                );
              }}
            />

            <div className="flex items-center gap-3 bg-white/95 rounded-3xl px-4 py-2.5 portrait:py-4 portrait:px-6 sm:px-6 sm:py-3 shadow-md border-4 border-pink-200 shrink-0">
              <MascotSvg id={mascot} mood={mood} size={66} className="w-12 h-12 sm:w-16 sm:h-16" />
              {renderQuestionVisual(turnQuestion, false, turnMisses >= 1)}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  speak(turnQuestion.promptClip, true);
                }}
                className="text-pink-500 cursor-pointer shrink-0"
                aria-label="Replay voice"
              >
                <Volume2 className="w-6 h-6" />
              </button>
            </div>

            <TryAgainBanner visible={turnWrongOpt !== null} />

            <div className="flex-1 min-h-0 flex items-stretch justify-center w-full max-w-2xl portrait:max-h-[340px] pb-1">
              {renderQuestionOptions(turnQuestion, turnWrongOpt, handleTurnOption, false, 'twinstars-turn')}
            </div>
          </>
        ) : (
          /* Split Side-by-Side Co-op Touch Mode */
          <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-2 sm:grid-cols-2 sm:grid-rows-1 gap-3 sm:gap-4 w-full pb-1">
            {/* Left / Top: Pink Panel */}
            <div
              data-testid="coop-panel-pink"
              className={`h-full min-h-0 flex flex-col justify-between gap-2 rounded-[2rem] border-4 p-3 sm:p-4 transition-all ${
                pinkFlash
                  ? 'bg-emerald-100 border-emerald-400 scale-[1.01]'
                  : 'bg-pink-50/90 border-pink-300'
              }`}
            >
              <div className="flex items-center justify-between shrink-0">
                <span className="font-black text-base sm:text-xl text-pink-800">
                  🩷 {tUi('pinkSister', lang)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white border-2 border-pink-300 px-2.5 py-0.5 text-sm font-black text-pink-700">
                  <Star className="w-4 h-4 fill-yellow-400 text-amber-500" />
                  {pinkStars}
                </span>
              </div>

              <div className="flex-1 min-h-0 bg-white/95 rounded-2xl p-2.5 border-2 border-pink-200 flex items-center justify-center">
                {renderQuestionVisual(pinkQ, true, true)}
              </div>

              {pinkWrong && (
                <div className="text-center text-xs sm:text-sm font-black text-amber-800 bg-amber-100 rounded-full py-1 px-3 border border-amber-300 shrink-0">
                  ✨ {tUi('tryAgainShort', lang)}
                </div>
              )}

              <div className="shrink-0">
                {renderQuestionOptions(
                  pinkQ,
                  pinkWrong,
                  (key, ok) => handleCoopOption('pink', key, ok),
                  true,
                  'coop-pink',
                )}
              </div>
            </div>

            {/* Right / Bottom: Yellow Panel */}
            <div
              data-testid="coop-panel-yellow"
              className={`h-full min-h-0 flex flex-col justify-between gap-2 rounded-[2rem] border-4 p-3 sm:p-4 transition-all ${
                yellowFlash
                  ? 'bg-emerald-100 border-emerald-400 scale-[1.01]'
                  : 'bg-yellow-50/95 border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between shrink-0">
                <span className="font-black text-base sm:text-xl text-amber-950">
                  💛 {tUi('yellowSister', lang)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white border-2 border-amber-300 px-2.5 py-0.5 text-sm font-black text-amber-800">
                  <Star className="w-4 h-4 fill-yellow-400 text-amber-500" />
                  {yellowStars}
                </span>
              </div>

              <div className="flex-1 min-h-0 bg-white/95 rounded-2xl p-2.5 border-2 border-amber-200 flex items-center justify-center">
                {renderQuestionVisual(yellowQ, true, true)}
              </div>

              {yellowWrong && (
                <div className="text-center text-xs sm:text-sm font-black text-amber-800 bg-amber-100 rounded-full py-1 px-3 border border-amber-300 shrink-0">
                  ✨ {tUi('tryAgainShort', lang)}
                </div>
              )}

              <div className="shrink-0">
                {renderQuestionOptions(
                  yellowQ,
                  yellowWrong,
                  (key, ok) => handleCoopOption('yellow', key, ok),
                  true,
                  'coop-yellow',
                )}
              </div>
            </div>
          </div>
        )}

        {completed && (
          <RoundCompleteOverlay
            mascot={mascot}
            starsEarned={5}
            title={tUi('twinStarsDoneTitle', lang)}
            subtitle={`🩷 ${pinkStars} ⭐ · 💛 ${yellowStars} ⭐`}
            onPlayAgain={handlePlayAgain}
            onOpenPhotoBooth={onOpenPhotoBooth}
            onGoHome={onGoHome}
          />
        )}
      </div>
    </div>
  );
};
