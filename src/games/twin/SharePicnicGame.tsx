import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import { MascotMood, MascotSvg } from '../../components/Mascots';
import { RoundCompleteOverlay } from '../../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../../audio/sfx';
import { playRandomPraise } from '../../audio/audioManager';

interface SharePicnicGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface PicnicRound {
  emoji: string;
  total: number;
}

const PICNIC_ROUNDS: PicnicRound[] = [
  { emoji: '🍓', total: 2 },
  { emoji: '🍪', total: 4 },
  { emoji: '🧁', total: 4 },
  { emoji: '🍉', total: 6 },
  { emoji: '🧸', total: 4 },
];

export const SharePicnicGame: React.FC<SharePicnicGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [roundIdx, setRoundIdx] = useState(0);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkCount, setPinkCount] = useState(0);
  const [yellowCount, setYellowCount] = useState(0);
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [mood, setMood] = useState<MascotMood>('happy');
  const [fullPlateShake, setFullPlateShake] = useState<TwinPlayer | null>(null);
  const [thankHeartSide, setThankHeartSide] = useState<TwinPlayer | null>(null);
  const [feasting, setFeasting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    speak('sharepicnic_intro', true);
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [speak]);

  const currentRound = PICNIC_ROUNDS[roundIdx];
  const targetPerSister = currentRound.total / 2;
  const remaining = currentRound.total - pinkCount - yellowCount;
  const isEqualReady =
    pinkCount === targetPerSister && yellowCount === targetPerSister && remaining === 0;

  const handleTapPlate = (plateSide: TwinPlayer) => {
    if (isEqualReady || feasting) return;

    const currentPlateCount = plateSide === 'pink' ? pinkCount : yellowCount;
    if (currentPlateCount >= targetPerSister) {
      playGentleTryAgain();
      setMood('encourage');
      setFullPlateShake(plateSide);
      speak('share_fair_hint', false);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (!mountedRef.current) return;
        setFullPlateShake(null);
        setMood('happy');
      }, 1600);
      return;
    }

    playPop(3);
    setFullPlateShake(null);
    const nextPink = plateSide === 'pink' ? pinkCount + 1 : pinkCount;
    const nextYellow = plateSide === 'yellow' ? yellowCount + 1 : yellowCount;
    setPinkCount(nextPink);
    setYellowCount(nextYellow);

    // Extra celebration when giving to the other sister!
    const gaveToOther = plateSide !== activePlayer;
    if (gaveToOther) {
      setThankHeartSide(plateSide);
      window.setTimeout(() => {
        setThankHeartSide((curr) => (curr === plateSide ? null : curr));
      }, 800);
    }

    if (nextPink === targetPerSister && nextYellow === targetPerSister) {
      setMood('cheer');
      speak('share_equal_yay', false);
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.6 } });
    } else {
      setMood('happy');
      if (gaveToOther) {
        speak('share_thank_you', false);
      }
      setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
    }
  };

  const handleCheersEat = () => {
    if (!isEqualReady || feasting) return;
    setFeasting(true);
    playSuccessChime();
    onEarnStar();
    setPinkStars((s) => s + 1);
    setYellowStars((s) => s + 1);
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.55 } });
    playRandomPraise(langRef.current);

    window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (roundIdx + 1 >= PICNIC_ROUNDS.length) {
        setCompleted(true);
      } else {
        setRoundIdx((r) => r + 1);
        setPinkCount(0);
        setYellowCount(0);
        setFeasting(false);
        setMood('happy');
        setActivePlayer((r) => (r === 'pink' ? 'yellow' : 'pink'));
      }
    }, 1200);
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    setPinkCount(0);
    setYellowCount(0);
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    setFeasting(false);
    setActivePlayer('pink');
    speak('sharepicnic_intro', true);
  };

  const renderPlate = (side: TwinPlayer) => {
    const isPink = side === 'pink';
    const count = isPink ? pinkCount : yellowCount;
    const isShaking = fullPlateShake === side;
    const isThanked = thankHeartSide === side;

    return (
      <button
        type="button"
        data-testid={`picnic-plate-${side}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          handleTapPlate(side);
        }}
        className={`kid-btn relative flex flex-col items-center justify-around gap-2 rounded-[2.25rem] border-4 p-3 portrait:p-4 sm:p-5 h-full min-h-[190px] portrait:min-h-[260px] cursor-pointer transition-all ${
          isShaking
            ? 'animate-wiggle bg-amber-50 border-amber-400'
            : isEqualReady
              ? 'bg-emerald-50 border-emerald-400 ring-4 ring-emerald-300/70'
              : isPink
                ? 'bg-pink-50/95 hover:bg-pink-100/80 border-pink-300'
                : 'bg-yellow-50/95 hover:bg-yellow-100/80 border-amber-300'
        }`}
      >
        {isThanked && (
          <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-rose-500 text-white px-2.5 py-0.5 text-xs font-black shadow animate-bounce whitespace-nowrap">
            💖 {tUi('picnicThankYouBadge', lang)}
          </span>
        )}

        <div
          className={`font-black text-sm sm:text-xl whitespace-nowrap ${
            isPink ? 'text-pink-800' : 'text-amber-900'
          }`}
        >
          {isPink ? `🩷 ${tUi('picnicPinkPlate', lang)}` : `💛 ${tUi('picnicYellowPlate', lang)}`}
        </div>

        {/* Visual circular plate with exact target slots so equal share is obvious */}
        <div
          className={`flex flex-wrap items-center justify-center gap-2 sm:gap-3 w-full max-w-[165px] portrait:max-w-[240px] sm:max-w-[260px] aspect-square rounded-full bg-white border-4 shadow-inner p-3 ${
            isPink ? 'border-pink-200' : 'border-yellow-300'
          }`}
        >
          {Array.from({ length: targetPerSister }).map((_, slotIdx) => {
            const filled = slotIdx < count;
            return (
              <span
                key={slotIdx}
                className={`flex items-center justify-center w-12 h-12 portrait:w-14 portrait:h-14 sm:w-16 sm:h-16 rounded-full text-3xl portrait:text-4xl sm:text-5xl transition-all ${
                  filled
                    ? feasting
                      ? 'animate-bounce scale-110'
                      : 'animate-pop-in bg-amber-50'
                    : 'border-2 border-dashed border-slate-300 bg-slate-50/60 text-transparent'
                }`}
              >
                {filled ? currentRound.emoji : '○'}
              </span>
            );
          })}
        </div>

        <div className="rounded-full bg-white border-2 border-slate-200 px-3 py-0.5 text-xs sm:text-base font-black text-slate-700">
          {count} / {targetPerSister}
        </div>
      </button>
    );
  };

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full px-3 sm:px-5 py-2 sm:py-3.5 transition-colors ${getTurnBgClass(
        activePlayer,
      )}`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto gap-2 portrait:gap-3">
        {/* Progress bar */}
        <div className="flex items-center gap-2 shrink-0">
          {PICNIC_ROUNDS.map((_, i) => (
            <div
              key={i}
              className={`h-3 sm:h-3.5 rounded-full transition-all ${
                i < roundIdx
                  ? 'w-7 sm:w-8 bg-amber-400'
                  : i === roundIdx
                    ? 'w-9 sm:w-10 bg-rose-500'
                    : 'w-3 sm:w-3.5 bg-white/80 border border-rose-200'
              }`}
            />
          ))}
        </div>

        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          canSwap={roundIdx === 0 && pinkCount === 0 && yellowCount === 0}
          onCheer={() => setCheerCount((c) => c + 1)}
          onSwapStarter={() => {
            const swapped: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
            setActivePlayer(swapped);
            speak(swapped === 'pink' ? 'turn_pink' : 'turn_yellow', false);
          }}
        />

        {/* Center Picnic Basket or Equal Celebration */}
        <div className="flex items-center gap-3 sm:gap-4 bg-white/95 rounded-3xl px-4 py-2 sm:px-5 sm:py-2.5 shadow-md border-4 border-amber-300 shrink-0">
          <MascotSvg id={mascot} mood={mood} size={58} className="w-12 h-12 sm:w-16 sm:h-16" />
          {isEqualReady ? (
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <span className="text-sm sm:text-xl font-black text-emerald-700">
                {tUi('picnicEqualBanner', lang)}
              </span>
              <button
                type="button"
                data-testid="picnic-cheers-btn"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleCheersEat();
                }}
                className="kid-btn rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-sm sm:text-lg px-4 py-2 border-3 border-emerald-500 animate-pulse cursor-pointer"
              >
                🎉 {tUi('picnicCheersBtn', lang)}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 rounded-2xl bg-amber-100 border-2 border-amber-300 px-3 py-1">
                <span className="text-2xl sm:text-3xl animate-bounce">{currentRound.emoji}</span>
                <span className="text-xs sm:text-base font-black text-amber-900">
                  🧺 {tUi('picnicBasketLeft', lang)}: {remaining}
                </span>
              </div>
              <span className="hidden sm:inline text-sm font-black text-slate-700">
                {tUi('picnicTapPlateHint', lang)}
              </span>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  speak('sharepicnic_intro', true);
                }}
                className="text-amber-600 cursor-pointer"
                aria-label="Replay voice"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        <TryAgainBanner
          visible={fullPlateShake !== null}
          detailText={lang === 'yue' ? '分一個俾另一邊啦！' : 'Share with the other plate!'}
        />

        {/* Two Big Plates: Left Pink, Right Yellow */}
        <div className="flex-1 min-h-0 grid grid-cols-2 gap-3 sm:gap-6 w-full max-w-3xl pb-1">
          {renderPlate('pink')}
          {renderPlate('yellow')}
        </div>

        {completed && (
          <RoundCompleteOverlay
            mascot={mascot}
            starsEarned={PICNIC_ROUNDS.length}
            title={tUi('picnicDoneTitle', lang)}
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
