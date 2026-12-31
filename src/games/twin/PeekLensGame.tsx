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

export type PeekThemeId = 'gifts' | 'trees' | 'chests' | 'clouds';
export type PeekLensDifficulty = 1 | 2 | 3;

export interface PeekThemeDef {
  id: PeekThemeId;
  emoji: string;
  containerEmoji: string;
  backdropVeil: string;
  xrayInner: string;
  xrayOuter: string;
  friends: string[];
}

export const PEEK_THEMES: PeekThemeDef[] = [
  {
    id: 'gifts',
    emoji: '🎁',
    containerEmoji: '🎁',
    backdropVeil: 'rgba(88, 28, 135, 0.56)',
    xrayInner: 'rgba(254, 249, 195, 0.96)',
    xrayOuter: 'rgba(56, 189, 248, 0.85)',
    friends: ['🧸', '🐶', '🐱', '🐰', '🦄', '🦖'],
  },
  {
    id: 'trees',
    emoji: '🌳',
    containerEmoji: '🌳',
    backdropVeil: 'rgba(6, 78, 59, 0.58)',
    xrayInner: 'rgba(254, 243, 199, 0.95)',
    xrayOuter: 'rgba(52, 211, 153, 0.85)',
    friends: ['🦉', '🐿️', '🦊', '🐼', '🐨', '🦝'],
  },
  {
    id: 'chests',
    emoji: '💎',
    containerEmoji: '🧳',
    backdropVeil: 'rgba(15, 23, 66, 0.62)',
    xrayInner: 'rgba(254, 249, 195, 0.96)',
    xrayOuter: 'rgba(129, 140, 248, 0.88)',
    friends: ['👑', '🐙', '🧜', '🦀', '🐢', '🌟'],
  },
  {
    id: 'clouds',
    emoji: '☁️',
    containerEmoji: '☁️',
    backdropVeil: 'rgba(12, 74, 110, 0.52)',
    xrayInner: 'rgba(255, 255, 255, 0.96)',
    xrayOuter: 'rgba(244, 114, 182, 0.78)',
    friends: ['🌈', '🚀', '🦋', '🐥', '🦄', '🎈'],
  },
];

export const PEEK_SPOTS = [
  { nx: 0.16, ny: 0.34 },
  { nx: 0.39, ny: 0.32 },
  { nx: 0.61, ny: 0.34 },
  { nx: 0.84, ny: 0.32 },
  { nx: 0.16, ny: 0.68 },
  { nx: 0.39, ny: 0.7 },
  { nx: 0.61, ny: 0.68 },
  { nx: 0.84, ny: 0.7 },
] as const;

export interface PeekLensDifficultyConfig {
  level: PeekLensDifficulty;
  emoji: string;
  labelKey: UiTextKey;
  canSneak: boolean;
  stayMinSec: number;
  stayMaxSec: number;
  sneakSpeed: number;
  lensRadiusFactor: number;
  dwellSeconds: number;
  dwellDecayPerSec: number;
}

export const PEEK_LENS_DIFFICULTIES: Record<PeekLensDifficulty, PeekLensDifficultyConfig> = {
  1: {
    level: 1,
    emoji: '🐌',
    labelKey: 'peekLensDiff1',
    canSneak: false,
    stayMinSec: 999,
    stayMaxSec: 999,
    sneakSpeed: 0,
    lensRadiusFactor: 0.24,
    dwellSeconds: 0.42,
    dwellDecayPerSec: 0.22,
  },
  2: {
    level: 2,
    emoji: '🐢',
    labelKey: 'peekLensDiff2',
    canSneak: true,
    stayMinSec: 3.0,
    stayMaxSec: 4.5,
    sneakSpeed: 0.24,
    lensRadiusFactor: 0.215,
    dwellSeconds: 0.48,
    dwellDecayPerSec: 0.3,
  },
  3: {
    level: 3,
    emoji: '🐥',
    labelKey: 'peekLensDiff3',
    canSneak: true,
    stayMinSec: 1.3,
    stayMaxSec: 2.2,
    sneakSpeed: 0.36,
    lensRadiusFactor: 0.195,
    dwellSeconds: 0.54,
    dwellDecayPerSec: 0.36,
  },
};

export interface PawPrintDot {
  nx: number;
  ny: number;
  life: number;
}

export interface PeekFriend {
  id: number;
  emoji: string;
  spotIndex: number;
  targetSpotIndex: number;
  nx: number;
  ny: number;
  state: 'hidden' | 'sneaking' | 'found';
  stayTimer: number;
  dwell: number;
  foundAt: number;
  phase: number;
  paws: PawPrintDot[];
  pawTimer: number;
}

function randRange(min: number, max: number, rand: () => number): number {
  return min + (max - min) * rand();
}

export function createPeekFriends(
  themeId: PeekThemeId,
  difficulty: PeekLensDifficulty,
  rand: () => number = Math.random,
): PeekFriend[] {
  const theme = PEEK_THEMES.find((t) => t.id === themeId) ?? PEEK_THEMES[0];
  const cfg = PEEK_LENS_DIFFICULTIES[difficulty];

  const spotIndices = PEEK_SPOTS.map((_, idx) => idx);
  for (let i = spotIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spotIndices[i], spotIndices[j]] = [spotIndices[j], spotIndices[i]];
  }

  return theme.friends.map((emoji, id) => {
    const spotIndex = spotIndices[id];
    const spot = PEEK_SPOTS[spotIndex];
    const stagger = 0.45 + ((id * 0.19) % 0.65);
    return {
      id,
      emoji,
      spotIndex,
      targetSpotIndex: spotIndex,
      nx: spot.nx,
      ny: spot.ny,
      state: 'hidden',
      stayTimer: cfg.canSneak
        ? Math.max(cfg.stayMinSec * 0.55, randRange(cfg.stayMinSec, cfg.stayMaxSec, rand) * stagger)
        : Infinity,
      dwell: 0,
      foundAt: 0,
      phase: id * 1.15 + rand() * 0.8,
      paws: [],
      pawTimer: 0,
    };
  });
}

export function reconcilePeekFriendsForDifficulty(
  friends: PeekFriend[],
  difficulty: PeekLensDifficulty,
  rand: () => number = Math.random,
): void {
  const cfg = PEEK_LENS_DIFFICULTIES[difficulty];
  friends.forEach((f, idx) => {
    if (f.state === 'found') return;
    if (!cfg.canSneak) {
      const targetSpot = PEEK_SPOTS[f.targetSpotIndex] ?? PEEK_SPOTS[f.spotIndex];
      f.spotIndex = f.targetSpotIndex;
      f.nx = targetSpot.nx;
      f.ny = targetSpot.ny;
      f.state = 'hidden';
      f.stayTimer = Infinity;
      return;
    }
    if (!Number.isFinite(f.stayTimer) || f.stayTimer > cfg.stayMaxSec || f.stayTimer <= 0) {
      const stagger = 0.45 + ((idx * 0.18) % 0.6);
      f.stayTimer = Math.max(
        cfg.stayMinSec * 0.45,
        randRange(cfg.stayMinSec, cfg.stayMaxSec, rand) * stagger,
      );
    }
  });
}

export function stepPeekFriends(
  friends: PeekFriend[],
  dt: number,
  cfg: PeekLensDifficultyConfig,
  clock: number,
  litIds: Set<number>,
  rand: () => number = Math.random,
): number[] {
  const justFoundIds: number[] = [];

  for (const f of friends) {
    // Fade paw print clues regardless of state
    for (let i = f.paws.length - 1; i >= 0; i--) {
      f.paws[i].life -= dt * 0.85;
      if (f.paws[i].life <= 0) f.paws.splice(i, 1);
    }
  }

  for (const f of friends) {
    if (f.state === 'found') continue;

    const isLit = litIds.has(f.id);

    if (!cfg.canSneak) {
      if (f.state === 'sneaking') {
        const dest = PEEK_SPOTS[f.targetSpotIndex];
        f.spotIndex = f.targetSpotIndex;
        f.nx = dest.nx;
        f.ny = dest.ny;
        f.state = 'hidden';
      }
      f.stayTimer = Infinity;
    } else if (f.state === 'hidden') {
      f.stayTimer -= dt;
      if (f.stayTimer <= 0) {
        if (isLit && f.dwell > 0.08) {
          // Hold politely inside container while toddler is actively revealing it
          f.stayTimer = 0.2;
        } else {
          // Find currently free spots not occupied or targeted by any other friend
          const reserved = new Set<number>();
          for (const other of friends) {
            if (other.id === f.id) continue;
            reserved.add(other.spotIndex);
            reserved.add(other.targetSpotIndex);
          }
          const openSpots = PEEK_SPOTS.map((_, idx) => idx).filter(
            (idx) => !reserved.has(idx) && idx !== f.spotIndex,
          );
          if (openSpots.length > 0) {
            const pick = openSpots[Math.floor(rand() * openSpots.length)];
            f.targetSpotIndex = pick;
            f.state = 'sneaking';
            f.pawTimer = 0;
          } else {
            f.stayTimer = randRange(cfg.stayMinSec, cfg.stayMaxSec, rand);
          }
        }
      }
    } else if (f.state === 'sneaking') {
      const dest = PEEK_SPOTS[f.targetSpotIndex];
      const dx = dest.nx - f.nx;
      const dy = dest.ny - f.ny;
      const dist = Math.hypot(dx, dy);
      const stepDist = cfg.sneakSpeed * dt;
      if (dist <= stepDist) {
        f.nx = dest.nx;
        f.ny = dest.ny;
        f.spotIndex = f.targetSpotIndex;
        f.state = 'hidden';
        f.stayTimer = randRange(cfg.stayMinSec, cfg.stayMaxSec, rand);
      } else {
        f.nx += (dx / dist) * stepDist;
        f.ny += (dy / dist) * stepDist;
        f.pawTimer -= dt;
        if (f.pawTimer <= 0) {
          f.pawTimer = 0.14;
          f.paws.push({ nx: f.nx, ny: f.ny, life: 1 });
          if (f.paws.length > 6) f.paws.shift();
        }
      }
    }

    // Update reveal dwell progress
    if (isLit) {
      f.dwell += dt;
      if (f.dwell >= cfg.dwellSeconds) {
        f.state = 'found';
        f.foundAt = clock;
        f.dwell = cfg.dwellSeconds;
        // Snap onto target spot neatly if caught mid-sneak
        const dest = PEEK_SPOTS[f.targetSpotIndex];
        f.spotIndex = f.targetSpotIndex;
        f.nx = dest.nx;
        f.ny = dest.ny;
        justFoundIds.push(f.id);
      }
    } else {
      f.dwell = Math.max(0, f.dwell - dt * cfg.dwellDecayPerSec);
    }
  }

  return justFoundIds;
}

export const PeekLensGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '1p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const [themeId, setThemeId] = useState<PeekThemeId>('gifts');
  const [difficulty, setDifficulty] = useState<PeekLensDifficulty>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const themeRef = useRef<PeekThemeId>(themeId);
  themeRef.current = themeId;
  const diffRef = useRef<PeekLensDifficulty>(difficulty);
  diffRef.current = difficulty;

  const friendsRef = useRef<PeekFriend[]>(createPeekFriends('gifts', 2));
  const particlesRef = useRef<Particle[]>([]);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const resetRound = useCallback((nextTheme: PeekThemeId, nextDiff: PeekLensDifficulty) => {
    setThemeId(nextTheme);
    themeRef.current = nextTheme;
    setDifficulty(nextDiff);
    diffRef.current = nextDiff;
    friendsRef.current = createPeekFriends(nextTheme, nextDiff);
    particlesRef.current = [];
    finishedRef.current = false;
    setDone(null);
  }, []);

  const handleDifficultyChange = useCallback((nextDiff: PeekLensDifficulty) => {
    setDifficulty(nextDiff);
    diffRef.current = nextDiff;
    reconcilePeekFriendsForDifficulty(friendsRef.current, nextDiff);
  }, []);

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const theme = PEEK_THEMES.find((p) => p.id === themeRef.current) ?? PEEK_THEMES[0];
      const cfg = PEEK_LENS_DIFFICULTIES[diffRef.current];
      const lensR = Math.max(72, Math.min(w, h) * cfg.lensRadiusFactor);
      const itemSize = Math.max(52, Math.min(w, h) * 0.13);

      const lenses: { x: number; y: number }[] = [];
      for (const hd of t.hands) lenses.push({ x: hd.x, y: hd.y });
      for (const pt of t.pointers) lenses.push({ x: pt.x, y: pt.y });

      const friends = friendsRef.current;
      const litIds = new Set<number>();
      for (const f of friends) {
        if (f.state === 'found') continue;
        const fx = f.nx * w;
        const fy = f.ny * h;
        if (lenses.some((l) => Math.hypot(l.x - fx, l.y - fy) < lensR * 0.92)) {
          litIds.add(f.id);
        }
      }

      const newlyFound = stepPeekFriends(friends, dt, cfg, clock, litIds);
      for (const id of newlyFound) {
        const f = friends.find((item) => item.id === id);
        if (f) {
          playSfx(() => {
            playSuccessChime();
            playBlowSparkle(0.55);
          });
          burst(particlesRef.current, f.nx * w, f.ny * h, 22, CONFETTI_COLORS, 220);
        }
      }

      // Soft cozy backdrop veil over camera
      ctx.save();
      ctx.fillStyle = theme.backdropVeil;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      const occupiedHiddenSpots = new Set(
        friends.filter((f) => f.state === 'hidden').map((f) => f.spotIndex),
      );
      const foundBySpot = new Map<number, PeekFriend>();
      for (const f of friends) {
        if (f.state === 'found') foundBySpot.set(f.spotIndex, f);
      }

      // Outer world: draw closed hiding containers (subtle wiggle if someone hides inside)
      PEEK_SPOTS.forEach((spot, idx) => {
        const sx = spot.nx * w;
        const sy = spot.ny * h;
        const foundFriend = foundBySpot.get(idx);
        if (foundFriend) {
          const glowR = itemSize * 0.72;
          const g = ctx.createRadialGradient(sx, sy, glowR * 0.1, sx, sy, glowR);
          g.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
          g.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
          ctx.fill();
          const bounce = Math.sin((clock - foundFriend.foundAt) * 5) * 6;
          drawEmoji(ctx, foundFriend.emoji, sx, sy + bounce, itemSize * 1.15, 0, 1);
          return;
        }

        const isOccupied = occupiedHiddenSpots.has(idx);
        const wiggle = isOccupied ? Math.sin(clock * 4.5 + idx * 1.7) * 0.08 : 0;
        drawEmoji(ctx, theme.containerEmoji, sx, sy, itemSize * 1.05, wiggle, isOccupied ? 0.96 : 0.65);
      });

      // Subtle paw-print clue trail outside lens when friends sneak between spots
      for (const f of friends) {
        for (const p of f.paws) {
          drawEmoji(ctx, '🐾', p.nx * w, p.ny * h, Math.max(16, itemSize * 0.28), 0, p.life * 0.7, false);
        }
      }

      // Dual-world X-ray clipping lenses
      for (const l of lenses) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(l.x, l.y, lensR, 0, Math.PI * 2);
        ctx.clip();

        // Luminous X-ray glass gradient inside lens
        const g = ctx.createRadialGradient(l.x, l.y, lensR * 0.12, l.x, l.y, lensR);
        g.addColorStop(0, theme.xrayInner);
        g.addColorStop(1, theme.xrayOuter);
        ctx.fillStyle = g;
        ctx.fillRect(l.x - lensR, l.y - lensR, lensR * 2, lensR * 2);

        // Faint dashed outlines of hiding spots inside X-ray world
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        for (const spot of PEEK_SPOTS) {
          ctx.beginPath();
          ctx.arc(spot.nx * w, spot.ny * h, itemSize * 0.45, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Reveal full-color hidden & sneaking friends inside the X-ray lens!
        for (const f of friends) {
          const fx = f.nx * w;
          const fy = f.ny * h;
          const bob = f.state === 'sneaking' ? Math.sin(clock * 14 + f.phase) * 4 : Math.sin(clock * 3.8 + f.phase) * 3;
          drawEmoji(ctx, f.emoji, fx, fy + bob, itemSize * 1.12, 0, 1);
        }
        ctx.restore();

        // Ornate magnifying lens rim & handle
        const handleAngle = Math.PI * 0.25;
        ctx.save();
        ctx.strokeStyle = '#7c3aed';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(l.x + Math.cos(handleAngle) * lensR, l.y + Math.sin(handleAngle) * lensR);
        ctx.lineTo(
          l.x + Math.cos(handleAngle) * (lensR + 40),
          l.y + Math.sin(handleAngle) * (lensR + 40),
        );
        ctx.stroke();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(l.x, l.y, lensR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(l.x, l.y, lensR * 0.88, Math.PI * 1.08, Math.PI * 1.42);
        ctx.stroke();
        ctx.restore();
      }

      // Golden reveal progress arc & bar on unfound friends currently being scanned
      for (const f of friends) {
        if (f.state === 'found' || f.dwell <= 0.03) continue;
        const fx = f.nx * w;
        const fy = f.ny * h;
        const frac = Math.min(1, f.dwell / cfg.dwellSeconds);
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(fx, fy, itemSize * 0.58, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawProgressBar(ctx, fx - 32, fy + itemSize * 0.64, 64, 9, frac, '#fde047');
      }

      stepParticles(ctx, particlesRef.current, dt);

      const foundCount = friends.filter((f) => f.state === 'found').length;
      drawLabel(ctx, `🪄 ${foundCount} / ${friends.length}`, w * 0.5, 40, 24, '#fef08a');
      drawLabel(ctx, `${cfg.emoji} ${tUi(cfg.labelKey, t.lang)}`, w * 0.5, 68, 16, '#e0e7ff', 0.94);

      if (lenses.length === 0) {
        drawLabel(ctx, tUi('peekLensHint', t.lang), w * 0.5, h - 38, 18, '#fef9c3', 0.92);
      }

      if (foundCount >= friends.length && !finishedRef.current) {
        finishedRef.current = true;
        playSfx(() => playPop(5));
        setDone({ title: tUi('peekLensDoneTitle', t.lang) });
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
      introClip="peeklens_intro"
      options={
        <EmojiPicker
          items={PEEK_THEMES.map((p) => ({ id: p.id, emoji: p.emoji }))}
          value={themeId}
          onChange={(id) => resetRound(id as PeekThemeId, diffRef.current)}
        />
      }
      speedLevel={difficulty}
      onSpeedChange={handleDifficultyChange}
      onRestart={() => resetRound(themeRef.current, diffRef.current)}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
