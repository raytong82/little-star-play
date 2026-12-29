import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import {
  DEFAULT_PUZZLE_DIFFICULTY,
  MascotId,
  PuzzleDifficulty,
} from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface TwinPuzzleGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  difficulty?: PuzzleDifficulty;
  onChangeDifficulty?: (diff: PuzzleDifficulty) => void;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export interface PuzzleDifficultyCfg {
  cols: number;
  rows: number;
  showGhost: boolean;
  ghostOpacity: number;
  showNumbers: boolean;
  totalPuzzles: number;
  labelKey: UiTextKey;
}

export const PUZZLE_DIFFICULTY_CONFIG: Record<PuzzleDifficulty, PuzzleDifficultyCfg> = {
  easy: {
    cols: 2,
    rows: 2,
    showGhost: true,
    ghostOpacity: 0.24,
    showNumbers: true,
    totalPuzzles: 2,
    labelKey: 'puzzleDiffEasy',
  },
  medium: {
    cols: 3,
    rows: 2,
    showGhost: true,
    ghostOpacity: 0.16,
    showNumbers: false,
    totalPuzzles: 2,
    labelKey: 'puzzleDiffMedium',
  },
  hard: {
    cols: 3,
    rows: 3,
    showGhost: false,
    ghostOpacity: 0,
    showNumbers: false,
    totalPuzzles: 1,
    labelKey: 'puzzleDiffHard',
  },
};

const DIFF_ORDER: PuzzleDifficulty[] = ['easy', 'medium', 'hard'];

interface PuzzleDef {
  id: string;
  bg: string;
  border: string;
  drawArt: () => React.ReactNode;
}

const PUZZLES: PuzzleDef[] = [
  {
    id: 'suncloud',
    bg: '#bae6fd',
    border: '#0284c7',
    drawArt: () => (
      <>
        <rect width="200" height="200" fill="#bae6fd" />
        <rect y="146" width="200" height="54" fill="#4ade80" />
        <circle cx="58" cy="60" r="34" fill="#facc15" stroke="#f59e0b" strokeWidth="6" />
        <circle cx="132" cy="70" r="24" fill="#ffffff" />
        <circle cx="156" cy="76" r="20" fill="#ffffff" />
        <circle cx="114" cy="80" r="18" fill="#ffffff" />
        <path d="M24 146 Q100 72 176 146" stroke="#f43f5e" strokeWidth="10" fill="none" />
        <path d="M36 146 Q100 88 164 146" stroke="#facc15" strokeWidth="10" fill="none" />
        <path d="M48 146 Q100 104 152 146" stroke="#38bdf8" strokeWidth="10" fill="none" />
        <circle cx="54" cy="166" r="12" fill="#f472b6" />
        <circle cx="146" cy="166" r="12" fill="#a855f7" />
      </>
    ),
  },
  {
    id: 'rocket',
    bg: '#1e1b4b',
    border: '#6366f1',
    drawArt: () => (
      <>
        <rect width="200" height="200" fill="#1e1b4b" />
        <circle cx="42" cy="40" r="8" fill="#fde047" />
        <circle cx="160" cy="48" r="18" fill="#fef08a" />
        <circle cx="154" cy="154" r="20" fill="#38bdf8" />
        <circle cx="44" cy="150" r="10" fill="#f472b6" />
        <path d="M100 28 Q134 70 130 132 H70 Q66 70 100 28 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="4" />
        <circle cx="100" cy="82" r="16" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" />
        <polygon points="70,114 48,144 70,136" fill="#ef4444" />
        <polygon points="130,114 152,144 130,136" fill="#ef4444" />
        <polygon points="82,134 100,178 118,134" fill="#fb923c" />
      </>
    ),
  },
  {
    id: 'house',
    bg: '#e0f2fe',
    border: '#0d9488',
    drawArt: () => (
      <>
        <rect width="200" height="200" fill="#e0f2fe" />
        <rect y="148" width="200" height="52" fill="#86efac" />
        <circle cx="162" cy="40" r="22" fill="#facc15" />
        <polygon points="36,96 100,36 164,96" fill="#ef4444" stroke="#b91c1c" strokeWidth="5" />
        <rect x="48" y="96" width="104" height="72" rx="6" fill="#fef3c7" stroke="#d97706" strokeWidth="4" />
        <rect x="86" y="124" width="28" height="44" rx="4" fill="#b45309" />
        <rect x="58" y="110" width="20" height="20" rx="3" fill="#38bdf8" />
        <rect x="122" y="110" width="20" height="20" rx="3" fill="#38bdf8" />
        <circle cx="28" cy="140" r="18" fill="#22c55e" />
      </>
    ),
  },
  {
    id: 'lion',
    bg: '#fef3c7',
    border: '#f59e0b',
    drawArt: () => (
      <>
        <rect width="200" height="200" fill="#fef3c7" />
        <circle cx="100" cy="100" r="68" fill="#d97706" />
        <circle cx="100" cy="100" r="46" fill="#fde047" />
        <circle cx="66" cy="60" r="16" fill="#fde047" stroke="#d97706" strokeWidth="6" />
        <circle cx="134" cy="60" r="16" fill="#fde047" stroke="#d97706" strokeWidth="6" />
        <circle cx="82" cy="92" r="7" fill="#1e293b" />
        <circle cx="118" cy="92" r="7" fill="#1e293b" />
        <polygon points="100,104 90,114 110,114" fill="#b45309" />
        <path d="M84 124 Q100 138 116 124" stroke="#92400e" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'butterfly',
    bg: '#dcfce7',
    border: '#ec4899',
    drawArt: () => (
      <>
        <rect width="200" height="200" fill="#dcfce7" />
        <ellipse cx="64" cy="76" rx="40" ry="32" fill="#f472b6" />
        <ellipse cx="136" cy="76" rx="40" ry="32" fill="#38bdf8" />
        <ellipse cx="68" cy="132" rx="32" ry="26" fill="#facc15" />
        <ellipse cx="132" cy="132" rx="32" ry="26" fill="#a855f7" />
        <rect x="90" y="54" width="20" height="98" rx="10" fill="#4c1d95" />
        <circle cx="62" cy="76" r="12" fill="#fce7f3" />
        <circle cx="138" cy="76" r="12" fill="#e0f2fe" />
      </>
    ),
  },
  {
    id: 'boat',
    bg: '#cffafe',
    border: '#0284c7',
    drawArt: () => (
      <>
        <rect width="200" height="200" fill="#cffafe" />
        <rect y="128" width="200" height="72" fill="#0ea5e9" />
        <circle cx="44" cy="44" r="22" fill="#facc15" />
        <polygon points="100,36 100,118 152,118" fill="#f43f5e" />
        <polygon points="94,48 94,118 52,118" fill="#fbbf24" />
        <path d="M36 122 H164 L144 156 H56 Z" fill="#92400e" />
        <path d="M0 162 Q25 150 50 162 T100 162 T150 162 T200 162" stroke="#e0f2fe" strokeWidth="6" fill="none" />
      </>
    ),
  },
];

interface DragState {
  pieceId: number;
  x: number;
  y: number;
  isTouch: boolean;
}

function makeDeck(count: number): PuzzleDef[] {
  return [...PUZZLES].sort(() => Math.random() - 0.5).slice(0, count);
}

function shuffleOrder(totalPieces: number): number[] {
  return Array.from({ length: totalPieces }, (_, i) => i).sort(() => Math.random() - 0.5);
}

const PieceSvg: React.FC<{
  puzzle: PuzzleDef;
  pieceId: number;
  cols: number;
  rows: number;
  className?: string;
}> = ({ puzzle, pieceId, cols, rows, className }) => {
  const col = pieceId % cols;
  const row = Math.floor(pieceId / cols);
  const tileW = 200 / cols;
  const tileH = 200 / rows;
  return (
    <svg
      viewBox={`${col * tileW} ${row * tileH} ${tileW} ${tileH}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {puzzle.drawArt()}
    </svg>
  );
};

export const TwinPuzzleGame: React.FC<TwinPuzzleGameProps> = ({
  mascot,
  turnMode = false,
  difficulty = DEFAULT_PUZZLE_DIFFICULTY,
  onChangeDifficulty,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [activeDiff, setActiveDiff] = useState<PuzzleDifficulty>(difficulty);
  const cfg = PUZZLE_DIFFICULTY_CONFIG[activeDiff];
  const totalPieces = cfg.cols * cfg.rows;

  const [deck, setDeck] = useState<PuzzleDef[]>(() => makeDeck(cfg.totalPuzzles));
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [placed, setPlaced] = useState<boolean[]>(() => Array(totalPieces).fill(false));
  const [trayOrder, setTrayOrder] = useState<number[]>(() => shuffleOrder(totalPieces));
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<number | null>(null);
  const [paletteHintPulse, setPaletteHintPulse] = useState(false);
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
  const hintTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);
  const slotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const activeDragCleanupRef = useRef<(() => void) | null>(null);

  const placedRef = useRef(placed);
  const completedRef = useRef(completed);
  const totalPiecesRef = useRef(totalPieces);
  const puzzleIdxRef = useRef(puzzleIdx);
  const deckLenRef = useRef(deck.length);
  const activePlayerRef = useRef(activePlayer);
  const turnModeRef = useRef(turnMode);
  const langRef = useRef(lang);

  useEffect(() => {
    placedRef.current = placed;
  }, [placed]);
  useEffect(() => {
    completedRef.current = completed;
  }, [completed]);
  useEffect(() => {
    totalPiecesRef.current = totalPieces;
  }, [totalPieces]);
  useEffect(() => {
    puzzleIdxRef.current = puzzleIdx;
  }, [puzzleIdx]);
  useEffect(() => {
    deckLenRef.current = deck.length;
  }, [deck.length]);
  useEffect(() => {
    activePlayerRef.current = activePlayer;
  }, [activePlayer]);
  useEffect(() => {
    turnModeRef.current = turnMode;
  }, [turnMode]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const puzzle = deck[puzzleIdx] ?? deck[0];

  const clearTimersAndDrag = useCallback(() => {
    activeDragCleanupRef.current?.();
    activeDragCleanupRef.current = null;
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const resetForDifficulty = useCallback(
    (nextDiff: PuzzleDifficulty, speakIntro = false) => {
      clearTimersAndDrag();
      const nextCfg = PUZZLE_DIFFICULTY_CONFIG[nextDiff];
      const nextTotal = nextCfg.cols * nextCfg.rows;
      const nextDeck = makeDeck(nextCfg.totalPuzzles);
      const nextPlaced = Array(nextTotal).fill(false);
      slotRefs.current = {};
      setActiveDiff(nextDiff);
      setDeck(nextDeck);
      deckLenRef.current = nextDeck.length;
      setPuzzleIdx(0);
      puzzleIdxRef.current = 0;
      setPlaced(nextPlaced);
      placedRef.current = nextPlaced;
      totalPiecesRef.current = nextTotal;
      setTrayOrder(shuffleOrder(nextTotal));
      setDragState(null);
      setHoveredSlotId(null);
      setPaletteHintPulse(false);
      setShowTryAgain(false);
      setCompleted(false);
      completedRef.current = false;
      setMood('idle');
      setActivePlayer('pink');
      activePlayerRef.current = 'pink';
      setPinkStars(0);
      setYellowStars(0);
      setCheerCount(0);
      if (speakIntro) {
        speak('twinpuzzle_intro', true);
      }
    },
    [clearTimersAndDrag, speak],
  );

  // Sync if parent updates difficulty prop (e.g., from ParentSettingsModal)
  useEffect(() => {
    if (difficulty !== activeDiff) {
      resetForDifficulty(difficulty, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty]);

  useEffect(() => {
    mountedRef.current = true;
    speak('twinpuzzle_intro', true);
    return () => {
      mountedRef.current = false;
      clearTimersAndDrag();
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

  const registerSlotRef = (slotId: number, el: HTMLDivElement | null) => {
    if (el) {
      slotRefs.current[slotId] = el;
    } else {
      delete slotRefs.current[slotId];
    }
  };

  const findSlotUnderPoint = (x: number, y: number): number | null => {
    const pad = 30;
    const currentPlaced = placedRef.current;
    const count = totalPiecesRef.current;
    let bestId: number | null = null;
    let bestDistSq = Infinity;

    for (let slotId = 0; slotId < count; slotId++) {
      if (currentPlaced[slotId]) continue;
      const el = slotRefs.current[slotId];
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
          bestId = slotId;
        }
      }
    }
    return bestId;
  };

  const triggerGentleMiss = useCallback(() => {
    playGentleTryAgain();
    setShowTryAgain(true);
    setMood('encourage');
    if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    wrongTimerRef.current = window.setTimeout(() => {
      wrongTimerRef.current = null;
      if (!mountedRef.current) return;
      setShowTryAgain(false);
      setMood('idle');
    }, 1100);
  }, []);

  const placePiece = useCallback(
    (pieceId: number) => {
      const currentPlaced = placedRef.current;
      if (currentPlaced[pieceId] || completedRef.current) return;

      const nextPlaced = currentPlaced.map((v, i) => (i === pieceId ? true : v));
      placedRef.current = nextPlaced;
      setPlaced(nextPlaced);
      setShowTryAgain(false);
      playPop(3);

      const currPlayer = activePlayerRef.current;
      if (turnModeRef.current) {
        if (currPlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }

      if (nextPlaced.every(Boolean)) {
        setMood('cheer');
        playSuccessChime();
        playRandomPraise(langRef.current);
        confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
        if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
        nextTimerRef.current = window.setTimeout(() => {
          nextTimerRef.current = null;
          if (!mountedRef.current) return;
          if (puzzleIdxRef.current + 1 >= deckLenRef.current) {
            completedRef.current = true;
            setCompleted(true);
          } else {
            const nextIdx = puzzleIdxRef.current + 1;
            const freshPlaced = Array(totalPiecesRef.current).fill(false);
            puzzleIdxRef.current = nextIdx;
            placedRef.current = freshPlaced;
            setPuzzleIdx(nextIdx);
            setPlaced(freshPlaced);
            setTrayOrder(shuffleOrder(totalPiecesRef.current));
            setMood('idle');
            if (turnModeRef.current) {
              const nextP: TwinPlayer = activePlayerRef.current === 'pink' ? 'yellow' : 'pink';
              activePlayerRef.current = nextP;
              setActivePlayer(nextP);
            }
          }
        }, 1100);
      } else if (turnModeRef.current) {
        const nextP: TwinPlayer = currPlayer === 'pink' ? 'yellow' : 'pink';
        activePlayerRef.current = nextP;
        setActivePlayer(nextP);
      }
    },
    [],
  );

  const handlePiecePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    pieceId: number,
  ) => {
    if (placedRef.current[pieceId] || completedRef.current) return;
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

    playPop(1);
    setPaletteHintPulse(false);
    setShowTryAgain(false);

    const findHit = (x: number, y: number) =>
      findSlotUnderPoint(x, y) ?? (isTouch ? findSlotUnderPoint(x, y - 32) : null);

    setDragState({ pieceId, x: e.clientX, y: e.clientY, isTouch });
    setHoveredSlotId(findHit(e.clientX, e.clientY));

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      setDragState({ pieceId, x: ev.clientX, y: ev.clientY, isTouch });
      setHoveredSlotId(findHit(ev.clientX, ev.clientY));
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
      const hitSlotId = findHit(ev.clientX, ev.clientY);
      setDragState(null);
      setHoveredSlotId(null);
      if (hitSlotId === pieceId) {
        placePiece(pieceId);
      } else if (hitSlotId !== null) {
        triggerGentleMiss();
      }
    };

    const handleCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanupListeners();
      setDragState(null);
      setHoveredSlotId(null);
    };

    activeDragCleanupRef.current = cleanupListeners;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
  };

  // Direct tap on an empty slot reminds toddlers to drag from the tray
  const handleTapEmptySlot = () => {
    playPop(1);
    setPaletteHintPulse(true);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      hintTimerRef.current = null;
      if (mountedRef.current) setPaletteHintPulse(false);
    }, 650);
  };

  const handlePickDifficulty = (nextDiff: PuzzleDifficulty) => {
    playPop(2);
    resetForDifficulty(nextDiff, false);
    onChangeDifficulty?.(nextDiff);
  };

  const handleRestart = () => {
    resetForDifficulty(activeDiff, true);
  };

  const boardClass = useMemo(() => {
    if (activeDiff === 'hard') return 'w-60 h-60 sm:w-72 sm:h-72';
    if (activeDiff === 'medium') return 'w-64 h-44 sm:w-80 sm:h-56';
    return 'w-56 h-56 sm:w-72 sm:h-72';
  }, [activeDiff]);

  const trayGridClass = useMemo(() => {
    if (activeDiff === 'hard') return 'grid-cols-5 sm:grid-cols-3';
    if (activeDiff === 'medium') return 'grid-cols-3 sm:grid-cols-2';
    return 'grid-cols-4 sm:grid-cols-2';
  }, [activeDiff]);

  const pieceSizeClass = useMemo(() => {
    if (activeDiff === 'hard') return 'w-14 h-14 sm:w-[74px] sm:h-[74px]';
    if (activeDiff === 'medium') return 'w-16 h-16 sm:w-20 sm:h-20';
    return 'w-16 h-16 sm:w-24 sm:h-24';
  }, [activeDiff]);

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full p-2 sm:p-4 gap-2 overflow-hidden select-none ${
        turnMode ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-sky-50 via-emerald-50 to-amber-50'
      }`}
    >
      {turnMode && (
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          onCheer={() => setCheerCount((c) => c + 1)}
          canSwap={puzzleIdx === 0 && placed.every((p) => !p)}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      )}

      {/* Header bar: mascot, hint, in-game difficulty switcher, progress */}
      <div className="flex flex-wrap items-center justify-center gap-2 w-full max-w-4xl shrink-0">
        <MascotSvg id={mascot} mood={mood} size={44} className="hidden sm:block" />
        <div className="flex-1 min-w-[160px] rounded-2xl bg-white/90 border-3 border-emerald-200 px-3 py-1 text-center font-black text-xs sm:text-base text-emerald-900 shadow-sm truncate">
          🧩 {tUi('puzzleDragHint', lang)}
        </div>
        <div
          className="flex items-center gap-0.5 rounded-2xl bg-white/90 p-0.5 border-2 border-sky-200 shadow-sm shrink-0"
          role="group"
          aria-label={tUi('puzzleDiffSetting', lang)}
        >
          {DIFF_ORDER.map((diffId) => {
            const active = activeDiff === diffId;
            return (
              <button
                key={diffId}
                type="button"
                data-testid={`puzzle-ingame-diff-${diffId}`}
                aria-pressed={active}
                onClick={() => handlePickDifficulty(diffId)}
                className={`px-2 py-1 rounded-xl text-[11px] sm:text-xs font-black cursor-pointer whitespace-nowrap transition-all ${
                  active
                    ? 'bg-emerald-500 text-white shadow'
                    : 'text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                {tUi(PUZZLE_DIFFICULTY_CONFIG[diffId].labelKey, lang)}
              </button>
            );
          })}
        </div>
        <div
          data-testid="puzzle-progress"
          className="rounded-full bg-emerald-600 text-white font-black text-xs sm:text-sm px-3 py-1 shadow shrink-0"
        >
          {puzzleIdx + 1} / {deck.length}
        </div>
      </div>

      <TryAgainBanner visible={showTryAgain} />

      <div className="flex-1 min-h-0 w-full max-w-4xl flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6">
        {/* Puzzle Board */}
        <div
          className={`grid gap-1.5 p-2 rounded-3xl bg-white/95 border-4 border-emerald-400 shadow-xl shrink-0 ${boardClass}`}
          style={{
            gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${cfg.rows}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: totalPieces }, (_, slotId) => {
            const isPlaced = placed[slotId];
            const isHovered = hoveredSlotId === slotId && !isPlaced;
            return (
              <div
                key={slotId}
                ref={(el) => registerSlotRef(slotId, el)}
                data-testid={`puzzle-slot-${slotId}`}
                data-placed={isPlaced ? 'true' : 'false'}
                data-hovered={isHovered ? 'true' : 'false'}
                onPointerDown={() => {
                  if (!isPlaced) handleTapEmptySlot();
                }}
                className={`relative rounded-xl overflow-hidden border-3 transition-all ${
                  isPlaced
                    ? 'border-emerald-400'
                    : isHovered
                      ? 'border-amber-400 ring-4 ring-amber-300/90 scale-[1.03] bg-amber-50'
                      : 'border-dashed border-slate-300 bg-slate-50'
                }`}
              >
                {isPlaced ? (
                  <PieceSvg
                    puzzle={puzzle}
                    pieceId={slotId}
                    cols={cfg.cols}
                    rows={cfg.rows}
                    className="w-full h-full block"
                  />
                ) : (
                  <div className="relative w-full h-full">
                    {cfg.showGhost && (
                      <div style={{ opacity: cfg.ghostOpacity }} className="w-full h-full">
                        <PieceSvg
                          puzzle={puzzle}
                          pieceId={slotId}
                          cols={cfg.cols}
                          rows={cfg.rows}
                          className="w-full h-full block"
                        />
                      </div>
                    )}
                    {cfg.showNumbers && (
                      <span className="absolute inset-0 flex items-center justify-center font-black text-2xl text-slate-400 pointer-events-none">
                        {slotId + 1}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Draggable Piece Tray */}
        <div
          className={`grid gap-2 sm:gap-2.5 shrink-0 p-2 rounded-3xl bg-white/60 border-2 border-emerald-200 transition-transform ${trayGridClass} ${
            paletteHintPulse ? 'scale-105 ring-4 ring-amber-300' : ''
          }`}
        >
          {trayOrder.map((pieceId) => {
            if (placed[pieceId]) {
              return (
                <div
                  key={pieceId}
                  className={`${pieceSizeClass} rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/50`}
                />
              );
            }
            const isDragging = dragState?.pieceId === pieceId;
            return (
              <button
                key={pieceId}
                type="button"
                data-testid={`puzzle-piece-${pieceId}`}
                onPointerDown={(e) => handlePiecePointerDown(e, pieceId)}
                className={`kid-btn relative ${pieceSizeClass} rounded-2xl overflow-hidden border-4 shadow-md cursor-grab active:cursor-grabbing touch-none transition-all ${
                  isDragging
                    ? 'opacity-35 scale-95 border-amber-400'
                    : 'border-white hover:border-sky-300'
                }`}
              >
                <PieceSvg
                  puzzle={puzzle}
                  pieceId={pieceId}
                  cols={cfg.cols}
                  rows={cfg.rows}
                  className="w-full h-full block pointer-events-none"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating drag preview */}
      {dragState && (
        <div
          data-testid="puzzle-drag-ghost"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-2xl overflow-hidden border-4 border-amber-400 shadow-2xl scale-110"
          style={{
            left: dragState.x,
            top: dragState.isTouch ? dragState.y - 32 : dragState.y,
            width: activeDiff === 'hard' ? 68 : 84,
            height: activeDiff === 'hard' ? 68 : 84,
          }}
        >
          <PieceSvg
            puzzle={puzzle}
            pieceId={dragState.pieceId}
            cols={cfg.cols}
            rows={cfg.rows}
            className="w-full h-full block"
          />
        </div>
      )}

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('puzzleDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
