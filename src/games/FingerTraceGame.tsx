import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface FingerTraceGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface TraceShape {
  id: string;
  emoji: string;
  color: string;
  glow: string;
  points: { x: number; y: number }[];
  closed?: boolean;
}

const TRACE_SHAPES: TraceShape[] = [
  {
    id: 'road',
    emoji: '🚗',
    color: '#f59e0b',
    glow: '#fde68a',
    points: [
      { x: 48, y: 120 },
      { x: 114, y: 120 },
      { x: 180, y: 120 },
      { x: 246, y: 120 },
      { x: 312, y: 120 },
    ],
  },
  {
    id: 'ocean',
    emoji: '🐬',
    color: '#0ea5e9',
    glow: '#bae6fd',
    points: [
      { x: 40, y: 140 },
      { x: 96, y: 74 },
      { x: 152, y: 148 },
      { x: 208, y: 74 },
      { x: 264, y: 148 },
      { x: 320, y: 84 },
    ],
  },
  {
    id: 'sun',
    emoji: '☀️',
    color: '#eab308',
    glow: '#fef08a',
    closed: true,
    points: [
      { x: 180, y: 42 },
      { x: 244, y: 78 },
      { x: 244, y: 156 },
      { x: 180, y: 196 },
      { x: 116, y: 156 },
      { x: 116, y: 78 },
    ],
  },
  {
    id: 'triangle',
    emoji: '🏔️',
    color: '#10b981',
    glow: '#a7f3d0',
    closed: true,
    points: [
      { x: 180, y: 42 },
      { x: 280, y: 184 },
      { x: 180, y: 184 },
      { x: 80, y: 184 },
      { x: 130, y: 113 },
    ],
  },
  {
    id: 'heart',
    emoji: '💖',
    color: '#ec4899',
    glow: '#fbcfe8',
    closed: true,
    points: [
      { x: 180, y: 78 },
      { x: 238, y: 48 },
      { x: 268, y: 108 },
      { x: 180, y: 196 },
      { x: 92, y: 108 },
      { x: 122, y: 48 },
    ],
  },
  {
    id: 'star',
    emoji: '⭐',
    color: '#8b5cf6',
    glow: '#ddd6fe',
    closed: true,
    points: [
      { x: 180, y: 36 },
      { x: 242, y: 192 },
      { x: 86, y: 96 },
      { x: 274, y: 96 },
      { x: 118, y: 192 },
    ],
  },
];

const SHAPES_PER_ROUND = 4;
const HIT_RADIUS_SVG = 44;

function buildPath(points: { x: number; y: number }[], closed?: boolean): string {
  if (points.length === 0) return '';
  const head = `M ${points[0].x} ${points[0].y}`;
  const rest = points
    .slice(1)
    .map((p) => `L ${p.x} ${p.y}`)
    .join(' ');
  return closed ? `${head} ${rest} Z` : `${head} ${rest}`;
}

export const FingerTraceGame: React.FC<FingerTraceGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [deck, setDeck] = useState<TraceShape[]>(() =>
    [...TRACE_SHAPES].sort(() => Math.random() - 0.5).slice(0, SHAPES_PER_ROUND),
  );
  const [shapeIdx, setShapeIdx] = useState(0);
  const [nextDot, setNextDot] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const mountedRef = useRef(true);
  const nextTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);

  const shape = deck[shapeIdx];

  useEffect(() => {
    mountedRef.current = true;
    speak('fingertrace_intro', true);
    return () => {
      mountedRef.current = false;
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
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

  const finishShape = useCallback(() => {
    setCelebrating(true);
    setMood('cheer');
    playSuccessChime();
    playRandomPraise(lang);
    confetti({ particleCount: 45, spread: 65, origin: { y: 0.55 } });

    if (turnMode) {
      if (activePlayer === 'pink') setPinkStars((s) => s + 1);
      else setYellowStars((s) => s + 1);
    }

    if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
    nextTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (shapeIdx + 1 >= deck.length) {
        setCompleted(true);
      } else {
        setShapeIdx((i) => i + 1);
        setNextDot(0);
        setCelebrating(false);
        setMood('idle');
        if (turnMode) {
          setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
        }
      }
    }, 1000);
  }, [activePlayer, deck.length, lang, shapeIdx, turnMode]);

  const tryAdvanceAt = useCallback(
    (svgX: number, svgY: number) => {
      if (celebrating || completed || !shape) return;
      const target = shape.points[nextDot];
      if (!target) return;
      if (Math.hypot(svgX - target.x, svgY - target.y) <= HIT_RADIUS_SVG) {
        playPop(Math.min(5, nextDot + 1));
        if (nextDot + 1 >= shape.points.length) {
          setNextDot(shape.points.length);
          finishShape();
        } else {
          setNextDot((d) => d + 1);
        }
      }
    },
    [celebrating, completed, finishShape, nextDot, shape],
  );

  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 360,
      y: ((clientY - rect.top) / rect.height) * 240,
    };
  };

  const handleRestart = () => {
    if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
    setDeck([...TRACE_SHAPES].sort(() => Math.random() - 0.5).slice(0, SHAPES_PER_ROUND));
    setShapeIdx(0);
    setNextDot(0);
    setCelebrating(false);
    setCompleted(false);
    setMood('idle');
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    speak('fingertrace_intro', true);
  };

  const tracedPoints =
    nextDot >= shape.points.length && shape.closed
      ? [...shape.points, shape.points[0]]
      : shape.points.slice(0, Math.max(0, nextDot));
  const targetPoint = shape.points[Math.min(nextDot, shape.points.length - 1)];

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full p-2 sm:p-4 gap-2 overflow-hidden ${
        turnMode ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-amber-50 via-pink-50 to-violet-50'
      }`}
    >
      {turnMode && (
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          onCheer={() => setCheerCount((c) => c + 1)}
          canSwap={shapeIdx === 0 && nextDot === 0}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      )}

      <div className="flex items-center justify-center gap-3 w-full max-w-3xl shrink-0">
        <MascotSvg id={mascot} mood={mood} size={56} className="hidden sm:block" />
        <div className="flex-1 min-w-0 flex items-center justify-center gap-2 rounded-2xl bg-white/90 border-3 border-violet-200 px-3 py-1.5 shadow-sm">
          <span className="text-2xl">{shape.emoji}</span>
          <span className="font-black text-sm sm:text-lg text-violet-900 truncate">
            {tUi('traceHint', lang)}
          </span>
        </div>
        <div
          data-testid="fingertrace-progress"
          className="rounded-full bg-violet-600 text-white font-black text-xs sm:text-sm px-3 py-1.5 shadow shrink-0"
        >
          {Math.min(shapeIdx + (celebrating ? 1 : 0), deck.length)} / {deck.length}
        </div>
      </div>

      <div className="relative flex-1 min-h-0 w-full max-w-3xl flex items-center justify-center">
        <svg
          ref={svgRef}
          viewBox="0 0 360 240"
          data-testid="fingertrace-canvas"
          className="w-full h-full max-h-[58vh] rounded-3xl bg-white/95 border-4 border-violet-300 shadow-xl touch-none select-none cursor-crosshair"
          onPointerDown={(e) => {
            draggingRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore in synthetic tests
            }
            const pt = clientToSvg(e.clientX, e.clientY);
            if (pt) tryAdvanceAt(pt.x, pt.y);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const pt = clientToSvg(e.clientX, e.clientY);
            if (pt) tryAdvanceAt(pt.x, pt.y);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          {/* Soft guide path */}
          <path
            d={buildPath(shape.points, shape.closed)}
            fill="none"
            stroke={shape.glow}
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={buildPath(shape.points, shape.closed)}
            fill="none"
            stroke={shape.color}
            strokeWidth="6"
            strokeDasharray="10 12"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
          />

          {/* Traced progress line */}
          {tracedPoints.length >= 2 && (
            <path
              d={buildPath(tracedPoints)}
              fill="none"
              stroke={celebrating ? '#facc15' : shape.color}
              strokeWidth={celebrating ? 18 : 14}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Dotted checkpoints */}
          {shape.points.map((pt, idx) => {
            const done = idx < nextDot;
            const isNext = !celebrating && idx === nextDot;
            return (
              <g
                key={`${shape.id}-${idx}`}
                data-testid={`trace-dot-${idx}`}
                data-done={done ? 'true' : 'false'}
                className="cursor-pointer"
                onClick={() => {
                  if (idx === nextDot) {
                    tryAdvanceAt(pt.x, pt.y);
                  }
                }}
              >
                {isNext && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="28"
                    fill={shape.glow}
                    opacity="0.7"
                    className="animate-pulse"
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={done ? 14 : isNext ? 20 : 13}
                  fill={done ? '#22c55e' : isNext ? shape.color : '#ffffff'}
                  stroke={done ? '#ffffff' : shape.color}
                  strokeWidth={done ? 3 : 4}
                />
                {!done && (
                  <text
                    x={pt.x}
                    y={pt.y + 5}
                    textAnchor="middle"
                    fill={isNext ? '#ffffff' : shape.color}
                    fontSize={isNext ? 16 : 12}
                    fontWeight="900"
                    pointerEvents="none"
                  >
                    {idx + 1}
                  </text>
                )}
              </g>
            );
          })}

          {/* Emoji traveler resting on current glowing dot */}
          {targetPoint && (
            <text
              x={targetPoint.x}
              y={targetPoint.y - (celebrating ? 0 : 28)}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={celebrating ? 54 : 30}
              pointerEvents="none"
            >
              {shape.emoji}
            </text>
          )}
        </svg>
      </div>

      {/* Big accessible dot pills at bottom for small fingers */}
      <div className="flex items-center justify-center gap-2 shrink-0 pb-1">
        {deck.map((sh, i) => (
          <div
            key={sh.id}
            className={`flex items-center justify-center w-10 h-10 rounded-full text-xl border-2 transition-all ${
              i < shapeIdx || (i === shapeIdx && celebrating)
                ? 'bg-emerald-200 border-emerald-500 scale-95'
                : i === shapeIdx
                  ? 'bg-amber-200 border-amber-500 scale-110 shadow'
                  : 'bg-white/70 border-slate-200 opacity-60'
            }`}
          >
            {sh.emoji}
          </div>
        ))}
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('traceDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
