import React, { useCallback, useRef, useState } from 'react';
import { UiTextKey, tUi } from '../../i18n/translations';
import { playBlowSparkle, playPop, playSuccessChime } from '../../audio/sfx';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
  TwinCtx,
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  drawProgressBar,
  playSfx,
  stepParticles,
} from './twinKit';

interface Props extends TwinGameProps {
  mode?: '1p' | '2p';
}

export type FlyerPackId = 'mix' | 'butterfly' | 'bat' | 'bee' | 'owl' | 'fairy' | 'ufo';
export type NightFlyerDifficulty = 1 | 2 | 3;

export interface FlyerPackDef {
  id: FlyerPackId;
  emoji: string;
  veil: string;
  sparkleColor: string;
  creatures: string[];
}

export const FLYER_PACKS: FlyerPackDef[] = [
  {
    id: 'mix',
    emoji: '✨',
    veil: 'rgba(15, 12, 42, 0.85)',
    sparkleColor: '#fde68a',
    creatures: ['🦋', '🦇', '🐝', '🦉', '🧚', '🛸'],
  },
  {
    id: 'butterfly',
    emoji: '🦋',
    veil: 'rgba(16, 20, 44, 0.84)',
    sparkleColor: '#f9a8d4',
    creatures: ['🦋'],
  },
  {
    id: 'bat',
    emoji: '🦇',
    veil: 'rgba(20, 10, 40, 0.88)',
    sparkleColor: '#c4b5fd',
    creatures: ['🦇'],
  },
  {
    id: 'bee',
    emoji: '🐝',
    veil: 'rgba(18, 22, 34, 0.84)',
    sparkleColor: '#fde047',
    creatures: ['🐝'],
  },
  {
    id: 'owl',
    emoji: '🦉',
    veil: 'rgba(12, 22, 26, 0.86)',
    sparkleColor: '#fed7aa',
    creatures: ['🦉'],
  },
  {
    id: 'fairy',
    emoji: '🧚',
    veil: 'rgba(24, 12, 44, 0.84)',
    sparkleColor: '#f5d0fe',
    creatures: ['🧚'],
  },
  {
    id: 'ufo',
    emoji: '🛸',
    veil: 'rgba(8, 16, 40, 0.88)',
    sparkleColor: '#7dd3fc',
    creatures: ['🛸'],
  },
];

export interface NightFlyerDifficultyConfig {
  level: NightFlyerDifficulty;
  emoji: string;
  labelKey: UiTextKey;
  speed: number;
  canRest: boolean;
  flyMinSec: number;
  flyMaxSec: number;
  restMinSec: number;
  restMaxSec: number;
  litSpeedFactor: number;
  beamRadiusFactor: number;
  dwellSeconds: number;
  dwellDecayPerSec: number;
}

export const NIGHT_FLYER_DIFFICULTIES: Record<NightFlyerDifficulty, NightFlyerDifficultyConfig> = {
  1: {
    level: 1,
    emoji: '🐌',
    labelKey: 'nightFlyersDiff1',
    speed: 0.075,
    canRest: true,
    flyMinSec: 1.6,
    flyMaxSec: 2.6,
    restMinSec: 2.5,
    restMaxSec: 3.6,
    litSpeedFactor: 0.3,
    beamRadiusFactor: 0.25,
    dwellSeconds: 0.42,
    dwellDecayPerSec: 0.22,
  },
  2: {
    level: 2,
    emoji: '🐢',
    labelKey: 'nightFlyersDiff2',
    speed: 0.135,
    canRest: true,
    flyMinSec: 2.4,
    flyMaxSec: 3.8,
    restMinSec: 1.2,
    restMaxSec: 1.9,
    litSpeedFactor: 0.5,
    beamRadiusFactor: 0.22,
    dwellSeconds: 0.48,
    dwellDecayPerSec: 0.3,
  },
  3: {
    level: 3,
    emoji: '🐥',
    labelKey: 'nightFlyersDiff3',
    speed: 0.22,
    canRest: false,
    flyMinSec: 999,
    flyMaxSec: 999,
    restMinSec: 0,
    restMaxSec: 0,
    litSpeedFactor: 0.78,
    beamRadiusFactor: 0.2,
    dwellSeconds: 0.55,
    dwellDecayPerSec: 0.38,
  },
};

export const FLYER_BOUNDS = {
  minX: 0.1,
  maxX: 0.9,
  minY: 0.22,
  maxY: 0.8,
} as const;

export interface FlyerTrailDot {
  nx: number;
  ny: number;
  life: number;
}

export interface FlyingFriend {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  emoji: string;
  phase: number;
  wobbleFreq: number;
  state: 'flying' | 'resting';
  stateTimer: number;
  dwell: number;
  found: boolean;
  foundAt: number;
  trail: FlyerTrailDot[];
  trailTimer: number;
}

const SLOTS = [
  { nx: 0.22, ny: 0.34 },
  { nx: 0.5, ny: 0.3 },
  { nx: 0.78, ny: 0.36 },
  { nx: 0.24, ny: 0.66 },
  { nx: 0.52, ny: 0.68 },
  { nx: 0.78, ny: 0.64 },
];

const STARS = [
  { nx: 0.08, ny: 0.16, r: 1.8, p: 0.2 },
  { nx: 0.19, ny: 0.24, r: 1.4, p: 1.3 },
  { nx: 0.34, ny: 0.14, r: 2.1, p: 2.1 },
  { nx: 0.64, ny: 0.15, r: 1.7, p: 0.8 },
  { nx: 0.76, ny: 0.21, r: 2.0, p: 3.0 },
  { nx: 0.91, ny: 0.18, r: 1.5, p: 1.7 },
  { nx: 0.12, ny: 0.5, r: 1.5, p: 2.6 },
  { nx: 0.88, ny: 0.52, r: 1.9, p: 0.5 },
  { nx: 0.16, ny: 0.82, r: 1.6, p: 1.1 },
  { nx: 0.42, ny: 0.84, r: 1.8, p: 2.9 },
  { nx: 0.72, ny: 0.81, r: 1.5, p: 0.4 },
  { nx: 0.86, ny: 0.78, r: 2.0, p: 2.2 },
];

function randRange(min: number, max: number, rand: () => number): number {
  return min + (max - min) * rand();
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pickUnitVector(rand: () => number): { vx: number; vy: number } {
  const angle = rand() * Math.PI * 2;
  return { vx: Math.cos(angle), vy: Math.sin(angle) };
}

export function createFlyers(
  packId: FlyerPackId,
  difficulty: NightFlyerDifficulty,
  rand: () => number = Math.random,
): FlyingFriend[] {
  const pack = FLYER_PACKS.find((p) => p.id === packId) ?? FLYER_PACKS[0];
  const cfg = NIGHT_FLYER_DIFFICULTIES[difficulty];
  const initialRestingCount = !cfg.canRest ? 0 : difficulty === 1 ? 2 : 1;

  return SLOTS.map((slot, i) => {
    const dir = pickUnitVector(rand);
    const nx = clamp(slot.nx + (rand() - 0.5) * 0.08, FLYER_BOUNDS.minX, FLYER_BOUNDS.maxX);
    const ny = clamp(slot.ny + (rand() - 0.5) * 0.08, FLYER_BOUNDS.minY, FLYER_BOUNDS.maxY);
    const startsResting = i < initialRestingCount;
    const state: 'flying' | 'resting' = startsResting ? 'resting' : 'flying';
    const stateTimer = !cfg.canRest
      ? Infinity
      : startsResting
        ? randRange(cfg.restMinSec, cfg.restMaxSec, rand) * (0.65 + (i % 2) * 0.35)
        : randRange(cfg.flyMinSec, cfg.flyMaxSec, rand) * (0.45 + ((i * 0.23) % 0.65));

    return {
      nx,
      ny,
      vx: dir.vx,
      vy: dir.vy,
      emoji: pack.creatures[i % pack.creatures.length],
      phase: rand() * Math.PI * 2,
      wobbleFreq: 1.5 + rand() * 1.4,
      state,
      stateTimer,
      dwell: 0,
      found: false,
      foundAt: 0,
      trail: [],
      trailTimer: 0,
    };
  });
}

export function reconcileFlyersForDifficulty(
  flyers: FlyingFriend[],
  difficulty: NightFlyerDifficulty,
  rand: () => number = Math.random,
): void {
  const cfg = NIGHT_FLYER_DIFFICULTIES[difficulty];
  flyers.forEach((f, i) => {
    if (f.found) return;
    if (!cfg.canRest) {
      f.state = 'flying';
      f.stateTimer = Infinity;
      const len = Math.hypot(f.vx, f.vy);
      if (len < 0.01) {
        const dir = pickUnitVector(rand);
        f.vx = dir.vx;
        f.vy = dir.vy;
      } else {
        f.vx /= len;
        f.vy /= len;
      }
      return;
    }

    if (f.state === 'resting') {
      if (!Number.isFinite(f.stateTimer) || f.stateTimer > cfg.restMaxSec || f.stateTimer <= 0) {
        f.stateTimer = randRange(cfg.restMinSec, cfg.restMaxSec, rand);
      }
    } else if (!Number.isFinite(f.stateTimer) || f.stateTimer > cfg.flyMaxSec || f.stateTimer <= 0) {
      const stagger = 0.4 + ((i * 0.19) % 0.6);
      f.stateTimer = Math.max(
        cfg.flyMinSec * 0.4,
        randRange(cfg.flyMinSec, cfg.flyMaxSec, rand) * stagger,
      );
    }
  });
}

function fadeTrail(flyer: FlyingFriend, dt: number): void {
  for (let i = flyer.trail.length - 1; i >= 0; i--) {
    flyer.trail[i].life -= dt * 1.6;
    if (flyer.trail[i].life <= 0) {
      flyer.trail.splice(i, 1);
    }
  }
}

export function stepFlyer(
  flyer: FlyingFriend,
  dt: number,
  config: NightFlyerDifficultyConfig,
  clock: number,
  lit: boolean,
  rand: () => number = Math.random,
): { justFound: boolean } {
  fadeTrail(flyer, dt);

  if (flyer.found) {
    return { justFound: false };
  }

  // Enforce non-stop flying when resting is disabled
  if (!config.canRest) {
    if (flyer.state === 'resting') {
      flyer.state = 'flying';
      const dir = pickUnitVector(rand);
      flyer.vx = dir.vx;
      flyer.vy = dir.vy;
    }
    flyer.stateTimer = Infinity;
  } else {
    flyer.stateTimer -= dt;
    if (flyer.stateTimer <= 0) {
      if (flyer.state === 'flying') {
        flyer.state = 'resting';
        flyer.stateTimer = randRange(config.restMinSec, config.restMaxSec, rand);
      } else if (lit && flyer.dwell > 0.06) {
        // Hold briefly so a child nearly done catching a resting creature is rewarded
        flyer.stateTimer = 0.15;
      } else {
        flyer.state = 'flying';
        const dir = pickUnitVector(rand);
        flyer.vx = dir.vx;
        flyer.vy = dir.vy;
        flyer.stateTimer = randRange(config.flyMinSec, config.flyMaxSec, rand);
      }
    }
  }

  if (flyer.state === 'flying') {
    // Gently curve velocity direction via 2D rotation
    const turn = Math.sin(clock * flyer.wobbleFreq + flyer.phase) * 0.95 * dt;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    let nvx = flyer.vx * cos - flyer.vy * sin;
    let nvy = flyer.vx * sin + flyer.vy * cos;
    const len = Math.hypot(nvx, nvy);
    if (len > 0.0001) {
      nvx /= len;
      nvy /= len;
    } else {
      const dir = pickUnitVector(rand);
      nvx = dir.vx;
      nvy = dir.vy;
    }

    const moveSpeed = config.speed * (lit ? config.litSpeedFactor : 1);
    let nx = flyer.nx + nvx * moveSpeed * dt;
    let ny = flyer.ny + nvy * moveSpeed * dt;

    if (nx < FLYER_BOUNDS.minX) {
      nx = FLYER_BOUNDS.minX;
      nvx = Math.abs(nvx);
    } else if (nx > FLYER_BOUNDS.maxX) {
      nx = FLYER_BOUNDS.maxX;
      nvx = -Math.abs(nvx);
    }

    if (ny < FLYER_BOUNDS.minY) {
      ny = FLYER_BOUNDS.minY;
      nvy = Math.abs(nvy);
    } else if (ny > FLYER_BOUNDS.maxY) {
      ny = FLYER_BOUNDS.maxY;
      nvy = -Math.abs(nvy);
    }

    flyer.vx = nvx;
    flyer.vy = nvy;
    flyer.nx = nx;
    flyer.ny = ny;

    flyer.trailTimer -= dt;
    if (flyer.trailTimer <= 0) {
      flyer.trailTimer = 0.09;
      flyer.trail.push({ nx, ny, life: 1 });
      if (flyer.trail.length > 5) {
        flyer.trail.shift();
      }
    }
  }

  if (lit) {
    flyer.dwell += dt;
    if (flyer.dwell >= config.dwellSeconds) {
      flyer.found = true;
      flyer.foundAt = clock;
      flyer.dwell = config.dwellSeconds;
      return { justFound: true };
    }
  } else {
    flyer.dwell = Math.max(0, flyer.dwell - dt * config.dwellDecayPerSec);
  }

  return { justFound: false };
}

export const NightFlyersGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '1p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const [packId, setPackId] = useState<FlyerPackId>('mix');
  const [difficulty, setDifficulty] = useState<NightFlyerDifficulty>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const packRef = useRef<FlyerPackId>(packId);
  packRef.current = packId;
  const difficultyRef = useRef<NightFlyerDifficulty>(difficulty);
  difficultyRef.current = difficulty;

  const flyersRef = useRef<FlyingFriend[]>(createFlyers('mix', 2));
  const particlesRef = useRef<Particle[]>([]);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const resetRound = useCallback((nextPack: FlyerPackId, nextDiff: NightFlyerDifficulty) => {
    setPackId(nextPack);
    packRef.current = nextPack;
    setDifficulty(nextDiff);
    difficultyRef.current = nextDiff;
    flyersRef.current = createFlyers(nextPack, nextDiff);
    particlesRef.current = [];
    finishedRef.current = false;
    setDone(null);
  }, []);

  const handlePackChange = useCallback(
    (nextId: string) => {
      resetRound(nextId as FlyerPackId, difficultyRef.current);
    },
    [resetRound],
  );

  const handleDifficultyChange = useCallback((nextDiff: NightFlyerDifficulty) => {
    setDifficulty(nextDiff);
    difficultyRef.current = nextDiff;
    reconcileFlyersForDifficulty(flyersRef.current, nextDiff);
  }, []);

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const pack = FLYER_PACKS.find((p) => p.id === packRef.current) ?? FLYER_PACKS[0];
      const cfg = NIGHT_FLYER_DIFFICULTIES[difficultyRef.current];
      const beamRadius = Math.max(76, Math.min(w, h) * cfg.beamRadiusFactor);
      const size = Math.max(54, Math.min(w, h) * 0.14);

      const beams: { x: number; y: number }[] = [];
      for (const hd of t.hands) beams.push({ x: hd.x, y: hd.y });
      for (const pt of t.pointers) beams.push({ x: pt.x, y: pt.y });

      const flyers = flyersRef.current;
      let foundCount = 0;

      for (const fl of flyers) {
        const fx = fl.nx * w;
        const fy = fl.ny * h;
        const lit = !fl.found && beams.some((b) => Math.hypot(b.x - fx, b.y - fy) < beamRadius * 0.92);
        const { justFound } = stepFlyer(fl, dt, cfg, clock, lit);
        if (justFound) {
          playSfx(() => {
            playSuccessChime();
            playBlowSparkle(0.5);
          });
          burst(particlesRef.current, fl.nx * w, fl.ny * h, 20, CONFETTI_COLORS, 215);
        }
        if (fl.found) foundCount++;
      }

      // Draw creatures beneath the cozy twilight veil
      for (const fl of flyers) {
        const fx = fl.nx * w;
        const fy = fl.ny * h;
        const bob = fl.found
          ? Math.sin((clock - fl.foundAt) * 5) * 6
          : fl.state === 'flying'
            ? Math.sin(clock * 6.5 + fl.phase) * 4
            : 0;
        const tilt = fl.found
          ? Math.sin((clock - fl.foundAt) * 3.5) * 0.1
          : fl.state === 'flying'
            ? Math.max(-0.28, Math.min(0.28, fl.vx * 0.25))
            : 0;
        drawEmoji(ctx, fl.emoji, fx, fy + bob, fl.found ? size * 1.15 : size, tilt, fl.found ? 1 : 0.96);
      }

      // Offscreen twilight mask with radial spotlight cutouts
      let mask = maskCanvasRef.current;
      if (!mask) {
        mask = document.createElement('canvas');
        maskCanvasRef.current = mask;
      }
      if (mask.width !== w || mask.height !== h) {
        mask.width = w;
        mask.height = h;
      }
      const mctx = mask.getContext('2d');
      if (mctx) {
        mctx.globalCompositeOperation = 'source-over';
        mctx.clearRect(0, 0, w, h);
        mctx.fillStyle = pack.veil;
        mctx.fillRect(0, 0, w, h);

        mctx.globalCompositeOperation = 'destination-out';
        for (const b of beams) {
          const g = mctx.createRadialGradient(b.x, b.y, beamRadius * 0.25, b.x, b.y, beamRadius);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(b.x, b.y, beamRadius, 0, Math.PI * 2);
          mctx.fill();
        }
        for (const fl of flyers) {
          if (!fl.found) continue;
          const fx = fl.nx * w;
          const fy = fl.ny * h;
          const r = size * 1.05;
          const g = mctx.createRadialGradient(fx, fy, r * 0.25, fx, fy, r);
          g.addColorStop(0, 'rgba(0,0,0,0.92)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(fx, fy, r, 0, Math.PI * 2);
          mctx.fill();
        }
        ctx.drawImage(mask, 0, 0);
      }

      // Faint twinkling stars over the twilight veil
      for (const st of STARS) {
        const alpha = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(clock * 2.2 + st.p));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(st.nx * w, st.ny * h, st.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Soft warm beam rims
      for (const b of beams) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253,224,71,0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, beamRadius * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Over-veil clues for unfound flyers
      for (const fl of flyers) {
        if (fl.found) continue;
        const fx = fl.nx * w;
        const fy = fl.ny * h;

        // Subtle wing-sparkle trail while flying
        if (fl.state === 'flying') {
          for (const dot of fl.trail) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, dot.life * 0.55);
            ctx.fillStyle = pack.sparkleColor;
            ctx.beginPath();
            ctx.arc(dot.nx * w, dot.ny * h, 2 + dot.life * 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else {
          // Soft moonbeam dotted ring + sleepy icon when resting
          const pulse = 0.35 + 0.25 * Math.sin(clock * 3.4 + fl.phase);
          ctx.save();
          ctx.strokeStyle = `rgba(254,240,138,${pulse.toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.arc(fx, fy, size * 0.46, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          drawEmoji(ctx, '💤', fx + size * 0.36, fy - size * 0.34, Math.max(18, size * 0.32), 0, 0.8, false);
        }

        // Blinking peek eyes so toddlers can track silhouettes in the dark
        const blink = Math.sin(clock * 3.1 + fl.phase) > -0.78;
        if (blink) {
          ctx.save();
          ctx.fillStyle = 'rgba(254,240,138,0.68)';
          ctx.beginPath();
          ctx.arc(fx - 8, fy, 3.2, 0, Math.PI * 2);
          ctx.arc(fx + 8, fy, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Golden circular catch ring + progress bar while inside beam
        if (fl.dwell > 0.03) {
          const frac = Math.min(1, fl.dwell / cfg.dwellSeconds);
          ctx.save();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(fx, fy, size * 0.56, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          drawProgressBar(ctx, fx - 32, fy + size * 0.62, 64, 9, frac, '#fde047');
        }
      }

      stepParticles(ctx, particlesRef.current, dt);

      // Top HUD: found counter + active difficulty badge
      drawLabel(ctx, `🔦 ${foundCount} / ${flyers.length}`, w * 0.5, 40, 24, '#fef08a');
      drawLabel(ctx, `${cfg.emoji} ${tUi(cfg.labelKey, t.lang)}`, w * 0.5, 68, 16, '#e0e7ff', 0.92);

      if (beams.length === 0) {
        drawLabel(ctx, tUi('nightFlyersHint', t.lang), w * 0.5, h - 38, 18, '#fef9c3', 0.9);
      }

      if (foundCount >= flyers.length && !finishedRef.current) {
        finishedRef.current = true;
        playSfx(() => playPop(5));
        setDone({ title: tUi('nightFlyersDoneTitle', t.lang) });
      }
    },
    [],
  );

  return (
    <TwinShell
      mode="hands"
      singlePlayer={mode === '1p'}
      hideCheck
      hideCursors
      mascot={mascot}
      paused={paused}
      introClip="nightflyers_intro"
      options={
        <EmojiPicker
          items={FLYER_PACKS.map((p) => ({ id: p.id, emoji: p.emoji }))}
          value={packId}
          onChange={handlePackChange}
        />
      }
      speedLevel={difficulty}
      onSpeedChange={handleDifficultyChange}
      onRestart={() => resetRound(packRef.current, difficultyRef.current)}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
