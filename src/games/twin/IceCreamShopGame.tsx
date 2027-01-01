import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import { RoundCompleteOverlay } from '../../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../../components/TurnTakingBar';
import { playPop, playSuccessChime } from '../../audio/sfx';

export type IceCreamStep = 'cone' | 'scoop1' | 'scoop2' | 'topping' | 'serve';

export interface IceCreamConeDef {
  id: string;
  emoji: string;
  fill: string;
  stroke: string;
  isCup: boolean;
  label: { yue: string; en: string };
}

export interface IceCreamFlavorDef {
  id: string;
  emoji: string;
  color: string;
  shade: string;
  label: { yue: string; en: string };
}

export interface IceCreamToppingDef {
  id: string;
  emoji: string;
  label: { yue: string; en: string };
}

export const ICE_CREAM_CONES: IceCreamConeDef[] = [
  { id: 'waffle', emoji: '🍦', fill: '#f59e0b', stroke: '#b45309', isCup: false, label: { yue: '脆甜筒', en: 'Waffle Cone' } },
  { id: 'pink_cup', emoji: '🧁', fill: '#f472b6', stroke: '#be185d', isCup: true, label: { yue: '粉紅杯', en: 'Pink Cup' } },
  { id: 'sky_cup', emoji: '🥣', fill: '#38bdf8', stroke: '#0369a1', isCup: true, label: { yue: '藍色杯', en: 'Sky Cup' } },
];

export const ICE_CREAM_FLAVORS: IceCreamFlavorDef[] = [
  { id: 'strawberry', emoji: '🍓', color: '#fb7185', shade: '#e11d48', label: { yue: '士多啤梨', en: 'Strawberry' } },
  { id: 'vanilla', emoji: '🍦', color: '#fef3c7', shade: '#d97706', label: { yue: '雲呢拿', en: 'Vanilla' } },
  { id: 'chocolate', emoji: '🍫', color: '#92400e', shade: '#451a03', label: { yue: '朱古力', en: 'Chocolate' } },
  { id: 'matcha', emoji: '🍵', color: '#86efac', shade: '#16a34a', label: { yue: '抹茶', en: 'Matcha' } },
  { id: 'mango', emoji: '🥭', color: '#fcd34d', shade: '#d97706', label: { yue: '芒果', en: 'Mango' } },
  { id: 'blueberry', emoji: '🫐', color: '#93c5fd', shade: '#2563eb', label: { yue: '藍莓', en: 'Blueberry' } },
];

export const ICE_CREAM_TOPPINGS: IceCreamToppingDef[] = [
  { id: 'cherry', emoji: '🍒', label: { yue: '車厘子', en: 'Cherry' } },
  { id: 'sprinkles', emoji: '🌈', label: { yue: '彩針', en: 'Sprinkles' } },
  { id: 'cookie', emoji: '🍪', label: { yue: '曲奇', en: 'Cookie' } },
  { id: 'stars', emoji: '⭐', label: { yue: '星星糖', en: 'Stars' } },
  { id: 'heart', emoji: '💖', label: { yue: '心心糖', en: 'Hearts' } },
];

export const ICE_CREAM_CUSTOMERS = ['🐻', '🐰', '🐱', '🐼', '🦁'] as const;
export const TOTAL_CONES = 3;

interface Props {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export const IceCreamShopGame: React.FC<Props> = ({
  mascot,
  turnMode = true,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const [coneIdx, setConeIdx] = useState(0);
  const [step, setStep] = useState<IceCreamStep>('cone');
  const [coneId, setConeId] = useState<string | null>(null);
  const [scoop1Id, setScoop1Id] = useState<string | null>(null);
  const [scoop2Id, setScoop2Id] = useState<string | null>(null);
  const [toppingId, setToppingId] = useState<string | null>(null);
  const [complete, setComplete] = useState(false);
  const [servingBurst, setServingBurst] = useState(false);
  const serveTimerRef = useRef<number | null>(null);

  const selectedCone = ICE_CREAM_CONES.find((c) => c.id === coneId) ?? null;
  const selectedScoop1 = ICE_CREAM_FLAVORS.find((f) => f.id === scoop1Id) ?? null;
  const selectedScoop2 = ICE_CREAM_FLAVORS.find((f) => f.id === scoop2Id) ?? null;
  const selectedTopping = ICE_CREAM_TOPPINGS.find((t) => t.id === toppingId) ?? null;
  const customerEmoji = ICE_CREAM_CUSTOMERS[coneIdx % ICE_CREAM_CUSTOMERS.length];

  useEffect(() => {
    speak('icecream_intro', true);
    return () => {
      if (serveTimerRef.current !== null) {
        window.clearTimeout(serveTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const advanceTurn = () => {
    if (!turnMode) return;
    setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
  };

  const awardPlayerStar = () => {
    if (!turnMode) return;
    if (activePlayer === 'pink') setPinkStars((s) => s + 1);
    else setYellowStars((s) => s + 1);
  };

  const handlePickCone = (id: string) => {
    if (step !== 'cone') return;
    playPop(1);
    setConeId(id);
    setStep('scoop1');
    speak('icecream_scoop', false);
    advanceTurn();
  };

  const handlePickFlavor = (id: string) => {
    if (step === 'scoop1') {
      playPop(2);
      setScoop1Id(id);
      setStep('scoop2');
      speak('icecream_scoop', false);
      advanceTurn();
    } else if (step === 'scoop2') {
      playPop(3);
      setScoop2Id(id);
      setStep('topping');
      speak('icecream_topping', false);
      advanceTurn();
    }
  };

  const handlePickTopping = (id: string) => {
    if (step !== 'topping') return;
    playPop(4);
    setToppingId(id);
    setStep('serve');
    speak('icecream_yummy', false);
    advanceTurn();
  };

  const handleServe = () => {
    if (step !== 'serve' || servingBurst) return;
    playSuccessChime();
    awardPlayerStar();
    confetti({ particleCount: 65, spread: 75, origin: { y: 0.58 } });
    setServingBurst(true);

    const nextConeIdx = coneIdx + 1;
    if (serveTimerRef.current !== null) window.clearTimeout(serveTimerRef.current);
    serveTimerRef.current = window.setTimeout(() => {
      serveTimerRef.current = null;
      setServingBurst(false);
      if (nextConeIdx >= TOTAL_CONES) {
        setComplete(true);
        onEarnStar();
      } else {
        setConeIdx(nextConeIdx);
        setConeId(null);
        setScoop1Id(null);
        setScoop2Id(null);
        setToppingId(null);
        setStep('cone');
        speak('icecream_cone', false);
        advanceTurn();
      }
    }, 900);
  };

  const handleRestart = () => {
    if (serveTimerRef.current !== null) {
      window.clearTimeout(serveTimerRef.current);
      serveTimerRef.current = null;
    }
    playPop(2);
    setConeIdx(0);
    setStep('cone');
    setConeId(null);
    setScoop1Id(null);
    setScoop2Id(null);
    setToppingId(null);
    setServingBurst(false);
    setComplete(false);
    speak('icecream_intro', true);
  };

  const stepPromptKey =
    step === 'cone'
      ? 'icecreamStepCone'
      : step === 'scoop1'
        ? 'icecreamStepScoop1'
        : step === 'scoop2'
          ? 'icecreamStepScoop2'
          : step === 'topping'
            ? 'icecreamStepTopping'
            : 'icecreamServeBtn';

  return (
    <div
      data-testid="icecream-stage"
      className={`relative h-full w-full flex flex-col items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-3 overflow-y-auto ${
        turnMode ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-pink-50 via-amber-50 to-sky-50'
      }`}
    >
      {turnMode ? (
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          onCheer={() => setCheerCount((c) => c + 1)}
          canSwap={step === 'cone' && coneIdx === 0}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      ) : (
        <div className="w-full max-w-3xl flex items-center justify-center shrink-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border-2 border-pink-200 px-4 py-1 shadow-sm font-black text-pink-900">
            <span>🍨</span>
            <span>
              {Math.min(coneIdx + 1, TOTAL_CONES)} / {TOTAL_CONES}
            </span>
          </div>
        </div>
      )}

      {/* Counter & Live SVG Ice Cream Stack */}
      <div className="flex-1 min-h-0 w-full max-w-2xl flex flex-col items-center justify-center gap-1.5">
        <div className="flex items-center gap-3">
          <span
            className={`text-5xl sm:text-6xl transition-transform ${servingBurst ? 'scale-125 animate-bounce' : ''}`}
            aria-hidden="true"
          >
            {customerEmoji}
          </span>
          <div className="rounded-2xl bg-white/95 border-2 border-amber-300 px-4 py-2 shadow-sm font-black text-sm sm:text-lg text-amber-900">
            {tUi(stepPromptKey, lang)}
          </div>
          <span className="rounded-full bg-white/90 border-2 border-pink-200 px-2.5 py-1 text-xs font-black text-pink-700">
            {Math.min(coneIdx + 1, TOTAL_CONES)}/{TOTAL_CONES}
          </span>
        </div>

        <div
          className={`relative flex items-end justify-center w-56 h-48 sm:w-64 sm:h-56 transition-transform duration-300 ${
            servingBurst ? 'scale-110 -translate-y-2' : ''
          }`}
        >
          <svg viewBox="0 0 200 220" className="w-full h-full drop-shadow-md">
            {/* Soft counter plate */}
            <ellipse cx="100" cy="200" rx="76" ry="12" fill="#fde68a" stroke="#f59e0b" strokeWidth="3" />

            {/* Cone / Cup */}
            {selectedCone ? (
              selectedCone.isCup ? (
                <g>
                  <path
                    d="M58 138 L142 138 L128 198 L72 198 Z"
                    fill={selectedCone.fill}
                    stroke={selectedCone.stroke}
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                  <rect x="52" y="130" width="96" height="14" rx="7" fill="#ffffff" stroke={selectedCone.stroke} strokeWidth="3" />
                </g>
              ) : (
                <g>
                  <path
                    d="M62 126 L138 126 L100 202 Z"
                    fill={selectedCone.fill}
                    stroke={selectedCone.stroke}
                    strokeWidth="4"
                    strokeLinejoin="round"
                  />
                  <path d="M74 146 L126 146 M82 164 L118 164 M90 182 L110 182" stroke="#fef3c7" strokeWidth="2.5" opacity="0.7" />
                </g>
              )
            ) : (
              <path
                d="M68 132 L132 132 L100 198 Z"
                fill="rgba(255,255,255,0.55)"
                stroke="#cbd5e1"
                strokeWidth="3"
                strokeDasharray="6 6"
              />
            )}

            {/* Scoop 1 */}
            {selectedScoop1 && (
              <g>
                <circle cx="100" cy="112" r="36" fill={selectedScoop1.color} stroke={selectedScoop1.shade} strokeWidth="4" />
                <ellipse cx="88" cy="100" rx="10" ry="6" fill="rgba(255,255,255,0.45)" transform="rotate(-20 88 100)" />
              </g>
            )}

            {/* Scoop 2 */}
            {selectedScoop2 && (
              <g>
                <circle cx="100" cy="68" r="31" fill={selectedScoop2.color} stroke={selectedScoop2.shade} strokeWidth="4" />
                <ellipse cx="90" cy="57" rx="8" ry="5" fill="rgba(255,255,255,0.45)" transform="rotate(-20 90 57)" />
              </g>
            )}

            {/* Topping decorations */}
            {selectedTopping && (
              <g>
                {selectedTopping.id === 'sprinkles' && (
                  <>
                    <rect x="82" y="54" width="10" height="4" rx="2" fill="#ef4444" transform="rotate(20 82 54)" />
                    <rect x="108" y="56" width="10" height="4" rx="2" fill="#3b82f6" transform="rotate(-25 108 56)" />
                    <rect x="96" y="72" width="10" height="4" rx="2" fill="#eab308" transform="rotate(10 96 72)" />
                    <rect x="80" y="106" width="10" height="4" rx="2" fill="#22c55e" transform="rotate(-15 80 106)" />
                    <rect x="112" y="110" width="10" height="4" rx="2" fill="#a855f7" transform="rotate(25 112 110)" />
                  </>
                )}
                <text x="100" y="34" textAnchor="middle" fontSize="34">
                  {selectedTopping.emoji}
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Step Choice Tray */}
      <div className="w-full max-w-3xl bg-white/90 rounded-3xl border-4 border-pink-200 p-2.5 sm:p-3 shadow-md shrink-0">
        {step === 'cone' && (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {ICE_CREAM_CONES.map((cone) => (
              <button
                key={cone.id}
                type="button"
                data-testid={`icecream-cone-${cone.id}`}
                onClick={() => handlePickCone(cone.id)}
                className="kid-btn flex flex-col items-center justify-center gap-1 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 py-3 px-2 cursor-pointer"
              >
                <span className="text-4xl sm:text-5xl leading-none">{cone.emoji}</span>
                <span className="text-xs sm:text-sm font-black text-amber-950">{cone.label[lang]}</span>
              </button>
            ))}
          </div>
        )}

        {(step === 'scoop1' || step === 'scoop2') && (
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {ICE_CREAM_FLAVORS.map((flavor) => (
              <button
                key={flavor.id}
                type="button"
                data-testid={`icecream-flavor-${flavor.id}`}
                onClick={() => handlePickFlavor(flavor.id)}
                className="kid-btn flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-slate-200 hover:border-pink-400 bg-white py-2 px-1 cursor-pointer"
              >
                <span
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-2xl sm:text-3xl border-2"
                  style={{ backgroundColor: flavor.color, borderColor: flavor.shade }}
                >
                  {flavor.emoji}
                </span>
                <span className="text-[11px] sm:text-xs font-black text-slate-800 whitespace-nowrap">
                  {flavor.label[lang]}
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 'topping' && (
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {ICE_CREAM_TOPPINGS.map((top) => (
              <button
                key={top.id}
                type="button"
                data-testid={`icecream-topping-${top.id}`}
                onClick={() => handlePickTopping(top.id)}
                className="kid-btn flex flex-col items-center justify-center gap-1 rounded-2xl bg-pink-50 hover:bg-pink-100 border-2 border-pink-300 py-2.5 px-1 cursor-pointer"
              >
                <span className="text-3xl sm:text-4xl leading-none">{top.emoji}</span>
                <span className="text-[10px] sm:text-xs font-black text-pink-950 whitespace-nowrap">
                  {top.label[lang]}
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 'serve' && (
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="icecream-serve-btn"
              onClick={handleServe}
              className="kid-btn rounded-3xl bg-emerald-400 hover:bg-emerald-300 border-4 border-emerald-600 text-emerald-950 font-black text-xl sm:text-2xl px-8 py-3.5 shadow-lg cursor-pointer animate-bounce"
            >
              🎉 {tUi('icecreamServeBtn', lang)} {customerEmoji}
            </button>
          </div>
        )}
      </div>

      {complete && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('icecreamDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
