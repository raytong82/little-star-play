import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface TwinPuzzleGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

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

const QUADRANTS = [
  { id: 0, x: 0, y: 0, label: '1' },
  { id: 1, x: 100, y: 0, label: '2' },
  { id: 2, x: 0, y: 100, label: '3' },
  { id: 3, x: 100, y: 100, label: '4' },
];

const PUZZLES_PER_GAME = 2;

function shufflePieces(): number[] {
  return [0, 1, 2, 3].sort(() => Math.random() - 0.5);
}

const PieceSvg: React.FC<{ puzzle: PuzzleDef; quadId: number; className?: string }> = ({
  puzzle,
  quadId,
  className,
}) => {
  const q = QUADRANTS[quadId];
  return (
    <svg viewBox={`${q.x} ${q.y} 100 100`} className={className} aria-hidden="true">
      {puzzle.drawArt()}
    </svg>
  );
};

export const TwinPuzzleGame: React.FC<TwinPuzzleGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [deck, setDeck] = useState<PuzzleDef[]>(() =>
    [...PUZZLES].sort(() => Math.random() - 0.5).slice(0, PUZZLES_PER_GAME),
  );
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [placed, setPlaced] = useState<boolean[]>([false, false, false, false]);
  const [trayOrder, setTrayOrder] = useState<number[]>(() => shufflePieces());
  const [selectedPiece, setSelectedPiece] = useState<number | null>(null);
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

  const puzzle = deck[puzzleIdx];

  useEffect(() => {
    mountedRef.current = true;
    speak('twinpuzzle_intro', true);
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

  const placePiece = useCallback(
    (quadId: number) => {
      const nextPlaced = placed.map((v, i) => (i === quadId ? true : v));
      setPlaced(nextPlaced);
      setSelectedPiece(null);
      setShowTryAgain(false);
      playPop(3);

      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }

      if (nextPlaced.every(Boolean)) {
        setMood('cheer');
        playSuccessChime();
        playRandomPraise(lang);
        confetti({ particleCount: 55, spread: 70, origin: { y: 0.55 } });
        if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
        nextTimerRef.current = window.setTimeout(() => {
          if (!mountedRef.current) return;
          if (puzzleIdx + 1 >= deck.length) {
            setCompleted(true);
          } else {
            setPuzzleIdx((i) => i + 1);
            setPlaced([false, false, false, false]);
            setTrayOrder(shufflePieces());
            setMood('idle');
            if (turnMode) setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
          }
        }, 1100);
      } else if (turnMode) {
        setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
      }
    },
    [activePlayer, deck.length, lang, placed, puzzleIdx, turnMode],
  );

  const handleTrayTap = (quadId: number) => {
    if (placed[quadId] || completed) return;
    if (selectedPiece === quadId) {
      // Friendly 2nd tap auto-snaps for toddlers
      placePiece(quadId);
      return;
    }
    playPop(1);
    setSelectedPiece(quadId);
    setShowTryAgain(false);
  };

  const handleSlotTap = (slotId: number) => {
    if (placed[slotId] || completed) return;
    if (selectedPiece === null) {
      // Gentle helper: tapping an empty slot selects or places if matching piece is the only one left
      const remaining = trayOrder.filter((id) => !placed[id]);
      if (remaining.length === 1 && remaining[0] === slotId) {
        placePiece(slotId);
      } else {
        setSelectedPiece(slotId);
        playPop(1);
      }
      return;
    }
    if (selectedPiece === slotId) {
      placePiece(slotId);
    } else {
      playGentleTryAgain();
      setShowTryAgain(true);
      setMood('encourage');
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setShowTryAgain(false);
        setMood('idle');
      }, 1200);
    }
  };

  const handleRestart = () => {
    if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
    if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    setDeck([...PUZZLES].sort(() => Math.random() - 0.5).slice(0, PUZZLES_PER_GAME));
    setPuzzleIdx(0);
    setPlaced([false, false, false, false]);
    setTrayOrder(shufflePieces());
    setSelectedPiece(null);
    setShowTryAgain(false);
    setCompleted(false);
    setMood('idle');
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    speak('twinpuzzle_intro', true);
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full p-2 sm:p-4 gap-2 overflow-hidden ${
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

      <div className="flex items-center justify-center gap-3 w-full max-w-3xl shrink-0">
        <MascotSvg id={mascot} mood={mood} size={52} className="hidden sm:block" />
        <div className="flex-1 min-w-0 rounded-2xl bg-white/90 border-3 border-emerald-200 px-3 py-1.5 text-center font-black text-sm sm:text-lg text-emerald-900 shadow-sm truncate">
          🧩 {tUi('puzzleTapHint', lang)}
        </div>
        <div
          data-testid="puzzle-progress"
          className="rounded-full bg-emerald-600 text-white font-black text-xs sm:text-sm px-3 py-1.5 shadow shrink-0"
        >
          {puzzleIdx + 1} / {deck.length}
        </div>
      </div>

      <TryAgainBanner visible={showTryAgain} />

      <div className="flex-1 min-h-0 w-full max-w-3xl flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6">
        {/* 2x2 Board */}
        <div className="grid grid-cols-2 gap-1.5 p-2 rounded-3xl bg-white/95 border-4 border-emerald-400 shadow-xl w-56 h-56 sm:w-72 sm:h-72 shrink-0">
          {QUADRANTS.map((q) => {
            const isPlaced = placed[q.id];
            const isTargetHint = selectedPiece === q.id && !isPlaced;
            return (
              <button
                key={q.id}
                type="button"
                data-testid={`puzzle-slot-${q.id}`}
                data-placed={isPlaced ? 'true' : 'false'}
                onClick={() => handleSlotTap(q.id)}
                className={`relative rounded-xl overflow-hidden border-3 transition-all cursor-pointer ${
                  isPlaced
                    ? 'border-emerald-400'
                    : isTargetHint
                      ? 'border-amber-400 ring-4 ring-amber-300/80 animate-pulse'
                      : 'border-dashed border-slate-300 bg-slate-50 hover:bg-emerald-50/60'
                }`}
              >
                {isPlaced ? (
                  <PieceSvg puzzle={puzzle} quadId={q.id} className="w-full h-full block" />
                ) : (
                  <div className="relative w-full h-full">
                    <PieceSvg puzzle={puzzle} quadId={q.id} className="w-full h-full block opacity-20" />
                    <span className="absolute inset-0 flex items-center justify-center font-black text-2xl text-slate-400">
                      {q.label}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Piece Tray */}
        <div className="grid grid-cols-4 sm:grid-cols-2 gap-2 sm:gap-3 shrink-0">
          {trayOrder.map((quadId) => {
            if (placed[quadId]) {
              return (
                <div
                  key={quadId}
                  className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/50"
                />
              );
            }
            const active = selectedPiece === quadId;
            return (
              <button
                key={quadId}
                type="button"
                data-testid={`puzzle-piece-${quadId}`}
                aria-pressed={active}
                onClick={() => handleTrayTap(quadId)}
                className={`kid-btn relative w-16 h-16 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-4 shadow-md cursor-pointer transition-all ${
                  active
                    ? 'border-amber-400 ring-4 ring-amber-300 scale-105'
                    : 'border-white hover:border-sky-300'
                }`}
              >
                <PieceSvg puzzle={puzzle} quadId={quadId} className="w-full h-full block" />
              </button>
            );
          })}
        </div>
      </div>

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
