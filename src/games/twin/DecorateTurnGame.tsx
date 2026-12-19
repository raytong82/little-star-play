import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Eye, Home, RotateCw, Sparkles, Star, Volume2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import {
  DECORATE_THEME_BY_ID,
  DecoratePlacement,
  DecorateThemeId,
} from '../../data/decorateThemes';
import { DecoratedSceneSvg } from '../../components/DecoratedItemArt';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../../components/TurnTakingBar';
import { PhotoBoothDecorationOverlay } from '../../components/PhotoBoothModal';
import { playFanfare, playPop, playSuccessChime } from '../../audio/sfx';
import { playVoiceSequence } from '../../audio/audioManager';

interface DecorateTurnGameProps {
  mascot: MascotId;
  themeId: DecorateThemeId;
  onEarnStar: () => void;
  onOpenPhotoBooth: (overlay: PhotoBoothDecorationOverlay) => void;
  onGoHome: () => void;
}

export const DecorateTurnGame: React.FC<DecorateTurnGameProps> = ({
  themeId,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const theme = DECORATE_THEME_BY_ID[themeId];
  const regularSpots = useMemo(() => theme.spots.filter((s) => !s.isTopper), [theme]);
  const totalSpots = theme.spots.length;

  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkTurns, setPinkTurns] = useState(0);
  const [yellowTurns, setYellowTurns] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [placements, setPlacements] = useState<DecoratePlacement[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>(theme.ornaments[0].id);
  const [completed, setCompleted] = useState(false);
  const [showCompleteCard, setShowCompleteCard] = useState(false);
  const [jingleSpotId, setJingleSpotId] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const completeTimerRef = useRef<number | null>(null);
  const jingleTimerRef = useRef<number | null>(null);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (completeTimerRef.current !== null) window.clearTimeout(completeTimerRef.current);
      if (jingleTimerRef.current !== null) window.clearTimeout(jingleTimerRef.current);
    };
  }, []);

  // Reset state whenever theme changes
  useEffect(() => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    setActivePlayer('pink');
    setPinkTurns(0);
    setYellowTurns(0);
    setCheerCount(0);
    setPlacements([]);
    setSelectedItemId(theme.ornaments[0].id);
    setCompleted(false);
    setShowCompleteCard(false);
    setJingleSpotId(null);
    setCurrentPrompt(theme.introClip);
    speak(theme.introClip, true);
  }, [themeId, theme, setCurrentPrompt, speak]);

  const placedCount = placements.length;
  const isTopperTurn = placedCount === regularSpots.length && !completed;
  const activePalette = isTopperTurn ? theme.toppers : theme.ornaments;

  // Ensure selectedItemId always belongs to the active palette
  const selectedItem =
    activePalette.find((item) => item.id === selectedItemId) ?? activePalette[0];

  const handleTapSpot = (spotId: string) => {
    if (completed) return;
    if (placements.some((p) => p.spotId === spotId)) return;

    const spot = theme.spots.find((s) => s.id === spotId);
    if (!spot) return;
    if (spot.isTopper && !isTopperTurn) return;

    const nextPlacement: DecoratePlacement = {
      spotId,
      itemId: selectedItem.id,
      emoji: selectedItem.emoji,
      placedBy: activePlayer,
      badgeBg: selectedItem.badgeBg,
      badgeBorder: selectedItem.badgeBorder,
    };

    const nextPlacements = [...placements, nextPlacement];
    setPlacements(nextPlacements);

    if (activePlayer === 'pink') setPinkTurns((c) => c + 1);
    else setYellowTurns((c) => c + 1);

    playPop(4);
    playSuccessChime();
    onEarnStar();
    confetti({
      particleCount: 36,
      spread: 58,
      origin: { x: spot.xPct / 100, y: Math.max(0.25, Math.min(0.75, spot.yPct / 100)) },
    });

    if (nextPlacements.length >= totalSpots) {
      setCompleted(true);
      playFanfare();
      speak(theme.doneClip, false);
      confetti({ particleCount: 110, spread: 90, origin: { y: 0.55 } });
      completeTimerRef.current = window.setTimeout(() => {
        completeTimerRef.current = null;
        if (mountedRef.current) setShowCompleteCard(true);
      }, 950);
      return;
    }

    const nextPlayer: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
    const enteringTopper = nextPlacements.length === regularSpots.length;

    setActivePlayer(nextPlayer);
    if (enteringTopper) {
      setSelectedItemId(theme.toppers[0].id);
      setCurrentPrompt('decorate_topper_prompt');
      playVoiceSequence(
        [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow', 'decorate_topper_prompt'],
        langRef.current,
      );
    } else {
      // Pre-select a fresh ornament for the next sister
      const usedIds = new Set(nextPlacements.map((p) => p.itemId));
      const nextUnused = theme.ornaments.find((item) => !usedIds.has(item.id));
      setSelectedItemId(nextUnused?.id ?? theme.ornaments[nextPlacements.length % theme.ornaments.length].id);
      playVoiceSequence(
        [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow'],
        langRef.current,
      );
    }
  };

  const handleTapPlaced = (spotId: string) => {
    playPop(5);
    setJingleSpotId(spotId);
    if (jingleTimerRef.current !== null) window.clearTimeout(jingleTimerRef.current);
    jingleTimerRef.current = window.setTimeout(() => {
      jingleTimerRef.current = null;
      if (mountedRef.current) setJingleSpotId(null);
    }, 350);
  };

  const handlePlayAgain = () => {
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    setActivePlayer('pink');
    setPinkTurns(0);
    setYellowTurns(0);
    setCheerCount(0);
    setPlacements([]);
    setSelectedItemId(theme.ornaments[0].id);
    setCompleted(false);
    setShowCompleteCard(false);
    setJingleSpotId(null);
    setCurrentPrompt(theme.introClip);
    speak(theme.introClip, true);
  };

  const buildSelfieOverlay = (): PhotoBoothDecorationOverlay => ({
    themeId,
    placements,
    label: theme.selfieRibbon,
    frameBorderColor: theme.selfieFrameBorder,
    badge: theme.emoji,
    pinkCount: pinkTurns,
    yellowCount: yellowTurns,
  });

  const handleOpenSelfie = () => {
    playPop(3);
    onOpenPhotoBooth(buildSelfieOverlay());
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full px-2.5 sm:px-5 py-2 sm:py-3 transition-colors ${getTurnBgClass(
        activePlayer,
      )}`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-3xl mx-auto gap-1.5 sm:gap-2.5">
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkTurns}
          yellowStars={yellowTurns}
          cheerCount={cheerCount}
          canSwap={placements.length === 0}
          onCheer={() => setCheerCount((c) => c + 1)}
          onSwapStarter={() => {
            const swapped: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
            setActivePlayer(swapped);
            playVoiceSequence([swapped === 'pink' ? 'turn_pink' : 'turn_yellow'], lang);
          }}
        />

        {/* Progress & Prompt Pill */}
        <div
          data-testid="decorate-progress-pill"
          className="w-full max-w-2xl flex items-center justify-between gap-2 rounded-2xl bg-white/95 border-3 border-emerald-300 px-3 py-1.5 shadow-sm shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-xs sm:text-sm font-black text-emerald-900 shrink-0">
              <span>{theme.emoji}</span>
              <span>
                {placedCount} / {totalSpots}
              </span>
            </span>
            <span className="text-xs sm:text-sm font-black text-slate-800 truncate">
              {completed
                ? tUi(theme.doneTitleKey, lang)
                : isTopperTurn
                  ? tUi('decorateTopperHint', lang)
                  : tUi('decoratePickHint', lang)}
            </span>
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              speak(
                completed ? theme.doneClip : isTopperTurn ? 'decorate_topper_prompt' : theme.introClip,
                true,
              );
            }}
            className="text-emerald-600 hover:text-emerald-500 cursor-pointer shrink-0 p-1"
            aria-label="Replay voice"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        {/* Expanded Center Decorating Stage */}
        <div
          data-testid="decorate-stage"
          className={`flex-1 min-h-0 w-full max-w-2xl rounded-[2rem] bg-gradient-to-b ${theme.stageBg} border-4 ${theme.cardBorder} shadow-xl p-1.5 sm:p-3 flex items-center justify-center overflow-hidden`}
        >
          <DecoratedSceneSvg
            themeId={themeId}
            placements={placements}
            litUp={completed}
            interactiveSpots={true}
            activePlayer={activePlayer}
            jingleSpotId={jingleSpotId}
            onTapSpot={handleTapSpot}
            onTapPlaced={handleTapPlaced}
            className="w-full h-full max-h-full max-w-full"
          />
        </div>

        {/* Bottom Ornament / Topper Picker Tray (or quick Selfie bar when viewing finished tree) */}
        {completed ? (
          <div className="w-full max-w-2xl shrink-0 flex items-center gap-2.5 pb-1">
            <button
              type="button"
              data-testid="decorate-selfie-bar-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleOpenSelfie();
              }}
              className="kid-btn flex-1 flex items-center justify-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-base sm:text-lg py-3.5 border-4 border-pink-600 cursor-pointer"
            >
              <Camera className="w-6 h-6" />
              <span>{tUi(theme.selfieBtnKey, lang)}</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                handlePlayAgain();
              }}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-sm sm:text-base px-4 py-3.5 border-4 border-amber-500 cursor-pointer"
            >
              <RotateCw className="w-5 h-5" />
              <span>{tUi('playAgain', lang)}</span>
            </button>
          </div>
        ) : (
          <div
            data-testid="decorate-palette"
            className={`w-full max-w-2xl shrink-0 rounded-2xl bg-white/95 border-3 p-2 shadow-md ${
              activePlayer === 'pink' ? 'border-pink-300' : 'border-amber-400'
            }`}
          >
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {activePalette.map((item) => {
                const isSelected = selectedItem.id === item.id;
                const activeRing =
                  activePlayer === 'pink'
                    ? 'bg-pink-100 border-pink-500 ring-2 ring-pink-300 scale-[1.03]'
                    : 'bg-yellow-100 border-amber-500 ring-2 ring-yellow-300 scale-[1.03]';
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`decorate-item-${item.id}`}
                    aria-pressed={isSelected}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      playPop(isTopperTurn ? 4 : 2);
                      setSelectedItemId(item.id);
                    }}
                    className={`kid-btn flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 py-1.5 min-h-[54px] portrait:min-h-[64px] cursor-pointer transition-all ${
                      isSelected ? activeRing : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-2xl sm:text-3xl leading-none">{item.emoji}</span>
                    <span className="text-[10px] sm:text-xs font-black text-slate-800 leading-tight truncate max-w-full">
                      {item.label[lang]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Custom Celebration Card Showing Their Exact Decorated Creation + Selfie Button */}
      {completed && showCompleteCard && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 sm:p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            data-testid="decorate-complete-card"
            className="animate-pop-in relative w-full max-w-md max-h-[94dvh] overflow-y-auto rounded-[2.2rem] bg-gradient-to-b from-amber-50 to-white border-4 border-amber-400 shadow-2xl p-4 sm:p-5 text-center"
          >
            <div className="flex items-center justify-center gap-1.5 mb-1">
              <Sparkles className="w-6 h-6 text-amber-500" />
              <h2 className="text-2xl sm:text-3xl font-black text-emerald-700">
                {tUi(theme.doneTitleKey, lang)}
              </h2>
              <Sparkles className="w-6 h-6 text-amber-500" />
            </div>

            <div className="flex items-center justify-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 border-2 border-pink-300 px-3 py-0.5 text-sm font-black text-pink-800">
                🩷 {pinkTurns}
                <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 border-2 border-amber-300 px-3 py-0.5 text-sm font-black text-amber-950">
                💛 {yellowTurns}
                <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
              </span>
            </div>

            {/* Live mini preview of their exact decorated item */}
            <div className="mx-auto w-52 h-64 sm:w-56 sm:h-72 rounded-3xl overflow-hidden border-4 border-amber-300 shadow-lg mb-3.5 bg-slate-900">
              <DecoratedSceneSvg
                themeId={themeId}
                placements={placements}
                litUp={true}
                className="w-full h-full"
              />
            </div>

            <button
              type="button"
              data-testid="decorate-selfie-btn"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleOpenSelfie();
              }}
              className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-lg sm:text-xl py-3.5 border-4 border-pink-600 cursor-pointer mb-2.5"
            >
              <Camera className="w-6 h-6" />
              <span>{tUi(theme.selfieBtnKey, lang)}</span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  playPop(1);
                  setShowCompleteCard(false);
                }}
                className="kid-btn flex items-center justify-center gap-1 rounded-2xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-black text-xs sm:text-sm py-3 border-2 border-emerald-300 cursor-pointer"
              >
                <Eye className="w-4 h-4 shrink-0" />
                <span>{lang === 'yue' ? '睇下成品' : 'View'}</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handlePlayAgain();
                }}
                className="kid-btn flex items-center justify-center gap-1 rounded-2xl bg-amber-300 hover:bg-amber-200 text-amber-950 font-black text-xs sm:text-sm py-3 border-2 border-amber-400 cursor-pointer"
              >
                <RotateCw className="w-4 h-4 shrink-0" />
                <span>{tUi('playAgain', lang)}</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  playPop(0);
                  onGoHome();
                }}
                className="kid-btn flex items-center justify-center gap-1 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-black text-xs sm:text-sm py-3 border-2 border-sky-300 cursor-pointer"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>{tUi('leaveBtn', lang)}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
