import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeftRight, Heart, Star, Volume2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import { MascotSvg } from '../../components/Mascots';
import { RoundCompleteOverlay } from '../../components/RoundCompleteOverlay';
import { TwinPlayer, getTurnBgClass } from '../../components/TurnTakingBar';
import { playPop, playSuccessChime } from '../../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../../audio/audioManager';

interface QueueSlideGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type StationId = 'slide' | 'icecream' | 'carousel';

const STATIONS: { id: StationId; emoji: string; labelKey: 'stationSlide' | 'stationIceCream' | 'stationCarousel' }[] = [
  { id: 'slide', emoji: '🛝', labelKey: 'stationSlide' },
  { id: 'icecream', emoji: '🍦', labelKey: 'stationIceCream' },
  { id: 'carousel', emoji: '🎠', labelKey: 'stationCarousel' },
];

const FLAVORS = ['🍓', '🥭', '🍫'] as const;
const TOTAL_TURNS = 6;

export const QueueSlideGame: React.FC<QueueSlideGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [turnIdx, setTurnIdx] = useState(0);
  const [firstPlayer, setFirstPlayer] = useState<TwinPlayer>('pink');
  const [station, setStation] = useState<StationId>('slide');
  const [step, setStep] = useState<0 | 1 | 2>(0); // 0=ready, 1=halfway (climbed/picked/mounted), 2=wheee!
  const [pickedFlavor, setPickedFlavor] = useState<string>('🍓');
  const [pinkTurns, setPinkTurns] = useState(0);
  const [yellowTurns, setYellowTurns] = useState(0);
  const [pinkPatience, setPinkPatience] = useState(0);
  const [yellowPatience, setYellowPatience] = useState(0);
  const [cheerBurst, setCheerBurst] = useState<TwinPlayer | null>(null);
  const [completed, setCompleted] = useState(false);

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    speak('queueslide_intro', true);
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [speak]);

  const activePlayer: TwinPlayer =
    turnIdx % 2 === 0 ? firstPlayer : firstPlayer === 'pink' ? 'yellow' : 'pink';
  const waitingPlayer: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';

  const handleStationSelect = (nextStation: StationId) => {
    if (step === 2) return;
    playPop(2);
    setStation(nextStation);
    setStep(0);
  };

  const handleSwapStarter = () => {
    if (turnIdx > 0 || step !== 0) return;
    playPop(2);
    const nextFirst: TwinPlayer = firstPlayer === 'pink' ? 'yellow' : 'pink';
    setFirstPlayer(nextFirst);
    speak(nextFirst === 'pink' ? 'queue_next_pink' : 'queue_next_yellow', false);
  };

  const handleStepAction = (flavorChoice?: string) => {
    if (step === 2) return;

    if (step === 0) {
      playPop(3);
      if (flavorChoice) setPickedFlavor(flavorChoice);
      setStep(1);
      return;
    }

    // Step 1 -> Step 2 (Wheee! Complete turn!)
    setStep(2);
    playSuccessChime();
    onEarnStar();
    if (activePlayer === 'pink') {
      setPinkTurns((n) => n + 1);
    } else {
      setYellowTurns((n) => n + 1);
    }
    confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
    playRandomPraise(langRef.current);
    speak('queue_wheee', false);

    timerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      const nextTurn = turnIdx + 1;
      if (nextTurn >= TOTAL_TURNS) {
        setCompleted(true);
        return;
      }
      setTurnIdx(nextTurn);
      setStep(0);
      // Auto-rotate station every 2 turns so both girls enjoy each station
      const autoStation = STATIONS[Math.floor(nextTurn / 2) % STATIONS.length].id;
      setStation(autoStation);

      const nextActive: TwinPlayer =
        nextTurn % 2 === 0 ? firstPlayer : firstPlayer === 'pink' ? 'yellow' : 'pink';
      const nextClip = nextActive === 'pink' ? 'queue_next_pink' : 'queue_next_yellow';
      setCurrentPrompt(nextClip);
      playVoiceSequence([nextClip], langRef.current);
    }, 1500);
  };

  const handleCheerWaiting = () => {
    playPop(4);
    if (waitingPlayer === 'pink') setPinkPatience((n) => n + 1);
    else setYellowPatience((n) => n + 1);
    setCheerBurst(waitingPlayer);
    speak('turn_cheer', false);
    window.setTimeout(() => {
      setCheerBurst((curr) => (curr === waitingPlayer ? null : curr));
    }, 700);
  };

  const handlePlayAgain = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setCompleted(false);
    setTurnIdx(0);
    setStation('slide');
    setStep(0);
    setPinkTurns(0);
    setYellowTurns(0);
    setPinkPatience(0);
    setYellowPatience(0);
    speak('queueslide_intro', true);
  };

  const renderQueueBadge = (spot: 1 | 2, who: TwinPlayer) => {
    const isPink = who === 'pink';
    return (
      <div
        data-testid={`queue-spot-${spot}`}
        data-player={who}
        className={`flex items-center gap-2 rounded-2xl border-3 px-3 py-1.5 sm:px-4 sm:py-2 transition-all duration-500 ${
          spot === 1
            ? isPink
              ? 'bg-pink-500 text-white border-pink-600 shadow-lg scale-105'
              : 'bg-amber-400 text-amber-950 border-amber-500 shadow-lg scale-105'
            : isPink
              ? 'bg-pink-50 text-pink-900 border-pink-200 opacity-90'
              : 'bg-yellow-50 text-amber-950 border-yellow-300 opacity-90'
        }`}
      >
        <span className="text-xl sm:text-2xl">{isPink ? '🩷👧' : '💛👧'}</span>
        <div className="text-left">
          <div className="text-xs sm:text-sm font-black whitespace-nowrap leading-tight">
            {isPink ? tUi('pinkSister', lang) : tUi('yellowSister', lang)}
          </div>
          <div className="text-[10px] sm:text-xs font-bold whitespace-nowrap leading-tight opacity-90">
            {spot === 1 ? tUi('queueSpot1', lang) : tUi('queueSpot2', lang)}
          </div>
        </div>
      </div>
    );
  };

  const renderStationScene = () => {
    const riderEmoji = activePlayer === 'pink' ? '🩷👧' : '💛👧';
    if (station === 'slide') {
      return (
        <div className="relative flex items-center justify-center w-full h-full min-h-[150px] portrait:min-h-[240px] rounded-3xl bg-gradient-to-b from-amber-50 to-emerald-100 border-4 border-emerald-200 overflow-hidden px-4">
          <div className="text-7xl portrait:text-8xl sm:text-8xl select-none" aria-hidden="true">
            🛝
          </div>
          <div
            className={`absolute text-5xl portrait:text-6xl sm:text-6xl transition-all duration-700 ${
              step === 0
                ? 'left-6 sm:left-14 bottom-5'
                : step === 1
                  ? 'left-1/2 -translate-x-1/2 top-4 scale-110'
                  : 'right-6 sm:right-14 bottom-5 scale-125 rotate-12'
            }`}
          >
            {riderEmoji}
          </div>
          {step === 2 && (
            <span className="absolute top-4 right-6 text-xl sm:text-3xl font-black text-amber-600 animate-bounce">
              Wheee! ✨
            </span>
          )}
        </div>
      );
    }

    if (station === 'icecream') {
      return (
        <div className="relative flex items-center justify-center gap-6 w-full h-full min-h-[150px] portrait:min-h-[240px] rounded-3xl bg-gradient-to-b from-amber-100 to-pink-100 border-4 border-pink-200 overflow-hidden px-4">
          <span className="text-7xl portrait:text-8xl sm:text-8xl">🚚🍦</span>
          <div
            className={`flex items-center gap-2 text-5xl portrait:text-6xl sm:text-6xl transition-transform duration-500 ${
              step === 2 ? 'scale-125 -translate-y-2' : step === 1 ? 'scale-110' : ''
            }`}
          >
            <span>{riderEmoji}</span>
            {step >= 1 && <span className="animate-pop-in">{pickedFlavor}🍦</span>}
          </div>
          {step === 2 && (
            <span className="absolute top-4 right-6 text-xl sm:text-3xl font-black text-pink-600 animate-bounce">
              Yum! ✨
            </span>
          )}
        </div>
      );
    }

    return (
      <div className="relative flex items-center justify-center gap-5 w-full h-full min-h-[150px] portrait:min-h-[240px] rounded-3xl bg-gradient-to-b from-yellow-100 to-pink-100 border-4 border-amber-200 overflow-hidden px-4">
        <span
          className={`text-7xl portrait:text-8xl sm:text-8xl transition-transform duration-700 ${
            step === 2 ? 'animate-spin' : ''
          }`}
        >
          🎠
        </span>
        <div
          className={`text-5xl portrait:text-6xl sm:text-6xl transition-all duration-500 ${
            step === 0 ? 'translate-x-4' : step === 1 ? 'scale-110 -translate-y-2' : 'scale-125 animate-bounce'
          }`}
        >
          {riderEmoji}🦄
        </div>
        {step === 2 && (
          <span className="absolute top-4 right-6 text-xl sm:text-3xl font-black text-amber-700 animate-bounce">
            Wheee! ✨
          </span>
        )}
      </div>
    );
  };

  const renderSeatPanel = (side: TwinPlayer) => {
    const isPink = side === 'pink';
    const isActive = activePlayer === side;
    const turns = isPink ? pinkTurns : yellowTurns;
    const patience = isPink ? pinkPatience : yellowPatience;

    return (
      <div
        className={`flex flex-col justify-between gap-2 rounded-[2rem] border-4 p-3 portrait:py-4 sm:p-4 transition-all ${
          isActive
            ? isPink
              ? 'bg-pink-50 border-pink-400 shadow-lg ring-4 ring-pink-300/60'
              : 'bg-yellow-50 border-amber-400 shadow-lg ring-4 ring-yellow-300/70'
            : 'bg-white/85 border-slate-200 opacity-95'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-2xl shrink-0">{isPink ? '🩷' : '💛'}</span>
            <span
              className={`font-black text-sm sm:text-lg whitespace-nowrap ${
                isPink ? 'text-pink-900' : 'text-amber-950'
              }`}
            >
              {isPink ? tUi('pinkSister', lang) : tUi('yellowSister', lang)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black shrink-0">
            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-amber-800">
              <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
              {turns}
            </span>
            {patience > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-rose-700">
                <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                {patience}
              </span>
            )}
          </div>
        </div>

        {isActive ? (
          station === 'icecream' && step === 0 ? (
            <div className="flex flex-col gap-1.5">
              <div
                className={`text-center text-xs sm:text-sm font-black ${
                  isPink ? 'text-pink-700' : 'text-amber-900'
                }`}
              >
                {tUi('queuePickFlavorBtn', lang)}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {FLAVORS.map((flav) => (
                  <button
                    key={flav}
                    type="button"
                    data-testid={`queue-action-${side}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      handleStepAction(flav);
                    }}
                    className={`kid-btn rounded-2xl bg-white hover:bg-amber-50 border-3 py-3 portrait:py-5 sm:py-4 text-3xl sm:text-4xl cursor-pointer ${
                      isPink ? 'border-pink-300' : 'border-amber-400'
                    }`}
                  >
                    {flav}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={step === 2}
              data-testid={`queue-action-${side}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleStepAction();
              }}
              className={`kid-btn w-full rounded-3xl py-5 portrait:py-7 sm:py-5 px-3 font-black text-lg sm:text-2xl border-4 cursor-pointer disabled:opacity-75 ${
                isPink
                  ? 'bg-gradient-to-b from-pink-400 to-pink-500 border-pink-600 text-white'
                  : 'bg-gradient-to-b from-yellow-300 to-amber-400 border-amber-500 text-amber-950'
              }`}
            >
              {station === 'slide' &&
                (step === 0 ? `🪜 ${tUi('queueClimbBtn', lang)}` : `🛝 ${tUi('queueSlideBtn', lang)}`)}
              {station === 'icecream' && `🍦 ${tUi('queueGetConeBtn', lang)}`}
              {station === 'carousel' &&
                (step === 0 ? `🦄 ${tUi('queueHopOnBtn', lang)}` : `🎠 ${tUi('queueSpinBtn', lang)}`)}
            </button>
          )
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <div className="flex items-center gap-2">
              <MascotSvg id={mascot} mood="happy" size={44} />
              <span className="text-xs sm:text-sm font-black text-slate-600 whitespace-nowrap">
                2️⃣ {tUi('waitingInLine', lang)}
              </span>
            </div>
            <button
              type="button"
              data-testid={`queue-cheer-${side}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                handleCheerWaiting();
              }}
              className="kid-btn relative w-full rounded-2xl bg-amber-300 hover:bg-amber-200 text-amber-950 font-black text-sm sm:text-base py-2.5 portrait:py-3.5 px-3 border-3 border-amber-500 cursor-pointer"
            >
              👏 {tUi('cheerSisterBtn', lang)}
              {cheerBurst === side && (
                <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 text-2xl animate-bounce">
                  🌟✨
                </span>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full px-3 sm:px-5 py-2 sm:py-3.5 transition-colors ${getTurnBgClass(
        activePlayer,
      )}`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto gap-2 portrait:gap-3">
        {/* Top Row: Progress + Station Picker */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: TOTAL_TURNS }).map((_, i) => (
              <div
                key={i}
                className={`h-3 rounded-full transition-all ${
                  i < turnIdx
                    ? 'w-6 sm:w-7 bg-amber-400'
                    : i === turnIdx
                      ? 'w-8 sm:w-9 bg-pink-500'
                      : 'w-3 bg-white/80 border border-pink-200'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {STATIONS.map((st) => (
              <button
                key={st.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleStationSelect(st.id);
                }}
                className={`kid-btn inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer ${
                  station === st.id
                    ? 'bg-emerald-500 text-white border-emerald-600 shadow'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <span>{st.emoji}</span>
                <span className="hidden sm:inline">{tUi(st.labelKey, lang)}</span>
              </button>
            ))}

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                speak('queueslide_intro', true);
              }}
              className="kid-btn rounded-xl bg-white border-2 border-amber-300 p-1.5 text-amber-700 cursor-pointer"
              aria-label="Replay voice"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Visual Queue Line: Spot 1 -> Spot 2 */}
        <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white/85 rounded-3xl border-3 border-amber-200 px-3 py-2 shrink-0">
          {renderQueueBadge(1, activePlayer)}
          <span className="text-lg sm:text-2xl font-black text-amber-500" aria-hidden="true">
            ⬅️
          </span>
          {renderQueueBadge(2, waitingPlayer)}
          {turnIdx === 0 && step === 0 && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleSwapStarter();
              }}
              className="kid-btn inline-flex items-center gap-1 rounded-xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-300 px-2.5 py-1 text-xs font-black text-amber-900 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{tUi('swapFirstBtn', lang)}</span>
            </button>
          )}
        </div>

        {/* Station Stage */}
        <div className="w-full flex-1 min-h-0 flex items-stretch justify-center">
          {renderStationScene()}
        </div>

        {/* Split Left (Pink) & Right (Yellow) Controls */}
        <div className="grid grid-cols-2 gap-3 sm:gap-5 w-full shrink-0 pb-1">
          {renderSeatPanel('pink')}
          {renderSeatPanel('yellow')}
        </div>

        {completed && (
          <RoundCompleteOverlay
            mascot={mascot}
            starsEarned={TOTAL_TURNS}
            title={tUi('queueDoneTitle', lang)}
            subtitle={`🩷 ${pinkTurns} ⭐ · 💛 ${yellowTurns} ⭐`}
            onPlayAgain={handlePlayAgain}
            onOpenPhotoBooth={onOpenPhotoBooth}
            onGoHome={onGoHome}
          />
        )}
      </div>
    </div>
  );
};
