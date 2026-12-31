import React, { useCallback, useRef, useState } from 'react';
import { UiTextKey, tUi } from '../../i18n/translations';
import {
  playBalloonBoing,
  playBlowSparkle,
  playFanfare,
  playFrogSlurp,
  playPop,
  playSuccessChime,
} from '../../audio/sfx';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
  Side,
  TwinCtx,
  TwinFace,
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  playSfx,
  stepParticles,
} from './twinKit';

interface Props extends TwinGameProps {
  mode?: '1p' | '2p';
}

export type ArMaskId = 'dragon' | 'lion' | 'frog' | 'bunny' | 'glasses' | 'crown';
export type ArMaskDifficulty = 1 | 2 | 3;
export type MagicTriggerKind = 'mouth' | 'blink' | 'pucker' | 'tilt';

export interface ArMaskPackDef {
  id: ArMaskId;
  emoji: string;
  accentColor: string;
}

export const AR_MASK_PACKS: ArMaskPackDef[] = [
  { id: 'dragon', emoji: '🐉', accentColor: '#22c55e' },
  { id: 'lion', emoji: '🦁', accentColor: '#f59e0b' },
  { id: 'frog', emoji: '🐸', accentColor: '#4ade80' },
  { id: 'bunny', emoji: '🐰', accentColor: '#f472b6' },
  { id: 'glasses', emoji: '🥸', accentColor: '#a855f7' },
  { id: 'crown', emoji: '👑', accentColor: '#facc15' },
];

export interface ArMaskDifficultyConfig {
  level: ArMaskDifficulty;
  emoji: string;
  labelKey: UiTextKey;
  mouthOpen: number;
  blink: number;
  pucker: number;
  tilt: number;
  cooldownSec: number;
  confettiCount: number;
}

export const AR_MASK_DIFFICULTIES: Record<ArMaskDifficulty, ArMaskDifficultyConfig> = {
  1: {
    level: 1,
    emoji: '🐌',
    labelKey: 'arMasksDiff1',
    mouthOpen: 0.28,
    blink: 0.34,
    pucker: 0.3,
    tilt: 0.18,
    cooldownSec: 0.65,
    confettiCount: 16,
  },
  2: {
    level: 2,
    emoji: '🐢',
    labelKey: 'arMasksDiff2',
    mouthOpen: 0.36,
    blink: 0.42,
    pucker: 0.38,
    tilt: 0.24,
    cooldownSec: 0.75,
    confettiCount: 20,
  },
  3: {
    level: 3,
    emoji: '🐥',
    labelKey: 'arMasksDiff3',
    mouthOpen: 0.46,
    blink: 0.5,
    pucker: 0.46,
    tilt: 0.3,
    cooldownSec: 0.8,
    confettiCount: 28,
  },
};

export interface FaceTriggerTracker {
  cooldowns: Record<MagicTriggerKind, number>;
  armed: Record<MagicTriggerKind, boolean>;
}

export function createFaceTriggerTracker(): FaceTriggerTracker {
  return {
    cooldowns: { mouth: 0, blink: 0, pucker: 0, tilt: 0 },
    armed: { mouth: true, blink: true, pucker: true, tilt: true },
  };
}

export function evaluateFaceMagicTriggers(
  face: Pick<TwinFace, 'mouthOpen' | 'blink' | 'pucker' | 'tilt'>,
  tracker: FaceTriggerTracker,
  cfg: ArMaskDifficultyConfig,
  dt: number,
): MagicTriggerKind[] {
  const safeDt = Math.max(0, dt);
  const fired: MagicTriggerKind[] = [];
  const checks: { kind: MagicTriggerKind; value: number; threshold: number }[] = [
    { kind: 'mouth', value: face.mouthOpen, threshold: cfg.mouthOpen },
    { kind: 'blink', value: face.blink, threshold: cfg.blink },
    { kind: 'pucker', value: face.pucker, threshold: cfg.pucker },
    { kind: 'tilt', value: Math.abs(face.tilt), threshold: cfg.tilt },
  ];

  for (const { kind, value, threshold } of checks) {
    tracker.cooldowns[kind] = Math.max(0, tracker.cooldowns[kind] - safeDt);
    // Re-arm once expression relaxes below hysteresis threshold so holds don't spam
    if (!tracker.armed[kind] && value < threshold * 0.75) {
      tracker.armed[kind] = true;
    }
    if (tracker.armed[kind] && tracker.cooldowns[kind] <= 0 && value >= threshold) {
      tracker.armed[kind] = false;
      tracker.cooldowns[kind] = cfg.cooldownSec;
      fired.push(kind);
    }
  }

  return fired;
}

const GOAL = 8;

interface FloatingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: number;
  life: number;
}

interface MouthFx {
  x: number;
  y: number;
  dir: number;
  maskId: ArMaskId;
  life: number;
  maxLife: number;
  size: number;
}

interface RoarRing {
  x: number;
  y: number;
  r: number;
  life: number;
  color: string;
}

interface EyeBurst {
  x: number;
  y: number;
  emoji: string;
  life: number;
}

interface FlopState {
  angle: number;
  vel: number;
}

function drawMaskOverlay(
  ctx: CanvasRenderingContext2D,
  maskId: ArMaskId,
  face: TwinFace,
  flopAngle: number,
  clock: number,
): void {
  const s = face.size;
  const eyeMidX = (face.leftEyeX + face.rightEyeX) / 2;
  const eyeMidY = (face.leftEyeY + face.rightEyeY) / 2;
  const eyeDist = Math.max(s * 0.34, Math.hypot(face.rightEyeX - face.leftEyeX, face.rightEyeY - face.leftEyeY));

  ctx.save();
  ctx.translate(face.foreheadX, face.foreheadY);
  ctx.rotate(face.tilt);

  if (maskId === 'bunny') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * s * 0.24, -s * 0.06);
      ctx.rotate(dir * 0.18 + flopAngle * 0.9);
      ctx.fillStyle = '#fdf2f8';
      ctx.strokeStyle = '#db2777';
      ctx.lineWidth = Math.max(3, s * 0.03);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.38, s * 0.14, s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.36, s * 0.075, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (maskId === 'dragon') {
    // Cute baby dragon horns & spiky crest
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * s * 0.26, -s * 0.02);
      ctx.rotate(dir * 0.28 + flopAngle * 0.6);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = Math.max(2.5, s * 0.025);
      ctx.beginPath();
      ctx.moveTo(-s * 0.11, 0);
      ctx.lineTo(dir * s * 0.08, -s * 0.38);
      ctx.lineTo(s * 0.11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = Math.max(2.5, s * 0.025);
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.02);
    ctx.lineTo(0, -s * 0.28);
    ctx.lineTo(s * 0.12, -s * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (maskId === 'lion') {
    // Fluffy golden mane petals framing forehead & cheeks
    const petals = 12;
    ctx.save();
    ctx.translate(0, s * 0.42);
    ctx.rotate(flopAngle * 0.3);
    for (let i = 0; i < petals; i++) {
      const a = (Math.PI * 2 * i) / petals + Math.sin(clock * 2.5 + i) * 0.04;
      const mx = Math.cos(a) * s * 0.62;
      const my = Math.sin(a) * s * 0.62;
      ctx.fillStyle = i % 2 === 0 ? '#f59e0b' : '#fbbf24';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(mx, my, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    // Little lion ears on top
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dir * s * 0.32, -s * 0.06, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (maskId === 'frog') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * s * 0.28, -s * 0.04);
      ctx.rotate(flopAngle * 0.5);
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = Math.max(3, s * 0.025);
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -s * 0.09, s * 0.125, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(dir * -s * 0.02, -s * 0.09, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (maskId === 'crown') {
    ctx.save();
    ctx.translate(0, -s * 0.06);
    ctx.rotate(flopAngle * 0.55);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(3, s * 0.025);
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, 0);
    ctx.lineTo(-s * 0.42, -s * 0.34);
    ctx.lineTo(-s * 0.16, -s * 0.18);
    ctx.lineTo(0, -s * 0.44);
    ctx.lineTo(s * 0.16, -s * 0.18);
    ctx.lineTo(s * 0.42, -s * 0.34);
    ctx.lineTo(s * 0.36, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gems
    const gems = [
      { gx: -s * 0.2, col: '#ec4899' },
      { gx: 0, col: '#38bdf8' },
      { gx: s * 0.2, col: '#a855f7' },
    ];
    for (const g of gems) {
      ctx.fillStyle = g.col;
      ctx.beginPath();
      ctx.arc(g.gx, -s * 0.11, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // Eye-anchored goofy glasses & mustache
  if (maskId === 'glasses') {
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    ctx.strokeStyle = '#7e22ce';
    ctx.fillStyle = 'rgba(167, 139, 250, 0.22)';
    ctx.lineWidth = Math.max(4, s * 0.04);
    const lensR = eyeDist * 0.38;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(dir * eyeDist * 0.48, 0, lensR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(dir * eyeDist * 0.48 - lensR * 0.32, -lensR * 0.32, lensR * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(167, 139, 250, 0.22)';
    }
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.1, 0);
    ctx.lineTo(eyeDist * 0.1, 0);
    ctx.stroke();
    ctx.restore();

    // Silly curly mustache above mouth
    ctx.save();
    ctx.translate(face.mouthX, face.mouthY - s * 0.12);
    ctx.rotate(face.tilt);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-s * 0.22, -s * 0.14, -s * 0.36, s * 0.04);
    ctx.quadraticCurveTo(-s * 0.16, s * 0.1, 0, s * 0.02);
    ctx.quadraticCurveTo(s * 0.16, s * 0.1, s * 0.36, s * 0.04);
    ctx.quadraticCurveTo(s * 0.22, -s * 0.14, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  // Cute rosy nose for bunny/frog
  if (maskId === 'bunny') {
    ctx.save();
    ctx.fillStyle = '#f472b6';
    ctx.strokeStyle = '#be185d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(face.x, face.y, s * 0.08, s * 0.055, face.tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export const ArMasksGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '1p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const [maskId, setMaskId] = useState<ArMaskId>('dragon');
  const [difficulty, setDifficulty] = useState<ArMaskDifficulty>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const maskRef = useRef<ArMaskId>(maskId);
  maskRef.current = maskId;
  const diffRef = useRef<ArMaskDifficulty>(difficulty);
  diffRef.current = difficulty;

  const trackersRef = useRef<Record<Side, FaceTriggerTracker>>({
    L: createFaceTriggerTracker(),
    R: createFaceTriggerTracker(),
  });
  const flopsRef = useRef<Record<Side, FlopState>>({
    L: { angle: 0, vel: 0 },
    R: { angle: 0, vel: 0 },
  });
  const bubblesRef = useRef<FloatingBubble[]>([]);
  const mouthFxRef = useRef<MouthFx[]>([]);
  const roarRingsRef = useRef<RoarRing[]>([]);
  const eyeBurstsRef = useRef<EyeBurst[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const pointerCooldownRef = useRef<Map<number, number>>(new Map());
  const magicCountRef = useRef(0);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const resetRound = useCallback((nextMask: ArMaskId) => {
    setMaskId(nextMask);
    maskRef.current = nextMask;
    trackersRef.current = {
      L: createFaceTriggerTracker(),
      R: createFaceTriggerTracker(),
    };
    bubblesRef.current = [];
    mouthFxRef.current = [];
    roarRingsRef.current = [];
    eyeBurstsRef.current = [];
    particlesRef.current = [];
    magicCountRef.current = 0;
    finishedRef.current = false;
    setDone(null);
  }, []);

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const activeMask = maskRef.current;
      const cfg = AR_MASK_DIFFICULTIES[diffRef.current];

      // Update pointer tap cooldowns & allow popping bubbles or spawning tap sparkles
      for (const [id, cd] of pointerCooldownRef.current.entries()) {
        const nextCd = cd - dt;
        if (nextCd <= 0) pointerCooldownRef.current.delete(id);
        else pointerCooldownRef.current.set(id, nextCd);
      }

      for (const pt of t.pointers) {
        let popped = false;
        for (let i = bubblesRef.current.length - 1; i >= 0; i--) {
          const b = bubblesRef.current[i];
          if (Math.hypot(pt.x - b.x, pt.y - b.y) < b.r + 22) {
            bubblesRef.current.splice(i, 1);
            burst(particlesRef.current, b.x, b.y, 12, ['#a5f3fc', '#f472b6', '#fde047', '#ffffff'], 160);
            playSfx(() => playPop(3));
            popped = true;
            break;
          }
        }
        if (!popped && !pointerCooldownRef.current.has(pt.id)) {
          pointerCooldownRef.current.set(pt.id, 0.45);
          burst(particlesRef.current, pt.x, pt.y, 10, CONFETTI_COLORS, 130);
          playSfx(() => playBlowSparkle(0.45));
        }
      }

      // Draw live masks & evaluate expression magic triggers per detected face
      for (const face of t.faces) {
        const flop = flopsRef.current[face.side];
        const targetFlop = -face.tilt * 0.9;
        const springK = 22;
        const damping = 5.5;
        flop.vel += ((targetFlop - flop.angle) * springK - flop.vel * damping) * dt;
        flop.angle += flop.vel * dt;

        drawMaskOverlay(ctx, activeMask, face, flop.angle, clock);

        if (finishedRef.current) continue;
        const triggers = evaluateFaceMagicTriggers(face, trackersRef.current[face.side], cfg, dt);
        for (const kind of triggers) {
          magicCountRef.current += 1;

          if (kind === 'mouth') {
            mouthFxRef.current.push({
              x: face.mouthX,
              y: face.mouthY,
              dir: face.side === 'L' ? 1 : face.side === 'R' ? -1 : 1,
              maskId: activeMask,
              life: 0.72,
              maxLife: 0.72,
              size: face.size,
            });
            if (activeMask === 'lion') {
              roarRingsRef.current.push({ x: face.mouthX, y: face.mouthY, r: face.size * 0.16, life: 0.85, color: '#fde047' });
              roarRingsRef.current.push({ x: face.mouthX, y: face.mouthY, r: face.size * 0.08, life: 0.75, color: '#fb923c' });
            }
            burst(particlesRef.current, face.mouthX, face.mouthY, cfg.confettiCount, CONFETTI_COLORS, 220);
            playSfx(() => (activeMask === 'frog' ? playFrogSlurp() : playBlowSparkle(0.85)));
          } else if (kind === 'blink') {
            const sym = activeMask === 'bunny' ? '💖' : '⭐';
            eyeBurstsRef.current.push({ x: face.leftEyeX, y: face.leftEyeY, emoji: sym, life: 0.7 });
            eyeBurstsRef.current.push({ x: face.rightEyeX, y: face.rightEyeY, emoji: sym, life: 0.7 });
            burst(particlesRef.current, face.leftEyeX, face.leftEyeY, 10, ['#fde047', '#f472b6', '#ffffff'], 150);
            burst(particlesRef.current, face.rightEyeX, face.rightEyeY, 10, ['#fde047', '#67e8f9', '#ffffff'], 150);
            playSfx(() => playSuccessChime());
          } else if (kind === 'pucker') {
            for (let i = 0; i < 3; i++) {
              bubblesRef.current.push({
                x: face.mouthX + (i - 1) * 14,
                y: face.mouthY - 8,
                vx: (i - 1) * (32 + Math.random() * 24),
                vy: -(75 + Math.random() * 55),
                r: 18 + Math.random() * 14,
                hue: (clock * 120 + i * 75) % 360,
                life: 3.4,
              });
            }
            if (bubblesRef.current.length > 24) {
              bubblesRef.current.splice(0, bubblesRef.current.length - 24);
            }
            playSfx(() => playPop(2));
          } else if (kind === 'tilt') {
            flop.vel += (face.tilt >= 0 ? -1 : 1) * 5.2;
            burst(particlesRef.current, face.foreheadX, face.foreheadY, cfg.confettiCount, CONFETTI_COLORS, 210);
            playSfx(() => playBalloonBoing(2));
          }
        }
      }

      // Render mouth magic effects (dragon rainbow fire, frog tongue, sparkle cone)
      for (let i = mouthFxRef.current.length - 1; i >= 0; i--) {
        const fx = mouthFxRef.current[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          mouthFxRef.current.splice(i, 1);
          continue;
        }
        const prog = 1 - fx.life / fx.maxLife;
        if (fx.maskId === 'frog') {
          const ext = Math.sin(prog * Math.PI) * fx.size * 1.1;
          ctx.save();
          ctx.strokeStyle = '#ec4899';
          ctx.lineWidth = Math.max(10, fx.size * 0.14);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(fx.x, fx.y);
          ctx.lineTo(fx.x, fx.y + ext);
          ctx.stroke();
          ctx.fillStyle = '#f472b6';
          ctx.beginPath();
          ctx.arc(fx.x, fx.y + ext, Math.max(9, fx.size * 0.11), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (fx.maskId === 'dragon') {
          const cols = ['#ef4444', '#f97316', '#fde047', '#4ade80', '#38bdf8'];
          const reach = fx.size * (0.55 + prog * 1.1);
          ctx.save();
          ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
          cols.forEach((c, idx) => {
            ctx.fillStyle = c;
            ctx.beginPath();
            ctx.arc(
              fx.x + Math.sin(prog * 10 + idx) * (10 + idx * 6),
              fx.y + reach * (0.28 + idx * 0.16),
              Math.max(8, fx.size * (0.14 + idx * 0.04) * (1 - prog * 0.35)),
              0,
              Math.PI * 2,
            );
            ctx.fill();
          });
          ctx.restore();
        } else {
          drawEmoji(ctx, '✨', fx.x, fx.y + prog * fx.size * 0.45, fx.size * (0.35 + prog * 0.35), prog * 2, fx.life / fx.maxLife);
        }
      }

      // Render lion roar shockwaves
      for (let i = roarRingsRef.current.length - 1; i >= 0; i--) {
        const ring = roarRingsRef.current[i];
        ring.life -= dt;
        ring.r += dt * 210;
        if (ring.life <= 0) {
          roarRingsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, ring.life);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Render blinking eye bursts
      for (let i = eyeBurstsRef.current.length - 1; i >= 0; i--) {
        const eb = eyeBurstsRef.current[i];
        eb.life -= dt;
        if (eb.life <= 0) {
          eyeBurstsRef.current.splice(i, 1);
          continue;
        }
        const frac = 1 - eb.life / 0.7;
        drawEmoji(ctx, eb.emoji, eb.x, eb.y - frac * 34, 30 + frac * 22, 0, Math.min(1, eb.life * 2));
      }

      // Render floating cheek-puff bubbles
      for (let i = bubblesRef.current.length - 1; i >= 0; i--) {
        const b = bubblesRef.current[i];
        b.life -= dt;
        b.x += (b.vx + Math.sin(clock * 3.5 + i) * 20) * dt;
        b.y += b.vy * dt;
        if (b.life <= 0 || b.y < -b.r * 2) {
          bubblesRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, b.life);
        ctx.fillStyle = `hsla(${b.hue}, 90%, 78%, 0.34)`;
        ctx.strokeStyle = `hsla(${b.hue}, 90%, 62%, 0.9)`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      stepParticles(ctx, particlesRef.current, dt);

      const shownCount = Math.min(magicCountRef.current, GOAL);
      drawLabel(ctx, `✨ ${shownCount} / ${GOAL}`, w * 0.5, 40, 24, '#fef08a');
      drawLabel(ctx, `${cfg.emoji} ${tUi(cfg.labelKey, t.lang)}`, w * 0.5, 68, 16, '#f5d0fe', 0.94);

      if (t.faces.length === 0) {
        drawLabel(ctx, tUi('arMasksHint', t.lang), w * 0.5, h - 38, 18, '#fef9c3', 0.92);
      }

      if (magicCountRef.current >= GOAL && !finishedRef.current) {
        finishedRef.current = true;
        playSfx(() => playFanfare());
        setDone({ title: tUi('arMasksDoneTitle', t.lang) });
      }
    },
    [],
  );

  return (
    <TwinShell
      mode="faces"
      singlePlayer={mode === '1p'}
      hideCheck
      hideCursors
      mascot={mascot}
      paused={paused}
      introClip="armasks_intro"
      options={
        <EmojiPicker
          items={AR_MASK_PACKS.map((p) => ({ id: p.id, emoji: p.emoji }))}
          value={maskId}
          onChange={(id) => resetRound(id as ArMaskId)}
        />
      }
      speedLevel={difficulty}
      onSpeedChange={setDifficulty}
      onRestart={() => resetRound(maskRef.current)}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
