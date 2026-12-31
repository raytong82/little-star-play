import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playFrogSlurp, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface FrogTongueGameProps {
  mascot: MascotId;
  mode?: '1p' | '2p';
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export type FrogTargetId = 'fly' | 'butterfly' | 'bee' | 'berry' | 'firefly' | 'donut';
export type FrogDifficulty = 1 | 2 | 3;
export type FrogSide = 'center' | 'L' | 'R';

export interface FrogTargetMeta {
  id: FrogTargetId;
  emoji: string;
  bgClass: string;
  speedMult: number;
}

export const FROG_TARGETS: FrogTargetMeta[] = [
  { id: 'fly', emoji: '🪰', bgClass: 'from-sky-200 via-emerald-100 to-teal-300', speedMult: 1.0 },
  { id: 'butterfly', emoji: '🦋', bgClass: 'from-pink-100 via-sky-100 to-emerald-200', speedMult: 0.94 },
  { id: 'bee', emoji: '🐝', bgClass: 'from-amber-100 via-lime-100 to-teal-200', speedMult: 0.96 },
  { id: 'berry', emoji: '🍓', bgClass: 'from-rose-100 via-emerald-100 to-cyan-200', speedMult: 0.88 },
  { id: 'firefly', emoji: '✨', bgClass: 'from-indigo-300 via-teal-200 to-emerald-300', speedMult: 1.04 },
  { id: 'donut', emoji: '🍩', bgClass: 'from-fuchsia-100 via-amber-100 to-teal-200', speedMult: 0.9 },
];

export const FROG_LILY_PADS = [
  { x: 20, y: 34 },
  { x: 50, y: 26 },
  { x: 80, y: 36 },
  { x: 50, y: 54 },
] as const;

export interface FrogDifficultyConfig {
  level: FrogDifficulty;
  emoji: string;
  labelKey: UiTextKey;
  speed: number;
  canRest: boolean;
  flyMinSec: number;
  flyMaxSec: number;
  restMinSec: number;
  restMaxSec: number;
}

export const FROG_DIFFICULTIES: Record<FrogDifficulty, FrogDifficultyConfig> = {
  1: {
    level: 1,
    emoji: '🐌',
    labelKey: 'frogTongueDiff1',
    speed: 11,
    canRest: true,
    flyMinSec: 1.8,
    flyMaxSec: 2.8,
    restMinSec: 2.4,
    restMaxSec: 3.5,
  },
  2: {
    level: 2,
    emoji: '🐢',
    labelKey: 'frogTongueDiff2',
    speed: 18,
    canRest: true,
    flyMinSec: 2.5,
    flyMaxSec: 3.8,
    restMinSec: 1.2,
    restMaxSec: 1.9,
  },
  3: {
    level: 3,
    emoji: '🐥',
    labelKey: 'frogTongueDiff3',
    speed: 27,
    canRest: false,
    flyMinSec: 999,
    flyMaxSec: 999,
    restMinSec: 0,
    restMaxSec: 0,
  },
};

export const POND_BOUNDS = {
  minX: 12,
  maxX: 88,
  minY: 16,
  maxY: 66,
} as const;

const TARGET_COUNT = 4;
const GOAL_CATCHES = 10;
const CAUGHT_MS = 560;
const TONGUE_MS = 280;

export interface PondTarget {
  slot: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  status: 'active' | 'caught';
  motionState: 'flying' | 'resting';
  stateTimer: number;
  restPadIdx: number | null;
  caughtUntil: number;
  facingLeft: boolean;
}

interface ActiveTongue {
  id: number;
  side: FrogSide;
  tx: number;
  ty: number;
  isCatch: boolean;
}

interface YumPop {
  id: number;
  x: number;
  y: number;
  label: 'yum' | 'splash';
}

function randRange(min: number, max: number, rand: () => number): number {
  return min + (max - min) * rand();
}

function pickDirection(rand: () => number): { vx: number; vy: number } {
  const angle = rand() * Math.PI * 2;
  return { vx: Math.cos(angle), vy: Math.sin(angle) };
}

function nearestPadIndex(x: number, y: number): number {
  let best = 0;
  let bestD = Infinity;
  FROG_LILY_PADS.forEach((pad, idx) => {
    const d = Math.hypot(pad.x - x, pad.y - y);
    if (d < bestD) {
      bestD = d;
      best = idx;
    }
  });
  return best;
}

export function pickFrogSide(mode: '1p' | '2p', xPct: number): FrogSide {
  if (mode === '1p') return 'center';
  return xPct < 50 ? 'L' : 'R';
}

function frogMouthCoords(side: FrogSide): { x: number; y: number } {
  if (side === 'L') return { x: 27, y: 85 };
  if (side === 'R') return { x: 73, y: 85 };
  return { x: 50, y: 85 };
}

export function createPondTargets(
  difficulty: FrogDifficulty,
  rand: () => number = Math.random,
): PondTarget[] {
  const cfg = FROG_DIFFICULTIES[difficulty];
  const initialRestCount = !cfg.canRest ? 0 : difficulty === 1 ? 2 : 1;

  return Array.from({ length: TARGET_COUNT }, (_, slot) => {
    const pad = FROG_LILY_PADS[slot % FROG_LILY_PADS.length];
    const dir = pickDirection(rand);
    const startsResting = slot < initialRestCount;
    const x = startsResting ? pad.x : Math.min(POND_BOUNDS.maxX, Math.max(POND_BOUNDS.minX, pad.x + (rand() - 0.5) * 18));
    const y = startsResting ? pad.y - 3 : Math.min(POND_BOUNDS.maxY, Math.max(POND_BOUNDS.minY, pad.y + (rand() - 0.5) * 14));
    const stateTimer = !cfg.canRest
      ? Infinity
      : startsResting
        ? randRange(cfg.restMinSec, cfg.restMaxSec, rand) * (0.7 + (slot % 2) * 0.3)
        : randRange(cfg.flyMinSec, cfg.flyMaxSec, rand) * (0.55 + ((slot * 0.2) % 0.45));

    return {
      slot,
      x,
      y,
      vx: dir.vx,
      vy: dir.vy,
      phase: slot * 1.7 + rand() * 1.2,
      status: 'active',
      motionState: startsResting ? 'resting' : 'flying',
      stateTimer,
      restPadIdx: startsResting ? slot % FROG_LILY_PADS.length : null,
      caughtUntil: 0,
      facingLeft: dir.vx < 0,
    };
  });
}

function respawnPondTarget(
  slot: number,
  difficulty: FrogDifficulty,
  rand: () => number = Math.random,
): PondTarget {
  const cfg = FROG_DIFFICULTIES[difficulty];
  const side = rand() < 0.5 ? 0 : 1;
  const x = side === 0 ? 15 + rand() * 18 : 67 + rand() * 18;
  const y = 18 + rand() * 40;
  const dir = pickDirection(rand);
  const vx = (side === 0 ? 1 : -1) * Math.max(0.45, Math.abs(dir.vx));
  const vy = dir.vy * 0.85;
  const len = Math.hypot(vx, vy) || 1;
  return {
    slot,
    x,
    y,
    vx: vx / len,
    vy: vy / len,
    phase: rand() * Math.PI * 2,
    status: 'active',
    motionState: 'flying',
    stateTimer: cfg.canRest ? randRange(cfg.flyMinSec, cfg.flyMaxSec, rand) : Infinity,
    restPadIdx: null,
    caughtUntil: 0,
    facingLeft: vx < 0,
  };
}

export function reconcilePondTargets(
  targets: PondTarget[],
  difficulty: FrogDifficulty,
  rand: () => number = Math.random,
): PondTarget[] {
  const cfg = FROG_DIFFICULTIES[difficulty];
  return targets.map((t, idx) => {
    if (!cfg.canRest) {
      const len = Math.hypot(t.vx, t.vy);
      const dir = len > 0.01 ? { vx: t.vx / len, vy: t.vy / len } : pickDirection(rand);
      return {
        ...t,
        motionState: 'flying',
        stateTimer: Infinity,
        restPadIdx: null,
        vx: dir.vx,
        vy: dir.vy,
      };
    }
    if (t.motionState === 'resting') {
      const validTimer = Number.isFinite(t.stateTimer) && t.stateTimer > 0 && t.stateTimer <= cfg.restMaxSec;
      return {
        ...t,
        stateTimer: validTimer ? t.stateTimer : randRange(cfg.restMinSec, cfg.restMaxSec, rand),
      };
    }
    const validTimer = Number.isFinite(t.stateTimer) && t.stateTimer > 0 && t.stateTimer <= cfg.flyMaxSec;
    const stagger = 0.45 + ((idx * 0.21) % 0.55);
    return {
      ...t,
      stateTimer: validTimer
        ? t.stateTimer
        : Math.max(cfg.flyMinSec * 0.4, randRange(cfg.flyMinSec, cfg.flyMaxSec, rand) * stagger),
    };
  });
}

export function stepPondTarget(
  target: PondTarget,
  dt: number,
  cfg: FrogDifficultyConfig,
  nowMs: number,
  speedScale = 1,
  rand: () => number = Math.random,
): PondTarget {
  if (target.status === 'caught') {
    if (nowMs >= target.caughtUntil) {
      return respawnPondTarget(target.slot, cfg.level, rand);
    }
    return target;
  }

  let motionState = target.motionState;
  let stateTimer = target.stateTimer;
  let restPadIdx = target.restPadIdx;
  let x = target.x;
  let y = target.y;
  let vx = target.vx;
  let vy = target.vy;
  const phase = target.phase + dt * 3.4;

  if (!cfg.canRest) {
    motionState = 'flying';
    stateTimer = Infinity;
    restPadIdx = null;
  } else {
    stateTimer -= dt;
    if (stateTimer <= 0) {
      if (motionState === 'flying') {
        const padIdx = nearestPadIndex(x, y);
        const pad = FROG_LILY_PADS[padIdx];
        motionState = 'resting';
        restPadIdx = padIdx;
        x = pad.x;
        y = pad.y - 3;
        stateTimer = randRange(cfg.restMinSec, cfg.restMaxSec, rand);
      } else {
        const dir = pickDirection(rand);
        motionState = 'flying';
        restPadIdx = null;
        vx = dir.vx;
        vy = dir.vy;
        stateTimer = randRange(cfg.flyMinSec, cfg.flyMaxSec, rand);
      }
    }
  }

  if (motionState === 'flying') {
    const moveSpeed = cfg.speed * speedScale;
    x += vx * moveSpeed * dt;
    y += (vy * moveSpeed + Math.sin(phase) * 5) * dt;

    if (x < POND_BOUNDS.minX) {
      x = POND_BOUNDS.minX;
      vx = Math.abs(vx);
    } else if (x > POND_BOUNDS.maxX) {
      x = POND_BOUNDS.maxX;
      vx = -Math.abs(vx);
    }
    if (y < POND_BOUNDS.minY) {
      y = POND_BOUNDS.minY;
      vy = Math.abs(vy);
    } else if (y > POND_BOUNDS.maxY) {
      y = POND_BOUNDS.maxY;
      vy = -Math.abs(vy);
    }
  }

  return {
    ...target,
    x,
    y,
    vx,
    vy,
    phase,
    motionState,
    stateTimer,
    restPadIdx,
    facingLeft: vx < 0,
  };
}

const FrogSvg: React.FC<{ bowColor?: string; happy: boolean }> = ({ bowColor, happy }) => (
  <svg viewBox="0 0 120 96" className="w-full h-full drop-shadow-md">
    {/* Cute bow for twin frogs in 2P mode */}
    {bowColor && (
      <g transform="translate(60 12)">
        <polygon points="0,4 -16,-6 -14,12" fill={bowColor} stroke="#fff" strokeWidth="1.5" />
        <polygon points="0,4 16,-6 14,12" fill={bowColor} stroke="#fff" strokeWidth="1.5" />
        <circle cx="0" cy="4" r="5" fill="#fff" stroke={bowColor} strokeWidth="2" />
      </g>
    )}
    {/* Frog eyes */}
    <circle cx="34" cy="28" r="15" fill="#4ade80" stroke="#15803d" strokeWidth="3.5" />
    <circle cx="86" cy="28" r="15" fill="#4ade80" stroke="#15803d" strokeWidth="3.5" />
    <circle cx="34" cy="26" r="8.5" fill="#ffffff" />
    <circle cx="86" cy="26" r="8.5" fill="#ffffff" />
    <circle cx="35" cy="26" r="4.2" fill="#0f172a" />
    <circle cx="85" cy="26" r="4.2" fill="#0f172a" />
    {/* Head & cheeks */}
    <ellipse cx="60" cy="58" rx="46" ry="30" fill="#4ade80" stroke="#15803d" strokeWidth="4" />
    <ellipse cx="60" cy="68" rx="30" ry="15" fill="#bbf7d0" opacity="0.7" />
    <ellipse cx="26" cy="58" rx={happy ? 11 : 7} ry={happy ? 8 : 5} fill="#fda4af" opacity="0.88" />
    <ellipse cx="94" cy="58" rx={happy ? 11 : 7} ry={happy ? 8 : 5} fill="#fda4af" opacity="0.88" />
    {/* Smile */}
    <path
      d={happy ? 'M38 56 Q60 76 82 56' : 'M42 56 Q60 66 78 56'}
      stroke="#14532d"
      strokeWidth="4"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

export const FrogTongueGame: React.FC<FrogTongueGameProps> = ({
  mascot,
  mode = '1p',
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [targetId, setTargetId] = useState<FrogTargetId>('fly');
  const [difficulty, setDifficulty] = useState<FrogDifficulty>(2);
  const [targets, setTargets] = useState<PondTarget[]>(() => createPondTargets(2));
  const [catches, setCatches] = useState(0);
  const [tongues, setTongues] = useState<ActiveTongue[]>([]);
  const [pops, setPops] = useState<YumPop[]>([]);
  const [happyFrogs, setHappyFrogs] = useState<Record<FrogSide, boolean>>({
    center: false,
    L: false,
    R: false,
  });
  const [completed, setCompleted] = useState(false);

  const targetsRef = useRef<PondTarget[]>(targets);
  const targetIdRef = useRef<FrogTargetId>(targetId);
  const diffRef = useRef<FrogDifficulty>(difficulty);
  const pausedRef = useRef<boolean>(paused || completed);
  const catchesRef = useRef(0);
  const effectIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef(0);
  const earnedRef = useRef(false);
  const mountedRef = useRef(true);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    targetIdRef.current = targetId;
  }, [targetId]);
  useEffect(() => {
    diffRef.current = difficulty;
  }, [difficulty]);
  useEffect(() => {
    pausedRef.current = paused || completed;
  }, [paused, completed]);

  useEffect(() => {
    mountedRef.current = true;
    speak('frogtongue_intro', true);
    return () => {
      mountedRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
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

  useEffect(() => {
    lastFrameRef.current = 0;
    const step = (ts: number) => {
      if (!mountedRef.current) return;
      if (!lastFrameRef.current) lastFrameRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameRef.current) / 1000));
      lastFrameRef.current = ts;

      if (!pausedRef.current) {
        const cfg = FROG_DIFFICULTIES[diffRef.current];
        const speedScale = FROG_TARGETS.find((m) => m.id === targetIdRef.current)?.speedMult ?? 1;
        const nowMs = performance.now();
        const next = targetsRef.current.map((t) => stepPondTarget(t, dt, cfg, nowMs, speedScale));
        targetsRef.current = next;
        setTargets(next);
      }

      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, []);

  const launchTongue = useCallback(
    (side: FrogSide, tx: number, ty: number, isCatch: boolean) => {
      const id = ++effectIdRef.current;
      setTongues((prev) => [...prev.slice(-3), { id, side, tx, ty, isCatch }]);
      if (isCatch) {
        setHappyFrogs((prev) => ({ ...prev, [side]: true }));
        setPops((prev) => [...prev.slice(-4), { id, x: tx, y: ty, label: 'yum' }]);
      } else {
        setPops((prev) => [...prev.slice(-4), { id, x: tx, y: ty, label: 'splash' }]);
      }

      const tongueTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setTongues((prev) => prev.filter((item) => item.id !== id));
      }, TONGUE_MS);
      timersRef.current.push(tongueTimer);

      const popTimer = window.setTimeout(() => {
        if (!mountedRef.current) return;
        setPops((prev) => prev.filter((item) => item.id !== id));
        if (isCatch) {
          setHappyFrogs((prev) => ({ ...prev, [side]: false }));
        }
      }, 540);
      timersRef.current.push(popTimer);
    },
    [],
  );

  const handleChangeDifficulty = (nextDiff: FrogDifficulty) => {
    playPop(nextDiff);
    setDifficulty(nextDiff);
    diffRef.current = nextDiff;
    const reconciled = reconcilePondTargets(targetsRef.current, nextDiff);
    targetsRef.current = reconciled;
    setTargets(reconciled);
  };

  const handleCatchTarget = (e: React.PointerEvent<HTMLButtonElement>, slot: number) => {
    e.stopPropagation();
    if (pausedRef.current || completed) return;

    const current = targetsRef.current.find((t) => t.slot === slot);
    if (!current || current.status === 'caught') return;

    const side = pickFrogSide(mode, current.x);
    playFrogSlurp();
    launchTongue(side, current.x, current.y, true);
    confetti({
      particleCount: 16,
      spread: 52,
      origin: { x: current.x / 100, y: current.y / 100 },
    });

    const nowMs = performance.now();
    const updated = targetsRef.current.map((t) =>
      t.slot === slot ? { ...t, status: 'caught' as const, caughtUntil: nowMs + CAUGHT_MS } : t,
    );
    targetsRef.current = updated;
    setTargets(updated);

    const nextCatches = catchesRef.current + 1;
    catchesRef.current = nextCatches;
    setCatches(nextCatches);

    if (nextCatches >= GOAL_CATCHES) {
      playSuccessChime();
      playRandomPraise(lang);
      confetti({ particleCount: 75, spread: 80, origin: { y: 0.5 } });
      setCompleted(true);
    }
  };

  const handlePondTap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current || completed) return;
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const side = pickFrogSide(mode, xPct);
    playPop(1);
    launchTongue(side, xPct, Math.min(72, yPct), false);
  };

  const handleRestart = () => {
    const fresh = createPondTargets(diffRef.current);
    targetsRef.current = fresh;
    setTargets(fresh);
    catchesRef.current = 0;
    setCatches(0);
    setTongues([]);
    setPops([]);
    setHappyFrogs({ center: false, L: false, R: false });
    setCompleted(false);
    speak('frogtongue_intro', true);
  };

  const activeMeta = FROG_TARGETS.find((m) => m.id === targetId) ?? FROG_TARGETS[0];
  const activeDiff = FROG_DIFFICULTIES[difficulty];
  const occupiedPads = new Set(
    targets
      .filter((t) => t.status === 'active' && t.motionState === 'resting' && t.restPadIdx !== null)
      .map((t) => t.restPadIdx as number),
  );

  return (
    <div
      className={`relative flex flex-col h-full w-full p-2 sm:p-3 gap-2 overflow-hidden select-none bg-gradient-to-b ${activeMeta.bgClass}`}
    >
      {/* Top controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shrink-0">
        <div
          className="flex items-center gap-0.5 sm:gap-1 bg-white/90 rounded-2xl p-1 border-2 border-emerald-400 shadow-sm overflow-x-auto max-w-full"
          role="group"
          aria-label="Target selector"
        >
          {FROG_TARGETS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`frogtongue-target-${item.id}`}
              aria-pressed={targetId === item.id}
              onClick={() => {
                playPop(2);
                setTargetId(item.id);
              }}
              className={`kid-btn w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-xl sm:text-2xl flex items-center justify-center cursor-pointer transition-all shrink-0 ${
                targetId === item.id
                  ? 'bg-emerald-400 shadow scale-105 ring-2 ring-emerald-600'
                  : 'bg-emerald-50 hover:bg-emerald-100'
              }`}
            >
              {item.emoji}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <div
            className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-1 border-2 border-amber-300 shadow-sm"
            role="group"
            aria-label={tUi('pongSpeedLabel', lang)}
          >
            {([1, 2, 3] as FrogDifficulty[]).map((lv) => (
              <button
                key={lv}
                type="button"
                data-testid={`frogtongue-diff-${lv}`}
                aria-pressed={difficulty === lv}
                onClick={() => handleChangeDifficulty(lv)}
                className={`kid-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg flex items-center justify-center cursor-pointer ${
                  difficulty === lv ? 'bg-amber-300 shadow scale-105' : 'bg-amber-50 hover:bg-amber-100'
                }`}
              >
                {FROG_DIFFICULTIES[lv].emoji}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline-flex items-center rounded-full bg-white/85 border-2 border-emerald-300 px-2.5 py-1 text-xs font-black text-emerald-900">
            {activeDiff.emoji} {tUi(activeDiff.labelKey, lang)}
          </span>

          <div
            data-testid="frogtongue-progress"
            className="rounded-full bg-emerald-600 text-white font-black text-sm sm:text-base px-3.5 py-1.5 border-2 border-emerald-700 shadow shrink-0"
          >
            🐸 {catches} / {GOAL_CATCHES}
          </div>
        </div>
      </div>

      {/* Pond arena */}
      <div
        ref={arenaRef}
        data-testid="frogtongue-arena"
        onPointerDown={handlePondTap}
        className="relative flex-1 min-h-0 w-full rounded-3xl border-4 border-white/80 bg-gradient-to-b from-sky-200/50 via-teal-200/40 to-cyan-500/45 shadow-inner overflow-hidden touch-none cursor-pointer"
      >
        {/* Lily pads SVG layer */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          {FROG_LILY_PADS.map((pad, idx) => (
            <g key={idx}>
              {occupiedPads.has(idx) && (
                <ellipse
                  cx={pad.x}
                  cy={pad.y}
                  rx="11.5"
                  ry="6.8"
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth="0.8"
                  opacity="0.9"
                />
              )}
              <ellipse cx={pad.x} cy={pad.y} rx="9.5" ry="5.2" fill="#22c55e" stroke="#15803d" strokeWidth="0.7" />
              <polygon
                points={`${pad.x},${pad.y} ${pad.x + 9.2},${pad.y - 2} ${pad.x + 9.2},${pad.y + 2}`}
                fill="#5eead4"
                opacity="0.7"
              />
            </g>
          ))}

          {/* Active elastic pink tongues */}
          {tongues.map((tg) => {
            const origin = frogMouthCoords(tg.side);
            return (
              <g key={tg.id}>
                <line
                  x1={origin.x}
                  y1={origin.y}
                  x2={tg.tx}
                  y2={tg.ty}
                  stroke="#ec4899"
                  strokeWidth={tg.isCatch ? 2.6 : 1.8}
                  strokeLinecap="round"
                />
                <circle cx={tg.tx} cy={tg.ty} r={tg.isCatch ? 3.2 : 2.1} fill="#f472b6" stroke="#be185d" strokeWidth="0.5" />
              </g>
            );
          })}
        </svg>

        {/* Yum / Splash pop badges */}
        {pops.map((pop) => (
          <div
            key={pop.id}
            style={{ left: `${pop.x}%`, top: `${pop.y}%` }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 animate-bounce"
          >
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs sm:text-sm font-black shadow border-2 whitespace-nowrap ${
                pop.label === 'yum'
                  ? 'bg-pink-400 text-white border-pink-600'
                  : 'bg-sky-200/90 text-sky-900 border-sky-400'
              }`}
            >
              {pop.label === 'yum' ? `${tUi('frogTongueYum', lang)} 😋` : '💧'}
            </span>
          </div>
        ))}

        {/* Flying / resting targets */}
        {targets.map((t) => {
          const isCaught = t.status === 'caught';
          const isResting = t.motionState === 'resting' && !isCaught;
          return (
            <button
              key={t.slot}
              type="button"
              data-testid={`frogtongue-critter-${t.slot}`}
              data-status={t.status}
              data-motion={t.motionState}
              onPointerDown={(e) => handleCatchTarget(e, t.slot)}
              aria-label={activeMeta.id}
              style={{
                left: `${t.x}%`,
                top: `${t.y}%`,
                transform: `translate(-50%, -50%) scale(${isCaught ? 0.3 : 1})`,
                opacity: isCaught ? 0 : 1,
              }}
              className="absolute w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center rounded-full cursor-pointer touch-none transition-opacity duration-150 focus:outline-none z-20"
            >
              <span
                className={`text-5xl sm:text-6xl drop-shadow-md transition-transform ${
                  isResting ? 'scale-95' : 'animate-pulse'
                }`}
                style={{ transform: `scaleX(${t.facingLeft ? 1 : -1})` }}
              >
                {activeMeta.emoji}
              </span>
              {isResting && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 right-2 text-lg sm:text-xl opacity-90"
                >
                  💤
                </span>
              )}
            </button>
          );
        })}

        {/* Bottom Frog(s) */}
        {mode === '2p' ? (
          <>
            <div
              data-testid="frogtongue-frog-L"
              className="pointer-events-none absolute bottom-1 left-[27%] -translate-x-1/2 w-24 h-20 sm:w-28 sm:h-24 z-10 flex flex-col items-center"
            >
              <FrogSvg bowColor="#ec4899" happy={happyFrogs.L} />
            </div>
            <div
              data-testid="frogtongue-frog-R"
              className="pointer-events-none absolute bottom-1 left-[73%] -translate-x-1/2 w-24 h-20 sm:w-28 sm:h-24 z-10 flex flex-col items-center"
            >
              <FrogSvg bowColor="#eab308" happy={happyFrogs.R} />
            </div>
          </>
        ) : (
          <div
            data-testid="frogtongue-frog-center"
            className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-28 h-24 sm:w-32 sm:h-28 z-10"
          >
            <FrogSvg happy={happyFrogs.center} />
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-3 hidden sm:inline-flex rounded-full bg-white/80 border-2 border-emerald-200 px-3 py-0.5 font-black text-xs text-emerald-900 shadow-sm">
          {tUi('frogTongueHint', lang)}
        </div>
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('frogTongueDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
