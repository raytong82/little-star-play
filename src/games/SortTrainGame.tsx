import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface SortTrainGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface SortCarDef {
  id: 'a' | 'b';
  emoji: string;
  colorClass: string;
  labelYue: string;
  labelEn: string;
  items: string[];
}

interface SortRoundDef {
  id: string;
  titleKey: UiTextKey;
  carA: SortCarDef;
  carB: SortCarDef;
}

const SORT_ROUNDS: SortRoundDef[] = [
  {
    id: 'fruits_animals',
    titleKey: 'sortTrainRound1',
    carA: {
      id: 'a',
      emoji: '🍎',
      colorClass: 'bg-rose-400 border-rose-600 text-white',
      labelYue: '生果',
      labelEn: 'Fruits',
      items: ['🍎', '🍌', '🍇'],
    },
    carB: {
      id: 'b',
      emoji: '🐶',
      colorClass: 'bg-sky-400 border-sky-600 text-white',
      labelYue: '動物',
      labelEn: 'Animals',
      items: ['🐶', '🐱', '🐰'],
    },
  },
  {
    id: 'sea_sky',
    titleKey: 'sortTrainRound2',
    carA: {
      id: 'a',
      emoji: '🐠',
      colorClass: 'bg-cyan-400 border-cyan-600 text-white',
      labelYue: '海洋',
      labelEn: 'Sea',
      items: ['🐠', '🐙', '🦀'],
    },
    carB: {
      id: 'b',
      emoji: '✈️',
      colorClass: 'bg-indigo-400 border-indigo-600 text-white',
      labelYue: '天空',
      labelEn: 'Sky',
      items: ['🦅', '✈️', '☁️'],
    },
  },
  {
    id: 'clothes_toys',
    titleKey: 'sortTrainRound3',
    carA: {
      id: 'a',
      emoji: '👕',
      colorClass: 'bg-pink-400 border-pink-600 text-white',
      labelYue: '衫仔',
      labelEn: 'Clothes',
      items: ['👕', '👗', '🧢'],
    },
    carB: {
      id: 'b',
      emoji: '🧸',
      colorClass: 'bg-amber-400 border-amber-600 text-amber-950',
      labelYue: '玩具',
      labelEn: 'Toys',
      items: ['🧸', '🚗', '⚽'],
    },
  },
  {
    id: 'food_vehicles',
    titleKey: 'sortTrainRound4',
    carA: {
      id: 'a',
      emoji: '🍕',
      colorClass: 'bg-orange-400 border-orange-600 text-white',
      labelYue: '食物',
      labelEn: 'Food',
      items: ['🍕', '🍔', '🍜'],
    },
    carB: {
      id: 'b',
      emoji: '🚌',
      colorClass: 'bg-emerald-400 border-emerald-600 text-emerald-950',
      labelYue: '車仔',
      labelEn: 'Vehicles',
      items: ['🚌', '🚒', '🚜'],
    },
  },
];

interface QueueItem {
  emoji: string;
  target: 'a' | 'b';
}

function buildQueue(round: SortRoundDef): QueueItem[] {
  const all: QueueItem[] = [
    ...round.carA.items.map((emoji) => ({ emoji, target: 'a' as const })),
    ...round.carB.items.map((emoji) => ({ emoji, target: 'b' as const })),
  ];
  return all.sort(() => Math.random() - 0.5);
}

const ROUNDS_PER_GAME = 2;

export const SortTrainGame: React.FC<SortTrainGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [deck, setDeck] = useState<SortRoundDef[]>(() =>
    [...SORT_ROUNDS].sort(() => Math.random() - 0.5).slice(0, ROUNDS_PER_GAME),
  );
  const [roundIdx, setRoundIdx] = useState(0);
  const [queue, setQueue] = useState<QueueItem[]>(() => buildQueue(deck[0]));
  const [itemIdx, setItemIdx] = useState(0);
  const [loadedA, setLoadedA] = useState<string[]>([]);
  const [loadedB, setLoadedB] = useState<string[]>([]);
  const [trainLeaving, setTrainLeaving] = useState(false);
  const [showTryAgain, setShowTryAgain] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const mountedRef = useRef(true);
  const nextTimerRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);

  const round = deck[roundIdx];
  const currentItem = queue[itemIdx];

  useEffect(() => {
    mountedRef.current = true;
    speak('sorttrain_intro', true);
    return () => {
      mountedRef.current = false;
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (completed && !earnedRef.current) {
      earnedRef.current = true;
      onEarnStar();
    }
    if (!completed) earnedRef.current = false;
  }, [completed, onEarnStar]);

  const handlePickCar = (carId: 'a' | 'b') => {
    if (trainLeaving || completed || !currentItem) return;
    if (currentItem.target !== carId) {
      playGentleTryAgain();
      setShowTryAgain(true);
      setMood('encourage');
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setShowTryAgain(false);
        setMood('idle');
      }, 1100);
      return;
    }

    playPop(carId === 'a' ? 2 : 4);
    setShowTryAgain(false);
    if (carId === 'a') setLoadedA((arr) => [...arr, currentItem.emoji]);
    else setLoadedB((arr) => [...arr, currentItem.emoji]);

    if (turnMode) {
      if (activePlayer === 'pink') setPinkStars((s) => s + 1);
      else setYellowStars((s) => s + 1);
    }

    if (itemIdx + 1 >= queue.length) {
      setTrainLeaving(true);
      setMood('cheer');
      playSuccessChime();
      playRandomPraise(lang);
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        if (roundIdx + 1 >= deck.length) {
          setCompleted(true);
        } else {
          const nextRound = deck[roundIdx + 1];
          setRoundIdx((i) => i + 1);
          setQueue(buildQueue(nextRound));
          setItemIdx(0);
          setLoadedA([]);
          setLoadedB([]);
          setTrainLeaving(false);
          setMood('idle');
          if (turnMode) setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
        }
      }, 1100);
    } else {
      setItemIdx((i) => i + 1);
      setMood('happy');
      if (turnMode) setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
    }
  };

  const handleRestart = () => {
    if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
    if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    const freshDeck = [...SORT_ROUNDS].sort(() => Math.random() - 0.5).slice(0, ROUNDS_PER_GAME);
    setDeck(freshDeck);
    setRoundIdx(0);
    setQueue(buildQueue(freshDeck[0]));
    setItemIdx(0);
    setLoadedA([]);
    setLoadedB([]);
    setTrainLeaving(false);
    setShowTryAgain(false);
    setCompleted(false);
    setMood('idle');
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    speak('sorttrain_intro', true);
  };

  const renderCar = (car: SortCarDef, loaded: string[]) => (
    <button
      type="button"
      data-testid={`sort-car-${car.id}`}
      data-target={currentItem?.target === car.id ? 'true' : 'false'}
      onClick={() => handlePickCar(car.id)}
      className={`kid-btn relative flex flex-col items-center justify-between gap-2 flex-1 min-w-0 max-w-[240px] rounded-3xl border-4 p-3 sm:p-4 shadow-xl cursor-pointer ${car.colorClass}`}
    >
      <div className="flex items-center gap-1.5 text-lg sm:text-2xl font-black">
        <span>{car.emoji}</span>
        <span>{lang === 'yue' ? car.labelYue : car.labelEn}</span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1 min-h-[40px] w-full rounded-2xl bg-white/30 px-2 py-1">
        {loaded.map((em, i) => (
          <span key={`${em}-${i}`} className="text-2xl sm:text-3xl animate-pop-in">
            {em}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-around w-full -mb-5 sm:-mb-6">
        <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-slate-800 border-4 border-slate-300 shadow" />
        <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-slate-800 border-4 border-slate-300 shadow" />
      </div>
    </button>
  );

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full p-2 sm:p-4 gap-2 overflow-hidden ${
        turnMode ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-sky-100 via-cyan-50 to-emerald-100'
      }`}
    >
      {turnMode && (
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          onCheer={() => setCheerCount((c) => c + 1)}
          canSwap={roundIdx === 0 && itemIdx === 0}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      )}

      <div className="flex items-center justify-center gap-3 w-full max-w-3xl shrink-0">
        <MascotSvg id={mascot} mood={mood} size={50} className="hidden sm:block" />
        <div className="flex-1 min-w-0 rounded-2xl bg-white/95 border-3 border-sky-300 px-3 py-1.5 text-center font-black text-sm sm:text-lg text-sky-900 shadow-sm truncate">
          🚂 {tUi(round.titleKey, lang)} · {tUi('sortTrainHint', lang)}
        </div>
        <div
          data-testid="sorttrain-progress"
          className="rounded-full bg-sky-600 text-white font-black text-xs sm:text-sm px-3 py-1.5 shadow shrink-0"
        >
          {itemIdx} / {queue.length}
        </div>
      </div>

      <TryAgainBanner visible={showTryAgain} />

      {/* Current cargo item */}
      <div className="flex-1 min-h-0 flex items-center justify-center">
        {!trainLeaving && currentItem ? (
          <div
            data-testid="sort-current-item"
            className="animate-bounce flex items-center justify-center w-28 h-28 sm:w-36 sm:h-36 rounded-3xl bg-white border-4 border-amber-400 shadow-2xl text-6xl sm:text-7xl"
          >
            {currentItem.emoji}
          </div>
        ) : (
          <div className="text-6xl sm:text-7xl animate-pulse">🎉🚂💨</div>
        )}
      </div>

      {/* Train cars on track */}
      <div className="w-full max-w-3xl pb-4 sm:pb-6 shrink-0">
        <div
          className={`flex items-stretch justify-center gap-2 sm:gap-4 transition-transform duration-700 ${
            trainLeaving ? '-translate-x-[110vw]' : 'translate-x-0'
          }`}
        >
          <div className="hidden sm:flex flex-col items-center justify-center rounded-3xl bg-sky-700 border-4 border-sky-900 px-4 text-4xl text-white shadow-xl shrink-0">
            🚂
          </div>
          {renderCar(round.carA, loadedA)}
          {renderCar(round.carB, loadedB)}
        </div>
        <div className="w-full h-2.5 mt-3 rounded-full bg-slate-600/80 shadow-inner" />
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('sortTrainDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
