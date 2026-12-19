import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Eye, Home, RotateCw, Sparkles, Star, Volume2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import {
  DEFAULT_DECORATE_ORNAMENT_COUNT,
  MascotId,
  clampDecorateOrnamentCount,
} from '../../storage/progressStore';
import {
  DECORATE_THEME_BY_ID,
  DecorateItemOption,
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
  ornamentCount?: number;
  onEarnStar: () => void;
  onOpenPhotoBooth: (overlay: PhotoBoothDecorationOverlay) => void;
  onGoHome: () => void;
}

interface DragState {
  item: DecorateItemOption;
  x: number;
  y: number;
  isTouch: boolean;
}

function getPaletteGridClass(count: number): string {
  if (count <= 2) return 'grid-cols-2';
  if (count === 3 || count === 5 || count === 6) return 'grid-cols-3';
  return 'grid-cols-4';
}

export const DecorateTurnGame: React.FC<DecorateTurnGameProps> = ({
  themeId,
  ornamentCount = DEFAULT_DECORATE_ORNAMENT_COUNT,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const theme = DECORATE_THEME_BY_ID[themeId];
  const regularSpots = useMemo(() => theme.spots.filter((s) => !s.isTopper), [theme]);
  const totalSpots = theme.spots.length;
  const clampedCount = clampDecorateOrnamentCount(ornamentCount);

  const visibleOrnaments = useMemo(
    () => theme.ornaments.slice(0, clampedCount),
    [theme.ornaments, clampedCount],
  );
  const visibleToppers = useMemo(
    () => theme.toppers.slice(0, Math.min(theme.toppers.length, Math.max(2, clampedCount))),
    [theme.toppers, clampedCount],
  );

  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkTurns, setPinkTurns] = useState(0);
  const [yellowTurns, setYellowTurns] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [placements, setPlacements] = useState<DecoratePlacement[]>([]);
  const [completed, setCompleted] = useState(false);
  const [showCompleteCard, setShowCompleteCard] = useState(false);
  const [jingleSpotId, setJingleSpotId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoveredSpotId, setHoveredSpotId] = useState<string | null>(null);
  const [paletteHintPulse, setPaletteHintPulse] = useState(false);

  const mountedRef = useRef(true);
  const completeTimerRef = useRef<number | null>(null);
  const jingleTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const spotRefs = useRef<Record<string, SVGGElement | null>>({});
  const activeDragCleanupRef = useRef<(() => void) | null>(null);

  const langRef = useRef(lang);
  const placementsRef = useRef<DecoratePlacement[]>(placements);
  const activePlayerRef = useRef<TwinPlayer>(activePlayer);
  const completedRef = useRef(completed);
  const isTopperTurnRef = useRef(false);

  const placedCount = placements.length;
  const isTopperTurn = placedCount === regularSpots.length && !completed;
  const activePalette = isTopperTurn ? visibleToppers : visibleOrnaments;

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    placementsRef.current = placements;
  }, [placements]);

  useEffect(() => {
    activePlayerRef.current = activePlayer;
  }, [activePlayer]);

  useEffect(() => {
    completedRef.current = completed;
  }, [completed]);

  useEffect(() => {
    isTopperTurnRef.current = isTopperTurn;
  }, [isTopperTurn]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeDragCleanupRef.current?.();
      activeDragCleanupRef.current = null;
      if (completeTimerRef.current !== null) window.clearTimeout(completeTimerRef.current);
      if (jingleTimerRef.current !== null) window.clearTimeout(jingleTimerRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  // Reset state whenever theme changes
  useEffect(() => {
    activeDragCleanupRef.current?.();
    activeDragCleanupRef.current = null;
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setActivePlayer('pink');
    activePlayerRef.current = 'pink';
    setPinkTurns(0);
    setYellowTurns(0);
    setCheerCount(0);
    setPlacements([]);
    placementsRef.current = [];
    setCompleted(false);
    completedRef.current = false;
    setShowCompleteCard(false);
    setJingleSpotId(null);
    setDragState(null);
    setHoveredSpotId(null);
    setPaletteHintPulse(false);
    setCurrentPrompt(theme.introClip);
    speak(theme.introClip, true);
  }, [themeId, theme, setCurrentPrompt, speak]);

  const registerSpotRef = (spotId: string, el: SVGGElement | null) => {
    if (el) {
      spotRefs.current[spotId] = el;
    } else {
      delete spotRefs.current[spotId];
    }
  };

  const findSpotUnderPoint = (x: number, y: number): string | null => {
    const pad = 28;
    const currentPlacements = placementsRef.current;
    const topperUnlocked = currentPlacements.length === regularSpots.length;
    let bestId: string | null = null;
    let bestDistSq = Infinity;

    for (const spot of theme.spots) {
      if (currentPlacements.some((p) => p.spotId === spot.id)) continue;
      if (spot.isTopper && !topperUnlocked) continue;
      if (!spot.isTopper && topperUnlocked) continue;

      const el = spotRefs.current[spot.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

      if (
        x >= rect.left - pad &&
        x <= rect.right + pad &&
        y >= rect.top - pad &&
        y <= rect.bottom + pad
      ) {
        const cx = (rect.left + rect.right) / 2;
        const cy = (rect.top + rect.bottom) / 2;
        const distSq = (x - cx) ** 2 + (y - cy) ** 2;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestId = spot.id;
        }
      }
    }
    return bestId;
  };

  const placeItemOnSpot = (item: DecorateItemOption, spotId: string) => {
    if (completedRef.current) return;
    const currentPlacements = placementsRef.current;
    if (currentPlacements.some((p) => p.spotId === spotId)) return;

    const spot = theme.spots.find((s) => s.id === spotId);
    if (!spot) return;
    const topperTurnNow = currentPlacements.length === regularSpots.length;
    if (spot.isTopper && !topperTurnNow) return;

    const currentPlayer = activePlayerRef.current;
    const nextPlacement: DecoratePlacement = {
      spotId,
      itemId: item.id,
      emoji: item.emoji,
      placedBy: currentPlayer,
      badgeBg: item.badgeBg,
      badgeBorder: item.badgeBorder,
    };

    const nextPlacements = [...currentPlacements, nextPlacement];
    placementsRef.current = nextPlacements;
    setPlacements(nextPlacements);

    if (currentPlayer === 'pink') setPinkTurns((c) => c + 1);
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
      completedRef.current = true;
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

    const nextPlayer: TwinPlayer = currentPlayer === 'pink' ? 'yellow' : 'pink';
    const enteringTopper = nextPlacements.length === regularSpots.length;
    activePlayerRef.current = nextPlayer;
    setActivePlayer(nextPlayer);

    if (enteringTopper) {
      setCurrentPrompt('decorate_topper_prompt');
      playVoiceSequence(
        [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow', 'decorate_topper_prompt'],
        langRef.current,
      );
    } else {
      playVoiceSequence(
        [nextPlayer === 'pink' ? 'turn_pink' : 'turn_yellow'],
        langRef.current,
      );
    }
  };

  const handleItemPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    item: DecorateItemOption,
  ) => {
    if (completedRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    activeDragCleanupRef.current?.();
    activeDragCleanupRef.current = null;

    const pointerId = e.pointerId;
    const isTouch = e.pointerType === 'touch';
    const captureTarget = e.currentTarget;
    try {
      captureTarget.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture support
    }

    playPop(isTopperTurnRef.current ? 4 : 2);
    setPaletteHintPulse(false);

    const findHit = (x: number, y: number) =>
      findSpotUnderPoint(x, y) ?? (isTouch ? findSpotUnderPoint(x, y - 28) : null);

    setDragState({ item, x: e.clientX, y: e.clientY, isTouch });
    setHoveredSpotId(findHit(e.clientX, e.clientY));

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      setDragState({ item, x: ev.clientX, y: ev.clientY, isTouch });
      setHoveredSpotId(findHit(ev.clientX, ev.clientY));
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      if (activeDragCleanupRef.current === cleanupListeners) {
        activeDragCleanupRef.current = null;
      }
      try {
        if (captureTarget.hasPointerCapture?.(pointerId)) {
          captureTarget.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture already released
      }
    };

    const handleUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanupListeners();
      const hitSpotId = findHit(ev.clientX, ev.clientY);
      setDragState(null);
      setHoveredSpotId(null);
      if (hitSpotId) {
        placeItemOnSpot(item, hitSpotId);
      }
    };

    const handleCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanupListeners();
      setDragState(null);
      setHoveredSpotId(null);
    };

    activeDragCleanupRef.current = cleanupListeners;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
  };

  // Gently pulse the ornament tray when a child taps an empty spot directly (reminding them to drag!)
  const handleTapEmptySpot = () => {
    playPop(1);
    setPaletteHintPulse(true);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      if (mountedRef.current) setPaletteHintPulse(false);
    }, 650);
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
    activeDragCleanupRef.current?.();
    activeDragCleanupRef.current = null;
    if (completeTimerRef.current !== null) {
      window.clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    setActivePlayer('pink');
    activePlayerRef.current = 'pink';
    setPinkTurns(0);
    setYellowTurns(0);
    setCheerCount(0);
    setPlacements([]);
    placementsRef.current = [];
    setCompleted(false);
    completedRef.current = false;
    setShowCompleteCard(false);
    setJingleSpotId(null);
    setDragState(null);
    setHoveredSpotId(null);
    setPaletteHintPulse(false);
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

  const paletteGridClass = getPaletteGridClass(activePalette.length);

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full px-2.5 sm:px-5 py-2 sm:py-3 transition-colors select-none ${getTurnBgClass(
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
            activePlayerRef.current = swapped;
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
          className={`flex-1 min-h-0 w-full max-w-2xl rounded-[2rem] bg-gradient-to-b ${theme.stageBg} border-4 ${theme.cardBorder} shadow-xl p-1.5 sm:p-3 flex items-center justify-center overflow-hidden touch-none`}
        >
          <DecoratedSceneSvg
            themeId={themeId}
            placements={placements}
            litUp={completed}
            interactiveSpots={true}
            activePlayer={activePlayer}
            hoveredSpotId={hoveredSpotId}
            jingleSpotId={jingleSpotId}
            onSpotElRef={registerSpotRef}
            onTapEmptySpot={handleTapEmptySpot}
            onTapPlaced={handleTapPlaced}
            className="w-full h-full max-h-full max-w-full"
          />
        </div>

        {/* Bottom Draggable Ornament / Topper Tray (or quick Selfie bar when viewing finished tree) */}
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
            className={`w-full max-w-2xl shrink-0 rounded-2xl bg-white/95 border-3 p-2 shadow-md transition-all touch-none ${
              activePlayer === 'pink' ? 'border-pink-300' : 'border-amber-400'
            } ${paletteHintPulse ? 'ring-4 ring-emerald-400 scale-[1.02]' : ''}`}
          >
            <div className={`grid ${paletteGridClass} gap-1.5 sm:gap-2`}>
              {activePalette.map((item) => {
                const isBeingDragged = dragState?.item.id === item.id;
                const ownerStyle =
                  activePlayer === 'pink'
                    ? 'bg-pink-50 border-pink-300 hover:bg-pink-100'
                    : 'bg-yellow-50 border-amber-300 hover:bg-yellow-100';
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`decorate-item-${item.id}`}
                    onPointerDown={(e) => handleItemPointerDown(e, item)}
                    className={`kid-btn flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1 py-2 min-h-[58px] portrait:min-h-[68px] cursor-grab active:cursor-grabbing touch-none select-none transition-all ${ownerStyle} ${
                      isBeingDragged ? 'opacity-40 scale-95' : ''
                    }`}
                  >
                    <span className="text-2xl sm:text-3xl leading-none pointer-events-none">
                      {item.emoji}
                    </span>
                    <span className="text-[10px] sm:text-xs font-black text-slate-800 leading-tight truncate max-w-full pointer-events-none">
                      {item.label[lang]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Ornament Drag Ghost */}
      {dragState && (
        <div
          data-testid="decorate-drag-ghost"
          aria-hidden="true"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full shadow-2xl border-4"
          style={{
            left: dragState.x,
            top: dragState.isTouch ? dragState.y - 28 : dragState.y,
            width: 72,
            height: 72,
            backgroundColor: dragState.item.badgeBg,
            borderColor: activePlayer === 'pink' ? '#ec4899' : '#eab308',
          }}
        >
          <span className="text-4xl leading-none drop-shadow">{dragState.item.emoji}</span>
        </div>
      )}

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
