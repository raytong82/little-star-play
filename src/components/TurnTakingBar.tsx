import React, { useState } from 'react';
import { ArrowLeftRight, Heart, Star } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';

export type TwinPlayer = 'pink' | 'blue';

export function getTurnBgClass(player: TwinPlayer): string {
  return player === 'pink'
    ? 'bg-gradient-to-b from-pink-100/85 via-rose-50/75 to-amber-50/65'
    : 'bg-gradient-to-b from-sky-100/85 via-cyan-50/75 to-amber-50/65';
}

interface TurnTakingBarProps {
  activePlayer: TwinPlayer;
  pinkStars: number;
  blueStars: number;
  cheerCount?: number;
  onCheer?: () => void;
  onSwapStarter?: () => void;
  canSwap?: boolean;
}

export const TurnTakingBar: React.FC<TurnTakingBarProps> = ({
  activePlayer,
  pinkStars,
  blueStars,
  cheerCount = 0,
  onCheer,
  onSwapStarter,
  canSwap = false,
}) => {
  const { lang } = useLanguage();
  const [cheerBurstSide, setCheerBurstSide] = useState<TwinPlayer | null>(null);

  const handleCheerClick = (waitingSide: TwinPlayer) => {
    playPop(4);
    setCheerBurstSide(waitingSide);
    window.setTimeout(() => {
      setCheerBurstSide((curr) => (curr === waitingSide ? null : curr));
    }, 650);
    onCheer?.();
  };

  const renderBadge = (side: TwinPlayer) => {
    const isActive = activePlayer === side;
    const isPink = side === 'pink';
    const stars = isPink ? pinkStars : blueStars;
    const name = isPink ? tUi('pinkSister', lang) : tUi('blueSister', lang);
    const activeBorder = isPink
      ? 'bg-pink-500 text-white border-pink-600 shadow-lg ring-4 ring-pink-300/80 scale-[1.03]'
      : 'bg-sky-500 text-white border-sky-600 shadow-lg ring-4 ring-sky-300/80 scale-[1.03]';
    const waitingStyle = isPink
      ? 'bg-pink-50/95 text-pink-900 border-pink-200'
      : 'bg-sky-50/95 text-sky-900 border-sky-200';

    return (
      <div
        data-testid={`turn-badge-${side}`}
        data-active={isActive ? 'true' : 'false'}
        className={`relative flex-1 min-w-0 flex items-center justify-between gap-2 rounded-2xl border-3 sm:border-4 px-2.5 py-2 sm:px-4 sm:py-2.5 transition-all ${
          isActive ? activeBorder : waitingStyle
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="text-xl sm:text-2xl shrink-0" aria-hidden="true">
            {isPink ? '🩷' : '💙'}
          </span>
          <div className="min-w-0 text-left">
            <div className="font-black text-xs sm:text-base whitespace-nowrap leading-tight">
              {name}
            </div>
            <div
              className={`text-[10px] sm:text-xs font-extrabold whitespace-nowrap leading-tight ${
                isActive ? 'text-white/95' : 'opacity-75'
              }`}
            >
              {isActive ? `1️⃣ ${tUi('yourTurnShort', lang)}` : `2️⃣ ${tUi('waitingInLine', lang)}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isActive && onCheer && (
            <button
              type="button"
              data-testid={`cheer-btn-${side}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleCheerClick(side);
              }}
              className="kid-btn relative flex items-center gap-1 rounded-xl bg-amber-300 hover:bg-amber-200 text-amber-950 border-2 border-amber-500 px-2 py-1 text-[11px] sm:text-xs font-black whitespace-nowrap cursor-pointer"
            >
              <span>👏</span>
              <span className="hidden sm:inline">{tUi('cheerSisterBtn', lang)}</span>
              {cheerBurstSide === side && (
                <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 text-base animate-bounce">
                  💛
                </span>
              )}
            </button>
          )}
          <div
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs sm:text-sm font-black shrink-0 ${
              isActive
                ? 'bg-white/25 text-white'
                : 'bg-white border border-amber-300 text-amber-700'
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
            <span>{stars}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full max-w-3xl flex flex-col items-center gap-1.5 shrink-0">
      <div className="w-full flex items-center gap-2 sm:gap-3">
        {renderBadge('pink')}
        {renderBadge('blue')}
      </div>
      {(cheerCount > 0 || (canSwap && onSwapStarter)) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {canSwap && onSwapStarter && (
            <button
              type="button"
              data-testid="swap-starter-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                playPop(2);
                onSwapStarter();
              }}
              title={tUi('swapFirstBtn', lang)}
              aria-label={tUi('swapFirstBtn', lang)}
              className="kid-btn inline-flex items-center gap-1 rounded-full bg-white hover:bg-amber-50 border-2 border-amber-300 text-amber-900 px-3 py-0.5 text-xs font-black cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-amber-600" />
              <span>{tUi('swapFirstBtn', lang)}</span>
            </button>
          )}
          {cheerCount > 0 && (
            <div className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-black text-rose-600">
              <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
              <span>× {cheerCount}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
