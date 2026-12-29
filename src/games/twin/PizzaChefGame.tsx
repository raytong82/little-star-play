import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import { MascotMood, MascotSvg } from '../../components/Mascots';
import { RoundCompleteOverlay } from '../../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../../components/TurnTakingBar';
import { playPop, playSuccessChime } from '../../audio/sfx';
import { playRandomPraise } from '../../audio/audioManager';

interface PizzaChefGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type Stage = 'sauce' | 'cheese' | 'toppings' | 'bake' | 'share';

const SPOTS = [
  { x: 110, y: 74 },
  { x: 162, y: 66 },
  { x: 204, y: 98 },
  { x: 196, y: 152 },
  { x: 146, y: 184 },
  { x: 96, y: 170 },
  { x: 76, y: 120 },
  { x: 140, y: 124 },
];

const TOPPINGS = ['🍅', '🍄', '🍍', '🌽', '🫑', '🧀'];
const TARGET_TOPPINGS = 6;

interface PlacedTopping {
  x: number;
  y: number;
  emoji: string;
  by: TwinPlayer;
}

export const PizzaChefGame: React.FC<PizzaChefGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [stage, setStage] = useState<Stage>('sauce');
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [sauceDone, setSauceDone] = useState<boolean[]>(() => SPOTS.map(() => false));
  const [cheeseDone, setCheeseDone] = useState<boolean[]>(() => SPOTS.map(() => false));
  const [selectedTopping, setSelectedTopping] = useState<string>(TOPPINGS[0]);
  const [placedToppings, setPlacedToppings] = useState<PlacedTopping[]>([]);
  const [baking, setBaking] = useState(false);
  const [baked, setBaked] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [mood, setMood] = useState<MascotMood>('idle');

  const mountedRef = useRef(true);
  const timerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    speak('pizzachef_intro', true);
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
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

  const handleSauceSpot = (idx: number) => {
    if (stage !== 'sauce' || sauceDone[idx]) return;
    playPop(2);
    const next = sauceDone.map((v, i) => (i === idx ? true : v));
    setSauceDone(next);
    if (next.every(Boolean)) {
      playSuccessChime();
      setPinkStars((s) => s + 1);
      setStage('cheese');
      setActivePlayer('yellow');
      speak('pizzachef_cheese', true);
    }
  };

  const handleCheeseSpot = (idx: number) => {
    if (stage !== 'cheese' || cheeseDone[idx]) return;
    playPop(3);
    const next = cheeseDone.map((v, i) => (i === idx ? true : v));
    setCheeseDone(next);
    if (next.every(Boolean)) {
      playSuccessChime();
      setYellowStars((s) => s + 1);
      setStage('toppings');
      setActivePlayer('pink');
      speak('pizzachef_toppings', true);
    }
  };

  const handlePlaceTopping = (x: number, y: number) => {
    if (stage !== 'toppings' || placedToppings.length >= TARGET_TOPPINGS) return;
    playPop(4);
    const next: PlacedTopping[] = [
      ...placedToppings,
      { x, y, emoji: selectedTopping, by: activePlayer },
    ];
    setPlacedToppings(next);
    if (activePlayer === 'pink') setPinkStars((s) => s + 1);
    else setYellowStars((s) => s + 1);

    if (next.length >= TARGET_TOPPINGS) {
      playSuccessChime();
      setStage('bake');
      speak('pizzachef_bake', true);
    } else {
      setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
    }
  };

  const handleBake = () => {
    if (stage !== 'bake' || baking) return;
    playPop(5);
    setBaking(true);
    setMood('happy');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setBaking(false);
      setBaked(true);
      setStage('share');
      playSuccessChime();
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.55 } });
      speak('pizzachef_share', true);
    }, 1000);
  };

  const handleShareDone = () => {
    if (completed) return;
    playSuccessChime();
    playRandomPraise(lang);
    setMood('cheer');
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.5 } });
    setCompleted(true);
  };

  const handleRestart = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setStage('sauce');
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    setSauceDone(SPOTS.map(() => false));
    setCheeseDone(SPOTS.map(() => false));
    setPlacedToppings([]);
    setSelectedTopping(TOPPINGS[0]);
    setBaking(false);
    setBaked(false);
    setCompleted(false);
    setMood('idle');
    speak('pizzachef_sauce', true);
  };

  const stageTitle =
    stage === 'sauce'
      ? tUi('pizzaStageSauce', lang)
      : stage === 'cheese'
        ? tUi('pizzaStageCheese', lang)
        : stage === 'toppings'
          ? tUi('pizzaStageToppings', lang)
          : stage === 'bake'
            ? tUi('pizzaStageBake', lang)
            : tUi('pizzaStageShare', lang);

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full p-2 sm:p-4 gap-2 overflow-hidden ${getTurnBgClass(
        activePlayer,
      )}`}
    >
      <TurnTakingBar
        activePlayer={activePlayer}
        pinkStars={pinkStars}
        yellowStars={yellowStars}
        cheerCount={cheerCount}
        onCheer={() => setCheerCount((c) => c + 1)}
        canSwap={stage === 'sauce' && sauceDone.every((v) => !v)}
        onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
      />

      <div className="flex items-center justify-center gap-2 w-full max-w-3xl shrink-0">
        <MascotSvg id={mascot} mood={mood} size={50} className="hidden sm:block" />
        <div
          data-testid="pizza-stage-label"
          className="flex-1 min-w-0 rounded-2xl bg-white/95 border-3 border-orange-300 px-3 py-1.5 text-center font-black text-sm sm:text-lg text-orange-900 shadow-sm truncate"
        >
          🍕 {stageTitle}
        </div>
        {stage === 'toppings' && (
          <div className="rounded-full bg-orange-500 text-white font-black text-xs sm:text-sm px-3 py-1.5 shadow shrink-0">
            {placedToppings.length} / {TARGET_TOPPINGS}
          </div>
        )}
      </div>

      {/* Main pizza board */}
      <div className="flex-1 min-h-0 w-full max-w-3xl flex flex-col sm:flex-row items-center justify-center gap-3">
        <div className="relative flex items-center justify-center">
          <svg
            viewBox="0 0 280 250"
            data-testid="pizza-board"
            className={`w-64 h-60 sm:w-80 sm:h-72 transition-transform duration-500 select-none ${
              baking ? 'scale-95 brightness-95 animate-pulse' : ''
            }`}
            onClick={(e) => {
              if (stage !== 'toppings') return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (rect.width <= 0 || rect.height <= 0) return;
              const x = ((e.clientX - rect.left) / rect.width) * 280;
              const y = ((e.clientY - rect.top) / rect.height) * 250;
              if (Math.hypot(x - 140, y - 125) <= 95) {
                handlePlaceTopping(x, y);
              }
            }}
          >
            {/* Oven glow when baking */}
            {baking && (
              <rect
                x="10"
                y="6"
                width="260"
                height="238"
                rx="32"
                fill="rgba(251,146,60,0.35)"
                stroke="#f97316"
                strokeWidth="6"
              />
            )}
            {/* Wooden peel */}
            <circle cx="140" cy="125" r="112" fill="#d97706" stroke="#92400e" strokeWidth="5" />
            {/* Crust */}
            <circle
              cx="140"
              cy="125"
              r="98"
              fill={baked ? '#d97706' : '#f59e0b'}
              stroke="#b45309"
              strokeWidth="4"
            />
            {/* Dough */}
            <circle cx="140" cy="125" r="82" fill={baked ? '#fde68a' : '#fef3c7'} />

            {/* Sauce spots */}
            {SPOTS.map((pt, i) => {
              const showSauce = sauceDone[i];
              return (
                <g
                  key={`sauce-${i}`}
                  data-testid={`pizza-sauce-spot-${i}`}
                  className={stage === 'sauce' && !showSauce ? 'cursor-pointer' : ''}
                  onClick={() => handleSauceSpot(i)}
                >
                  {showSauce ? (
                    <circle cx={pt.x} cy={pt.y} r="31" fill="#ef4444" opacity="0.92" />
                  ) : stage === 'sauce' ? (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="18"
                      fill="#fecaca"
                      stroke="#ef4444"
                      strokeWidth="3"
                      strokeDasharray="4 4"
                      className="animate-pulse"
                    />
                  ) : null}
                </g>
              );
            })}

            {/* Cheese spots */}
            {SPOTS.map((pt, i) => {
              const showCheese = cheeseDone[i];
              return (
                <g
                  key={`cheese-${i}`}
                  data-testid={`pizza-cheese-spot-${i}`}
                  className={stage === 'cheese' && !showCheese ? 'cursor-pointer' : ''}
                  onClick={() => handleCheeseSpot(i)}
                >
                  {showCheese ? (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="25"
                      fill={baked ? '#f59e0b' : '#fde047'}
                      opacity="0.92"
                    />
                  ) : stage === 'cheese' ? (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="18"
                      fill="#fef9c3"
                      stroke="#eab308"
                      strokeWidth="3"
                      strokeDasharray="4 4"
                      className="animate-pulse"
                    />
                  ) : null}
                </g>
              );
            })}

            {/* Placed toppings */}
            {placedToppings.map((tp, i) => (
              <text
                key={`tp-${i}`}
                x={tp.x}
                y={tp.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="28"
                pointerEvents="none"
              >
                {tp.emoji}
              </text>
            ))}

            {/* Fair-share slice lines */}
            {stage === 'share' && (
              <>
                <line x1="140" y1="27" x2="140" y2="223" stroke="#92400e" strokeWidth="5" />
                <line x1="42" y1="125" x2="238" y2="125" stroke="#92400e" strokeWidth="5" />
                <text x="96" y="88" fontSize="22" textAnchor="middle">🩷</text>
                <text x="184" y="88" fontSize="22" textAnchor="middle">💛</text>
                <text x="96" y="168" fontSize="22" textAnchor="middle">🩷</text>
                <text x="184" y="168" fontSize="22" textAnchor="middle">💛</text>
              </>
            )}
          </svg>
        </div>

        {/* Stage action controls */}
        {stage === 'toppings' && (
          <div className="flex sm:flex-col items-center justify-center gap-2 shrink-0 flex-wrap">
            {TOPPINGS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                data-testid={`topping-${emoji}`}
                aria-pressed={selectedTopping === emoji}
                onClick={() => {
                  playPop(2);
                  setSelectedTopping(emoji);
                }}
                className={`kid-btn w-12 h-12 sm:w-14 sm:h-14 rounded-2xl text-2xl sm:text-3xl border-3 cursor-pointer ${
                  selectedTopping === emoji
                    ? 'bg-orange-400 border-orange-600 shadow-lg scale-110'
                    : 'bg-white/95 border-orange-200 hover:bg-orange-50'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {stage === 'bake' && (
          <button
            type="button"
            data-testid="pizza-bake-btn"
            disabled={baking}
            onClick={handleBake}
            className="kid-btn rounded-3xl bg-orange-500 hover:bg-orange-400 disabled:opacity-60 border-4 border-orange-700 text-white font-black text-xl sm:text-2xl px-8 py-4 shadow-xl cursor-pointer"
          >
            {tUi('pizzaBakeBtn', lang)}
          </button>
        )}

        {stage === 'share' && (
          <div className="flex flex-col items-center gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-pink-100 border-3 border-pink-400 px-4 py-2 font-black text-pink-900">
                🩷 2 🍕
              </div>
              <div className="rounded-2xl bg-yellow-100 border-3 border-amber-400 px-4 py-2 font-black text-amber-900">
                💛 2 🍕
              </div>
            </div>
            <button
              type="button"
              data-testid="pizza-share-btn"
              onClick={handleShareDone}
              className="kid-btn rounded-3xl bg-emerald-500 hover:bg-emerald-400 border-4 border-emerald-700 text-white font-black text-xl sm:text-2xl px-7 py-3.5 shadow-xl cursor-pointer"
            >
              🎉 {tUi('pizzaShareBtn', lang)}
            </button>
          </div>
        )}
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('pizzaDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
