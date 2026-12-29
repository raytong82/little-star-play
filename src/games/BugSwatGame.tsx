import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playPop, playSuccessChime, playSwatSlap } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface BugSwatGameProps {
  mascot: MascotId;
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export type BugTargetId = 'mosquito' | 'fly' | 'bee' | 'ufo' | 'ghost' | 'bat';

interface BugTargetMeta {
  id: BugTargetId;
  emoji: string;
  bgClass: string;
  speedMult: number;
}

export const BUG_TARGETS: BugTargetMeta[] = [
  { id: 'mosquito', emoji: '🦟', bgClass: 'from-lime-200 via-sky-100 to-amber-100', speedMult: 1.0 },
  { id: 'fly', emoji: '🪰', bgClass: 'from-emerald-200 via-lime-100 to-yellow-100', speedMult: 1.08 },
  { id: 'bee', emoji: '🐝', bgClass: 'from-amber-200 via-yellow-100 to-lime-100', speedMult: 0.92 },
  { id: 'ufo', emoji: '🛸', bgClass: 'from-indigo-300 via-sky-200 to-purple-200', speedMult: 0.95 },
  { id: 'ghost', emoji: '👻', bgClass: 'from-violet-200 via-slate-100 to-sky-100', speedMult: 0.85 },
  { id: 'bat', emoji: '🦇', bgClass: 'from-purple-300 via-indigo-200 to-amber-100', speedMult: 1.05 },
];

const SPEED_LEVELS: { level: 1 | 2 | 3; emoji: string; mult: number }[] = [
  { level: 1, emoji: '🐌', mult: 0.55 },
  { level: 2, emoji: '🐢', mult: 1.0 },
  { level: 3, emoji: '🐥', mult: 1.45 },
];

const CRITTER_COUNT = 3;
const TARGET_SWATS = 10;
const DIZZY_MS = 750;

interface Critter {
  slot: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  status: 'flying' | 'dizzy';
  dizzyUntil: number;
  facingLeft: boolean;
}

interface SplashPop {
  id: number;
  xPct: number;
  yPct: number;
}

function createCritter(slot: number): Critter {
  const startXs = [24, 52, 78];
  const startYs = [32, 60, 40];
  const angle = Math.random() * Math.PI * 2;
  const speed = 16 + Math.random() * 6;
  return {
    slot,
    x: startXs[slot % startXs.length],
    y: startYs[slot % startYs.length],
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed * 0.8,
    phase: slot * 2.1,
    status: 'flying',
    dizzyUntil: 0,
    facingLeft: Math.cos(angle) < 0,
  };
}

function respawnCritter(slot: number): Critter {
  const side = Math.floor(Math.random() * 2);
  const x = side === 0 ? 14 + Math.random() * 18 : 68 + Math.random() * 18;
  const y = 20 + Math.random() * 58;
  const vx = (side === 0 ? 1 : -1) * (14 + Math.random() * 8);
  const vy = (Math.random() - 0.5) * 18;
  return {
    slot,
    x,
    y,
    vx,
    vy,
    phase: Math.random() * Math.PI * 2,
    status: 'flying',
    dizzyUntil: 0,
    facingLeft: vx < 0,
  };
}

const DizzyStarsSvg: React.FC = () => (
  <g>
    <ellipse
      cx="60"
      cy="16"
      rx="28"
      ry="8"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="3.5"
      strokeDasharray="8 6"
    />
    <g style={{ transformOrigin: '60px 16px' }} className="animate-spin">
      <circle cx="34" cy="14" r="5" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
      <circle cx="86" cy="14" r="5" fill="#facc15" stroke="#b45309" strokeWidth="1.5" />
      <circle cx="60" cy="8" r="4" fill="#fb7185" />
    </g>
  </g>
);

const CritterEyes: React.FC<{ lx: number; rx: number; y: number; dizzy: boolean }> = ({
  lx,
  rx,
  y,
  dizzy,
}) => {
  if (dizzy) {
    return (
      <>
        <circle cx={lx} cy={y} r="7" fill="#fff" stroke="#0f172a" strokeWidth="2.2" />
        <path
          d={`M ${lx - 4} ${y - 4} L ${lx + 4} ${y + 4} M ${lx + 4} ${y - 4} L ${lx - 4} ${y + 4}`}
          stroke="#0f172a"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx={rx} cy={y} r="7" fill="#fff" stroke="#0f172a" strokeWidth="2.2" />
        <path
          d={`M ${rx - 4} ${y - 4} L ${rx + 4} ${y + 4} M ${rx + 4} ${y - 4} L ${rx - 4} ${y + 4}`}
          stroke="#0f172a"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </>
    );
  }
  return (
    <>
      <circle cx={lx} cy={y} r="6.5" fill="#fff" stroke="#0f172a" strokeWidth="2" />
      <circle cx={lx + 1.5} cy={y} r="3" fill="#0f172a" />
      <circle cx={rx} cy={y} r="6.5" fill="#fff" stroke="#0f172a" strokeWidth="2" />
      <circle cx={rx + 1.5} cy={y} r="3" fill="#0f172a" />
    </>
  );
};

const CritterSvg: React.FC<{ target: BugTargetId; dizzy: boolean }> = ({ target, dizzy }) => {
  const wingAnim = dizzy ? '' : 'animate-pulse';

  if (target === 'bee') {
    return (
      <svg viewBox="0 0 120 110" className="w-full h-full drop-shadow-lg">
        {dizzy && <DizzyStarsSvg />}
        <ellipse cx="42" cy="36" rx="20" ry="13" transform="rotate(-25 42 36)" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="3" className={wingAnim} opacity="0.88" />
        <ellipse cx="78" cy="36" rx="20" ry="13" transform="rotate(25 78 36)" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="3" className={wingAnim} opacity="0.88" />
        <ellipse cx="60" cy="64" rx="34" ry="25" fill="#facc15" stroke="#92400e" strokeWidth="3.5" />
        <rect x="44" y="42" width="9" height="44" rx="4" fill="#1e293b" />
        <rect x="64" y="41" width="9" height="46" rx="4" fill="#1e293b" />
        <CritterEyes lx={34} rx={48} y={56} dizzy={dizzy} />
        <path d="M34 70 Q42 78 50 70" stroke="#92400e" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  if (target === 'ufo') {
    return (
      <svg viewBox="0 0 120 110" className="w-full h-full drop-shadow-lg">
        {dizzy && <DizzyStarsSvg />}
        <path d="M34 56 Q60 18 86 56 Z" fill="#a5f3fc" stroke="#0284c7" strokeWidth="3" />
        <circle cx="60" cy="40" r="10" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
        <CritterEyes lx={54} rx={66} y={40} dizzy={dizzy} />
        <ellipse cx="60" cy="62" rx="46" ry="16" fill="#6366f1" stroke="#312e81" strokeWidth="3.5" />
        <circle cx="32" cy="62" r="5" fill="#fde047" className={wingAnim} />
        <circle cx="60" cy="66" r="5.5" fill="#f472b6" className={wingAnim} />
        <circle cx="88" cy="62" r="5" fill="#4ade80" className={wingAnim} />
        <polygon points="44,76 76,76 86,98 34,98" fill="rgba(253,224,71,0.32)" />
      </svg>
    );
  }

  if (target === 'ghost') {
    return (
      <svg viewBox="0 0 120 110" className="w-full h-full drop-shadow-lg">
        {dizzy && <DizzyStarsSvg />}
        <path
          d="M28 86 V54 Q28 22 60 22 Q92 22 92 54 V86 Q82 76 74 86 Q66 76 60 86 Q52 76 44 86 Q36 76 28 86 Z"
          fill="#ffffff"
          stroke="#94a3b8"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <CritterEyes lx={48} rx={72} y={52} dizzy={dizzy} />
        <ellipse cx="40" cy="64" rx="6" ry="4" fill="#fbcfe8" />
        <ellipse cx="80" cy="64" rx="6" ry="4" fill="#fbcfe8" />
        <ellipse cx="60" cy="70" rx="8" ry={dizzy ? 9 : 6} fill="#334155" />
      </svg>
    );
  }

  if (target === 'bat') {
    return (
      <svg viewBox="0 0 120 110" className="w-full h-full drop-shadow-lg">
        {dizzy && <DizzyStarsSvg />}
        <path d="M12 46 Q32 30 48 56 Q34 62 28 74 Q22 62 12 64 Z" fill="#6d28d9" stroke="#2e1065" strokeWidth="3" className={wingAnim} />
        <path d="M108 46 Q88 30 72 56 Q86 62 92 74 Q98 62 108 64 Z" fill="#6d28d9" stroke="#2e1065" strokeWidth="3" className={wingAnim} />
        <polygon points="44,38 40,20 56,34" fill="#7c3aed" stroke="#2e1065" strokeWidth="2.5" />
        <polygon points="76,38 80,20 64,34" fill="#7c3aed" stroke="#2e1065" strokeWidth="2.5" />
        <circle cx="60" cy="58" r="24" fill="#7c3aed" stroke="#2e1065" strokeWidth="3.5" />
        <CritterEyes lx={50} rx={70} y={54} dizzy={dizzy} />
        <path d="M50 68 Q60 76 70 68" stroke="#fef08a" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  if (target === 'fly') {
    return (
      <svg viewBox="0 0 120 110" className="w-full h-full drop-shadow-lg">
        {dizzy && <DizzyStarsSvg />}
        <ellipse cx="40" cy="36" rx="22" ry="12" transform="rotate(-22 40 36)" fill="#e2e8f0" stroke="#64748b" strokeWidth="2.5" className={wingAnim} opacity="0.88" />
        <ellipse cx="80" cy="36" rx="22" ry="12" transform="rotate(22 80 36)" fill="#e2e8f0" stroke="#64748b" strokeWidth="2.5" className={wingAnim} opacity="0.88" />
        <ellipse cx="60" cy="64" rx="30" ry="26" fill="#334155" stroke="#0f172a" strokeWidth="3.5" />
        <ellipse cx="60" cy="70" rx="22" ry="12" fill="#475569" />
        <circle cx="46" cy="52" r="10" fill="#ef4444" stroke="#0f172a" strokeWidth="2.5" />
        <circle cx="74" cy="52" r="10" fill="#ef4444" stroke="#0f172a" strokeWidth="2.5" />
        {dizzy && <CritterEyes lx={46} rx={74} y={52} dizzy />}
        <path d="M48 76 Q60 84 72 76" stroke="#e2e8f0" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  // Default: cute cartoon mosquito
  return (
    <svg viewBox="0 0 120 110" className="w-full h-full drop-shadow-lg">
      {dizzy && <DizzyStarsSvg />}
      <ellipse cx="44" cy="34" rx="22" ry="11" transform="rotate(-28 44 34)" fill="#e0f2fe" stroke="#64748b" strokeWidth="2.5" className={wingAnim} opacity="0.9" />
      <ellipse cx="76" cy="34" rx="22" ry="11" transform="rotate(28 76 34)" fill="#e0f2fe" stroke="#64748b" strokeWidth="2.5" className={wingAnim} opacity="0.9" />
      {/* Tiny striped tail */}
      <ellipse cx="76" cy="68" rx="20" ry="13" transform="rotate(14 76 68)" fill="#475569" stroke="#0f172a" strokeWidth="3" />
      <line x1="72" y1="57" x2="70" y2="79" stroke="#e2e8f0" strokeWidth="3.5" />
      <line x1="82" y1="59" x2="80" y2="80" stroke="#e2e8f0" strokeWidth="3.5" />
      {/* Nose */}
      <line x1="34" y1="62" x2="10" y2="74" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
      {/* Legs */}
      <path d="M52 78 L44 92 M64 78 L62 94 M76 78 L84 92" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
      {/* Head */}
      <circle cx="46" cy="58" r="18" fill="#64748b" stroke="#0f172a" strokeWidth="3.5" />
      <CritterEyes lx={39} rx={53} y={54} dizzy={dizzy} />
      <path d="M40 66 Q46 72 52 66" stroke="#fef08a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
};

export const BugSwatGame: React.FC<BugSwatGameProps> = ({
  mascot,
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [target, setTarget] = useState<BugTargetId>('mosquito');
  const [speedLevel, setSpeedLevel] = useState<1 | 2 | 3>(2);
  const [hits, setHits] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [critters, setCritters] = useState<Critter[]>(() =>
    Array.from({ length: CRITTER_COUNT }, (_, i) => createCritter(i)),
  );
  const [splashes, setSplashes] = useState<SplashPop[]>([]);

  const crittersRef = useRef<Critter[]>(critters);
  const hitsRef = useRef(0);
  const targetRef = useRef<BugTargetId>(target);
  const speedRef = useRef<1 | 2 | 3>(speedLevel);
  const pausedRef = useRef(paused || completed);
  const splashIdRef = useRef(0);
  const splashTimersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const earnedRef = useRef(false);
  const mountedRef = useRef(true);
  const arenaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    targetRef.current = target;
  }, [target]);
  useEffect(() => {
    speedRef.current = speedLevel;
  }, [speedLevel]);
  useEffect(() => {
    pausedRef.current = paused || completed;
  }, [paused, completed]);

  useEffect(() => {
    mountedRef.current = true;
    speak('bugswat_intro', true);
    return () => {
      mountedRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      splashTimersRef.current.forEach((id) => window.clearTimeout(id));
      splashTimersRef.current = [];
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

  // Smooth rAF flight loop (pauses cleanly when paused or completed)
  useEffect(() => {
    lastFrameRef.current = 0;
    const step = (ts: number) => {
      if (!mountedRef.current) return;
      if (!lastFrameRef.current) lastFrameRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameRef.current) / 1000));
      lastFrameRef.current = ts;

      if (!pausedRef.current) {
        const speedMult =
          (SPEED_LEVELS.find((s) => s.level === speedRef.current)?.mult ?? 1) *
          (BUG_TARGETS.find((b) => b.id === targetRef.current)?.speedMult ?? 1);
        const now = performance.now();
        const next = crittersRef.current.map((c) => {
          if (c.status === 'dizzy') {
            if (now >= c.dizzyUntil) {
              return respawnCritter(c.slot);
            }
            return c;
          }
          const phase = c.phase + dt * 3.8;
          let x = c.x + c.vx * speedMult * dt;
          let y = c.y + (c.vy + Math.sin(phase) * 8) * speedMult * dt;
          let vx = c.vx;
          let vy = c.vy;

          if (x < 10) {
            x = 10;
            vx = Math.abs(vx);
          } else if (x > 90) {
            x = 90;
            vx = -Math.abs(vx);
          }
          if (y < 14) {
            y = 14;
            vy = Math.abs(vy);
          } else if (y > 82) {
            y = 82;
            vy = -Math.abs(vy);
          }
          return {
            ...c,
            x,
            y,
            vx,
            vy,
            phase,
            facingLeft: vx < 0,
          };
        });
        crittersRef.current = next;
        setCritters(next);
      }

      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, []);

  const addSplash = useCallback((xPct: number, yPct: number) => {
    const id = ++splashIdRef.current;
    setSplashes((prev) => [...prev.slice(-5), { id, xPct, yPct }]);
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setSplashes((prev) => prev.filter((sp) => sp.id !== id));
    }, 520);
    splashTimersRef.current.push(timer);
  }, []);

  const handleSwatCritter = (
    e: React.PointerEvent<HTMLButtonElement>,
    slot: number,
  ) => {
    e.stopPropagation();
    if (pausedRef.current || completed) return;

    const current = crittersRef.current.find((c) => c.slot === slot);
    if (!current || current.status === 'dizzy') return;

    playSwatSlap();
    addSplash(current.x, current.y);
    confetti({
      particleCount: 16,
      spread: 50,
      origin: { x: current.x / 100, y: current.y / 100 },
    });

    const now = performance.now();
    const updated = crittersRef.current.map((c) =>
      c.slot === slot ? { ...c, status: 'dizzy' as const, dizzyUntil: now + DIZZY_MS } : c,
    );
    crittersRef.current = updated;
    setCritters(updated);

    const nextHits = hitsRef.current + 1;
    hitsRef.current = nextHits;
    setHits(nextHits);

    if (nextHits >= TARGET_SWATS) {
      playSuccessChime();
      playRandomPraise(lang);
      confetti({ particleCount: 75, spread: 80, origin: { y: 0.5 } });
      setCompleted(true);
    }
  };

  const handleArenaMiss = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pausedRef.current || completed) return;
    playPop(0);
    const rect = arenaRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    addSplash(xPct, yPct);
  };

  const handleRestart = () => {
    const fresh = Array.from({ length: CRITTER_COUNT }, (_, i) => createCritter(i));
    crittersRef.current = fresh;
    setCritters(fresh);
    hitsRef.current = 0;
    setHits(0);
    setSplashes([]);
    setCompleted(false);
    speak('bugswat_intro', true);
  };

  const activeMeta = BUG_TARGETS.find((b) => b.id === target) ?? BUG_TARGETS[0];

  return (
    <div
      className={`relative flex flex-col h-full w-full p-2 sm:p-3 gap-2 overflow-hidden select-none bg-gradient-to-b ${activeMeta.bgClass}`}
    >
      {/* Top control strip: switch target, speed, score */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 shrink-0">
        <div
          className="flex items-center gap-0.5 sm:gap-1 bg-white/90 rounded-2xl p-1 border-2 border-lime-400 shadow-sm overflow-x-auto max-w-full"
          role="group"
          aria-label="Target selector"
        >
          {BUG_TARGETS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`bugswat-target-${item.id}`}
              aria-pressed={target === item.id}
              onClick={() => {
                playPop(2);
                setTarget(item.id);
              }}
              className={`kid-btn w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-xl sm:text-2xl flex items-center justify-center cursor-pointer transition-all shrink-0 ${
                target === item.id
                  ? 'bg-lime-400 shadow scale-105 ring-2 ring-lime-600'
                  : 'bg-lime-50 hover:bg-lime-100'
              }`}
            >
              {item.emoji}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-1 border-2 border-amber-300 shadow-sm"
            role="group"
            aria-label={tUi('pongSpeedLabel', lang)}
          >
            {SPEED_LEVELS.map((sp) => (
              <button
                key={sp.level}
                type="button"
                data-testid={`bugswat-speed-${sp.level}`}
                aria-pressed={speedLevel === sp.level}
                onClick={() => {
                  playPop(sp.level);
                  setSpeedLevel(sp.level);
                }}
                className={`kid-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg flex items-center justify-center cursor-pointer ${
                  speedLevel === sp.level
                    ? 'bg-amber-300 shadow scale-105'
                    : 'bg-amber-50 hover:bg-amber-100'
                }`}
              >
                {sp.emoji}
              </button>
            ))}
          </div>

          <div
            data-testid="bugswat-progress"
            className="rounded-full bg-orange-500 text-white font-black text-sm sm:text-base px-3.5 py-1.5 border-2 border-orange-600 shadow shrink-0"
          >
            {activeMeta.emoji} {hits} / {TARGET_SWATS}
          </div>
        </div>
      </div>

      {/* Interactive flying arena */}
      <div
        ref={arenaRef}
        data-testid="bugswat-arena"
        onPointerDown={handleArenaMiss}
        className="relative flex-1 min-h-0 w-full rounded-3xl border-4 border-white/80 bg-white/30 backdrop-blur-[2px] shadow-inner overflow-hidden touch-none cursor-pointer"
      >
        {/* Subtle clouds/dots background */}
        <div className="pointer-events-none absolute top-4 left-6 text-4xl opacity-45">☁️</div>
        <div className="pointer-events-none absolute top-8 right-10 text-3xl opacity-40">☁️</div>
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/80 border-2 border-amber-200 px-4 py-1 font-black text-xs sm:text-sm text-amber-900 shadow-sm whitespace-nowrap">
          {tUi('bugSwatHint', lang)}
        </div>

        {/* Swat splash rings */}
        {splashes.map((sp) => (
          <div
            key={sp.id}
            style={{ left: `${sp.xPct}%`, top: `${sp.yPct}%` }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center animate-ping"
          >
            <span className="rounded-full bg-amber-300/90 border-2 border-orange-500 px-2 py-0.5 text-xs sm:text-sm font-black text-orange-950 shadow">
              {tUi('bugSwatSwatPop', lang)} 💥
            </span>
          </div>
        ))}

        {/* Flying critters */}
        {critters.map((c) => {
          const isDizzy = c.status === 'dizzy';
          return (
            <button
              key={c.slot}
              type="button"
              data-testid={`bugswat-critter-${c.slot}`}
              data-status={c.status}
              onPointerDown={(e) => handleSwatCritter(e, c.slot)}
              aria-label={activeMeta.id}
              style={{
                left: `${c.x}%`,
                top: `${c.y}%`,
                transform: `translate(-50%, -50%) scaleX(${c.facingLeft ? 1 : -1}) ${
                  isDizzy ? 'rotate(18deg) scale(1.12)' : ''
                }`,
              }}
              className="absolute w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center p-1 cursor-pointer touch-none transition-transform duration-100 focus:outline-none z-10"
            >
              <CritterSvg target={target} dizzy={isDizzy} />
            </button>
          );
        })}
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('bugSwatDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
