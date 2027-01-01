import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { UiTextKey, tUi } from '../../i18n/translations';
import { isAudioMuted, isVoiceAudioPlaying, playRandomPraise } from '../../audio/audioManager';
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
  Particle,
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

export type ArMaskId =
  | 'dragon'
  | 'lion'
  | 'frog'
  | 'bunny'
  | 'glasses'
  | 'crown'
  | 'unicorn'
  | 'panda'
  | 'dino'
  | 'cat'
  | 'shark'
  | 'robot';

export type ArMaskDifficulty = 1 | 2 | 3;
export type MagicTriggerKind = 'mouth' | 'blink' | 'pucker' | 'tilt';
export type MaskTeamMode = 'same' | 'mix';
export type MaskPlayMode = 'endless' | 'mission';

export const MAX_MASK_FACES = 4;
export const MASK_ENDLESS_MILESTONE = 15;
export const MASK_MISSION_SOLO = 16;
export const MASK_MISSION_GROUP = 24;

export function getMaskMissionGoal(mode: '1p' | '2p'): number {
  return mode === '1p' ? MASK_MISSION_SOLO : MASK_MISSION_GROUP;
}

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
  { id: 'unicorn', emoji: '🦄', accentColor: '#ec4899' },
  { id: 'panda', emoji: '🐼', accentColor: '#64748b' },
  { id: 'dino', emoji: '🦖', accentColor: '#10b981' },
  { id: 'cat', emoji: '🐱', accentColor: '#fb923c' },
  { id: 'shark', emoji: '🦈', accentColor: '#0ea5e9' },
  { id: 'robot', emoji: '🤖', accentColor: '#6366f1' },
];

export function cycleMaskId(current: ArMaskId): ArMaskId {
  const idx = AR_MASK_PACKS.findIndex((p) => p.id === current);
  if (idx < 0) return AR_MASK_PACKS[0].id;
  return AR_MASK_PACKS[(idx + 1) % AR_MASK_PACKS.length].id;
}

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
    cooldownSec: 0.9,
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
    cooldownSec: 1.05,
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
    cooldownSec: 1.15,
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

interface FlopState {
  angle: number;
  vel: number;
}

export interface MaskFaceSlot {
  slotId: number;
  x: number;
  y: number;
  lastSeen: number;
  maskId: ArMaskId;
  tracker: FaceTriggerTracker;
  flop: FlopState;
  flash: number;
}

export function assignMixMasks(
  slots: MaskFaceSlot[],
  baseMask: ArMaskId,
  rand: () => number = Math.random,
): void {
  if (slots.length === 0) return;
  const ordered = [...slots].sort((a, b) => a.slotId - b.slotId);
  ordered[0].maskId = baseMask;
  const used = new Set<ArMaskId>([baseMask]);

  for (let i = 1; i < ordered.length; i++) {
    const unused = AR_MASK_PACKS.map((p) => p.id).filter((id) => !used.has(id));
    const pool = unused.length > 0 ? unused : AR_MASK_PACKS.map((p) => p.id);
    const pick = pool[Math.floor(rand() * pool.length) % pool.length];
    ordered[i].maskId = pick;
    used.add(pick);
  }
}

export function matchMaskFacesToSlots(
  faces: TwinFace[],
  slots: MaskFaceSlot[],
  clock: number,
  defaultMask: ArMaskId,
  teamMode: MaskTeamMode,
): { face: TwinFace; slot: MaskFaceSlot }[] {
  for (let i = slots.length - 1; i >= 0; i--) {
    if (clock - slots[i].lastSeen > 2.5) {
      slots.splice(i, 1);
    }
  }

  const pairs: { fi: number; si: number; dist: number }[] = [];
  for (let fi = 0; fi < faces.length; fi++) {
    const f = faces[fi];
    const maxDist = Math.max(f.size * 2.2, 220);
    for (let si = 0; si < slots.length; si++) {
      const s = slots[si];
      const d = Math.hypot(f.x - s.x, f.y - s.y);
      if (d <= maxDist) pairs.push({ fi, si, dist: d });
    }
  }
  pairs.sort((a, b) => a.dist - b.dist);

  const usedFaces = new Set<number>();
  const usedSlots = new Set<number>();
  const matched: { face: TwinFace; slot: MaskFaceSlot }[] = [];

  for (const { fi, si } of pairs) {
    if (usedFaces.has(fi) || usedSlots.has(si)) continue;
    usedFaces.add(fi);
    usedSlots.add(si);
    const face = faces[fi];
    const slot = slots[si];
    slot.x = face.x;
    slot.y = face.y;
    slot.lastSeen = clock;
    if (teamMode === 'same') slot.maskId = defaultMask;
    matched.push({ face, slot });
  }

  for (let fi = 0; fi < faces.length; fi++) {
    if (usedFaces.has(fi)) continue;
    const face = faces[fi];
    const takenIds = new Set(slots.map((s) => s.slotId));
    let slotId = 0;
    while (takenIds.has(slotId)) slotId++;

    let assignedMask = defaultMask;
    if (teamMode === 'mix') {
      const worn = new Set(slots.map((s) => s.maskId));
      if (worn.has(assignedMask)) {
        const nextUnused = AR_MASK_PACKS.find((p) => !worn.has(p.id));
        assignedMask = nextUnused ? nextUnused.id : cycleMaskId(defaultMask);
      }
    }

    const newSlot: MaskFaceSlot = {
      slotId,
      x: face.x,
      y: face.y,
      lastSeen: clock,
      maskId: assignedMask,
      tracker: createFaceTriggerTracker(),
      flop: { angle: 0, vel: 0 },
      flash: 0,
    };
    slots.push(newSlot);
    matched.push({ face, slot: newSlot });
  }

  matched.sort((a, b) => a.slot.slotId - b.slot.slotId);
  return matched;
}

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

function drawMaskOverlay(
  ctx: CanvasRenderingContext2D,
  maskId: ArMaskId,
  face: TwinFace,
  flopAngle: number,
  clock: number,
  flash: number,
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
  } else if (maskId === 'unicorn') {
    // Pastel ears + spiraling rainbow horn
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * s * 0.3, -s * 0.02);
      ctx.rotate(dir * 0.25 + flopAngle * 0.6);
      ctx.fillStyle = '#fdf4ff';
      ctx.strokeStyle = '#db2777';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, 0);
      ctx.lineTo(0, -s * 0.32);
      ctx.lineTo(s * 0.12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.rotate(flopAngle * 0.4);
    ctx.fillStyle = flash > 0 ? '#fef08a' : '#facc15';
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.06);
    ctx.lineTo(0, -s * 0.68);
    ctx.lineTo(s * 0.12, -s * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pastel flower headband
    const flowers = ['#f472b6', '#38bdf8', '#fde047'];
    flowers.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc((idx - 1) * s * 0.2, -s * 0.04, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (maskId === 'panda') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * s * 0.34, -s * 0.05);
      ctx.rotate(flopAngle * 0.5);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(0, -s * 0.08, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (maskId === 'dino') {
    const spikes = [-0.28, -0.1, 0.08, 0.26];
    ctx.save();
    ctx.rotate(flopAngle * 0.4);
    spikes.forEach((ox, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#10b981' : '#facc15';
      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo((ox - 0.11) * s, -s * 0.02);
      ctx.lineTo(ox * s, -s * (0.34 + (idx === 1 || idx === 2 ? 0.1 : 0)));
      ctx.lineTo((ox + 0.11) * s, -s * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  } else if (maskId === 'cat') {
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * s * 0.3, -s * 0.02);
      ctx.rotate(dir * 0.2 + flopAngle * 0.7);
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#c2410c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, 0);
      ctx.lineTo(0, -s * 0.34);
      ctx.lineTo(s * 0.16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.beginPath();
      ctx.moveTo(-s * 0.09, -s * 0.03);
      ctx.lineTo(0, -s * 0.22);
      ctx.lineTo(s * 0.09, -s * 0.03);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (maskId === 'shark') {
    ctx.save();
    ctx.rotate(flopAngle * 0.55);
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, 0);
    ctx.quadraticCurveTo(-s * 0.06, -s * 0.52, s * 0.18, -s * 0.54);
    ctx.quadraticCurveTo(s * 0.1, -s * 0.2, s * 0.2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (maskId === 'robot') {
    ctx.save();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.06);
    ctx.lineTo(flopAngle * 42, -s * 0.44);
    ctx.stroke();
    ctx.fillStyle = flash > 0 ? '#fde047' : '#ef4444';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(flopAngle * 42, -s * 0.46, Math.max(8, s * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.roundRect(-s * 0.44, -s * 0.14, s * 0.88, s * 0.13, s * 0.05);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Eye-anchored accessories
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
  } else if (maskId === 'panda') {
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * eyeDist * 0.48, 0, eyeDist * 0.34, eyeDist * 0.26, dir * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (maskId === 'robot') {
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    ctx.fillStyle = flash > 0 ? 'rgba(250, 204, 21, 0.45)' : 'rgba(56, 189, 248, 0.36)';
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = Math.max(3.5, s * 0.036);
    ctx.beginPath();
    ctx.roundRect(-eyeDist * 0.92, -eyeDist * 0.28, eyeDist * 1.84, eyeDist * 0.56, eyeDist * 0.18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Cute rosy nose & whiskers
  if (maskId === 'bunny' || maskId === 'cat' || maskId === 'panda') {
    ctx.save();
    ctx.translate(face.x, face.y);
    ctx.rotate(face.tilt);
    ctx.fillStyle = maskId === 'panda' ? '#0f172a' : '#f472b6';
    ctx.strokeStyle = maskId === 'panda' ? '#334155' : '#be185d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.08, s * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (maskId === 'cat') {
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * s * 0.16, 0);
        ctx.lineTo(dir * s * 0.44, -s * 0.06);
        ctx.moveTo(dir * s * 0.16, s * 0.06);
        ctx.lineTo(dir * s * 0.44, s * 0.1);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

export const ArMasksGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '2p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang } = useLanguage();
  const [maskId, setMaskId] = useState<ArMaskId>('dragon');
  const [teamMode, setTeamMode] = useState<MaskTeamMode>('same');
  const [playMode, setPlayMode] = useState<MaskPlayMode>('endless');
  const [difficulty, setDifficulty] = useState<ArMaskDifficulty>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const effectiveTeamMode: MaskTeamMode = mode === '1p' ? 'same' : teamMode;

  const maskRef = useRef<ArMaskId>(maskId);
  maskRef.current = maskId;
  const teamModeRef = useRef<MaskTeamMode>(effectiveTeamMode);
  teamModeRef.current = effectiveTeamMode;
  const playModeRef = useRef<MaskPlayMode>(playMode);
  playModeRef.current = playMode;
  const modeRef = useRef<'1p' | '2p'>(mode);
  modeRef.current = mode;
  const diffRef = useRef<ArMaskDifficulty>(difficulty);
  diffRef.current = difficulty;
  const onEarnStarRef = useRef(onEarnStar);
  onEarnStarRef.current = onEarnStar;

  const slotsRef = useRef<MaskFaceSlot[]>([]);
  const selectedSlotIdxRef = useRef(0);
  const bubblesRef = useRef<FloatingBubble[]>([]);
  const mouthFxRef = useRef<MouthFx[]>([]);
  const roarRingsRef = useRef<RoarRing[]>([]);
  const eyeBurstsRef = useRef<EyeBurst[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const pointerCooldownRef = useRef<Map<number, number>>(new Map());
  const magicCountRef = useRef(0);
  const nextMilestoneRef = useRef(MASK_ENDLESS_MILESTONE);
  const milestoneBannerRef = useRef<{ text: string; until: number } | null>(null);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const handlePickMask = useCallback((nextMask: ArMaskId) => {
    setMaskId(nextMask);
    maskRef.current = nextMask;

    if (teamModeRef.current === 'mix' && slotsRef.current.length > 0) {
      const ordered = [...slotsRef.current].sort((a, b) => a.slotId - b.slotId);
      const target = ordered[selectedSlotIdxRef.current % ordered.length];
      target.maskId = nextMask;
      target.flash = 0.65;
      burst(particlesRef.current, target.x, target.y, 14, CONFETTI_COLORS, 180);
      selectedSlotIdxRef.current = (selectedSlotIdxRef.current + 1) % ordered.length;
    } else {
      for (const s of slotsRef.current) {
        s.maskId = nextMask;
        s.flash = 0.65;
      }
    }
  }, []);

  const handleTeamModeChange = useCallback((nextTeam: MaskTeamMode) => {
    if (nextTeam === teamModeRef.current) return;
    playSfx(() => playPop(2));
    setTeamMode(nextTeam);
    teamModeRef.current = nextTeam;
    selectedSlotIdxRef.current = 0;

    if (nextTeam === 'mix') {
      assignMixMasks(slotsRef.current, maskRef.current);
    } else {
      for (const s of slotsRef.current) s.maskId = maskRef.current;
    }
  }, []);

  const handleShuffleMix = useCallback(() => {
    playSfx(() => playPop(3));
    const shuffled = [...AR_MASK_PACKS.map((p) => p.id)].sort(() => Math.random() - 0.5);
    let leadMask = shuffled[0];

    if (slotsRef.current.length > 0) {
      const ordered = [...slotsRef.current].sort((a, b) => a.slotId - b.slotId);
      ordered.forEach((slot, i) => {
        slot.maskId = shuffled[i % shuffled.length];
        slot.flash = 0.7;
        burst(particlesRef.current, slot.x, slot.y, 14, CONFETTI_COLORS, 190);
      });
      leadMask = ordered[0].maskId;
    } else if (leadMask === maskRef.current) {
      leadMask = shuffled[1];
    }

    setMaskId(leadMask);
    maskRef.current = leadMask;
  }, []);

  const handlePlayModeChange = useCallback((nextPlay: MaskPlayMode) => {
    if (nextPlay === playModeRef.current) return;
    playSfx(() => playPop(2));
    setPlayMode(nextPlay);
    playModeRef.current = nextPlay;
    finishedRef.current = false;
    milestoneBannerRef.current = null;
    setDone(null);

    if (nextPlay === 'mission' && magicCountRef.current >= getMaskMissionGoal(modeRef.current)) {
      magicCountRef.current = 0;
    } else if (nextPlay === 'endless') {
      nextMilestoneRef.current =
        (Math.floor(magicCountRef.current / MASK_ENDLESS_MILESTONE) + 1) * MASK_ENDLESS_MILESTONE;
    }
  }, []);

  const handleRestart = useCallback(() => {
    for (const s of slotsRef.current) {
      s.tracker = createFaceTriggerTracker();
      s.flash = 0;
    }
    bubblesRef.current = [];
    mouthFxRef.current = [];
    roarRingsRef.current = [];
    eyeBurstsRef.current = [];
    particlesRef.current = [];
    magicCountRef.current = 0;
    nextMilestoneRef.current = MASK_ENDLESS_MILESTONE;
    milestoneBannerRef.current = null;
    finishedRef.current = false;
    setDone(null);
  }, []);

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const cfg = AR_MASK_DIFFICULTIES[diffRef.current];
      const currentTeamMode = teamModeRef.current;
      const currentPlayMode = playModeRef.current;
      const missionGoal = getMaskMissionGoal(modeRef.current);

      const matched = matchMaskFacesToSlots(
        t.faces,
        slotsRef.current,
        clock,
        maskRef.current,
        currentTeamMode,
      );

      const checkProgress = () => {
        if (currentPlayMode === 'endless') {
          if (magicCountRef.current >= nextMilestoneRef.current) {
            nextMilestoneRef.current += MASK_ENDLESS_MILESTONE;
            onEarnStarRef.current();
            playSfx(() => playFanfare());
            if (!isAudioMuted() && !isVoiceAudioPlaying()) {
              void playRandomPraise(t.lang);
            }
            burst(particlesRef.current, w * 0.25, h * 0.28, 20, CONFETTI_COLORS, 240);
            burst(particlesRef.current, w * 0.5, h * 0.25, 24, CONFETTI_COLORS, 260);
            burst(particlesRef.current, w * 0.75, h * 0.28, 20, CONFETTI_COLORS, 240);
            milestoneBannerRef.current = {
              text: `🎉 ${tUi('twinMilestoneCheer', t.lang)} ⭐`,
              until: clock + 2.6,
            };
          }
        } else if (magicCountRef.current >= missionGoal && !finishedRef.current) {
          finishedRef.current = true;
          playSfx(() => playFanfare());
          setDone({
            title: tUi(modeRef.current === '2p' ? 'arMasksDoneTitle4P' : 'arMasksDoneTitle', t.lang),
          });
        }
      };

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
        if (popped || pointerCooldownRef.current.has(pt.id)) continue;

        if (currentTeamMode === 'mix') {
          const hitFace = matched.find(
            (m) => Math.hypot(m.face.x - pt.x, m.face.y - pt.y) < m.face.size * 0.72,
          );
          if (hitFace) {
            pointerCooldownRef.current.set(pt.id, 0.35);
            const nextMask = cycleMaskId(hitFace.slot.maskId);
            hitFace.slot.maskId = nextMask;
            hitFace.slot.flash = 0.7;
            setMaskId(nextMask);
            maskRef.current = nextMask;
            burst(particlesRef.current, hitFace.face.x, hitFace.face.y, 16, CONFETTI_COLORS, 200);
            playSfx(() => playPop(3));
            continue;
          }
        }

        pointerCooldownRef.current.set(pt.id, 0.45);
        burst(particlesRef.current, pt.x, pt.y, 10, CONFETTI_COLORS, 130);
        playSfx(() => playBlowSparkle(0.45));
      }

      // Draw live masks & evaluate expression magic triggers per tracked face slot
      for (const { face, slot } of matched) {
        slot.flash = Math.max(0, slot.flash - dt);
        const targetFlop = -face.tilt * 0.9;
        slot.flop.vel += ((targetFlop - slot.flop.angle) * 22 - slot.flop.vel * 5.5) * dt;
        slot.flop.angle += slot.flop.vel * dt;

        drawMaskOverlay(ctx, slot.maskId, face, slot.flop.angle, clock, slot.flash);

        if (finishedRef.current) continue;
        const triggers = evaluateFaceMagicTriggers(face, slot.tracker, cfg, dt);
        for (const kind of triggers) {
          slot.flash = 0.65;
          magicCountRef.current += 1;

          if (kind === 'mouth') {
            mouthFxRef.current.push({
              x: face.mouthX,
              y: face.mouthY,
              dir: face.side === 'L' ? 1 : -1,
              maskId: slot.maskId,
              life: 0.72,
              maxLife: 0.72,
              size: face.size,
            });
            if (slot.maskId === 'lion' || slot.maskId === 'dino' || slot.maskId === 'shark') {
              roarRingsRef.current.push({ x: face.mouthX, y: face.mouthY, r: face.size * 0.16, life: 0.85, color: '#fde047' });
              roarRingsRef.current.push({ x: face.mouthX, y: face.mouthY, r: face.size * 0.08, life: 0.75, color: '#fb923c' });
            }
            burst(particlesRef.current, face.mouthX, face.mouthY, cfg.confettiCount, CONFETTI_COLORS, 220);
            playSfx(() => (slot.maskId === 'frog' ? playFrogSlurp() : playBlowSparkle(0.85)));
          } else if (kind === 'blink') {
            const sym =
              slot.maskId === 'bunny' || slot.maskId === 'cat'
                ? '💖'
                : slot.maskId === 'unicorn'
                  ? '🌈'
                  : slot.maskId === 'robot'
                    ? '⚡'
                    : '⭐';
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
            slot.flop.vel += (face.tilt >= 0 ? -1 : 1) * 5.2;
            burst(particlesRef.current, face.foreheadX, face.foreheadY, cfg.confettiCount, CONFETTI_COLORS, 210);
            playSfx(() => playBalloonBoing(2));
          }
          checkProgress();
        }
      }

      // Render mouth magic effects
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
        } else if (fx.maskId === 'dragon' || fx.maskId === 'unicorn') {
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
          const sym = fx.maskId === 'shark' ? '🫧' : fx.maskId === 'robot' ? '⚡' : '✨';
          drawEmoji(ctx, sym, fx.x, fx.y + prog * fx.size * 0.45, fx.size * (0.35 + prog * 0.35), prog * 2, fx.life / fx.maxLife);
        }
      }

      // Render roar shockwaves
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

      const labelCount =
        currentPlayMode === 'endless'
          ? `✨ ${magicCountRef.current}`
          : `✨ ${Math.min(magicCountRef.current, missionGoal)} / ${missionGoal}`;
      drawLabel(ctx, labelCount, w * 0.5, 40, 24, '#fef08a');
      const playerSuffix =
        modeRef.current === '2p' && matched.length > 0 ? ` · 👥 ${matched.length}` : '';
      drawLabel(ctx, `${cfg.emoji} ${tUi(cfg.labelKey, t.lang)}${playerSuffix}`, w * 0.5, 68, 16, '#f5d0fe', 0.94);

      const banner = milestoneBannerRef.current;
      if (banner) {
        if (clock >= banner.until) {
          milestoneBannerRef.current = null;
        } else {
          const remain = banner.until - clock;
          const alpha = remain < 0.5 ? remain / 0.5 : 1;
          ctx.save();
          ctx.globalAlpha = alpha;
          const bw = Math.min(w * 0.82, 400);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(w * 0.5 - bw / 2, h * 0.16, bw, 52, 26);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          drawLabel(ctx, banner.text, w * 0.5, h * 0.16 + 26, 22, '#78350f', alpha);
        }
      }

      if (t.faces.length === 0) {
        drawLabel(ctx, tUi('arMasksHint', t.lang), w * 0.5, h - 104, 16, '#fef9c3', 0.92);
      } else if (currentTeamMode === 'mix') {
        drawLabel(ctx, tUi('careerMixTapHint', t.lang), w * 0.5, h - 104, 15, '#e0f2fe', 0.9);
      }
    },
    [],
  );

  const topOptions = (
    <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
      <div className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-0.5 border-2 border-emerald-200 shadow-sm">
        <button
          type="button"
          data-testid="ar-playmode-endless"
          aria-pressed={playMode === 'endless'}
          aria-label={tUi('careerPlayEndless', lang)}
          title={tUi('careerPlayEndless', lang)}
          onClick={() => handlePlayModeChange('endless')}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
            playMode === 'endless' ? 'bg-emerald-500 text-white shadow scale-105' : 'bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          ♾️
        </button>
        <button
          type="button"
          data-testid="ar-playmode-mission"
          aria-pressed={playMode === 'mission'}
          aria-label={tUi('careerPlayMission', lang)}
          title={tUi('careerPlayMission', lang)}
          onClick={() => handlePlayModeChange('mission')}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
            playMode === 'mission' ? 'bg-emerald-500 text-white shadow scale-105' : 'bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          🎯
        </button>
      </div>

      {mode === '2p' && (
        <div className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-0.5 border-2 border-fuchsia-200 shadow-sm">
          <button
            type="button"
            data-testid="ar-team-same"
            aria-pressed={effectiveTeamMode === 'same'}
            aria-label={tUi('careerTeamSame', lang)}
            title={tUi('careerTeamSame', lang)}
            onClick={() => handleTeamModeChange('same')}
            className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
              effectiveTeamMode === 'same' ? 'bg-fuchsia-500 text-white shadow scale-105' : 'bg-fuchsia-50 hover:bg-fuchsia-100'
            }`}
          >
            👥
          </button>
          <button
            type="button"
            data-testid="ar-team-mix"
            aria-pressed={effectiveTeamMode === 'mix'}
            aria-label={tUi('careerTeamMix', lang)}
            title={tUi('careerTeamMix', lang)}
            onClick={() => handleTeamModeChange('mix')}
            className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
              effectiveTeamMode === 'mix' ? 'bg-fuchsia-500 text-white shadow scale-105' : 'bg-fuchsia-50 hover:bg-fuchsia-100'
            }`}
          >
            🌈
          </button>
          {effectiveTeamMode === 'mix' && (
            <button
              type="button"
              data-testid="ar-shuffle-btn"
              aria-label={tUi('careerShuffle', lang)}
              title={tUi('careerShuffle', lang)}
              onClick={handleShuffleMix}
              className="kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg bg-amber-100 hover:bg-amber-200 cursor-pointer"
            >
              🎲
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        data-testid="ar-photo-btn"
        aria-label={tUi('careerPhotoBtn', lang)}
        title={tUi('careerPhotoBtn', lang)}
        onClick={() => {
          playSfx(() => playPop(2));
          onOpenPhotoBooth();
        }}
        className="kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-rose-400 hover:bg-rose-300 border-2 border-rose-500 text-base sm:text-lg shadow-sm cursor-pointer"
      >
        📷
      </button>
    </div>
  );

  const maskDock = (
    <div className="absolute bottom-9 sm:bottom-10 inset-x-2 z-10 flex justify-center pointer-events-none">
      <div
        role="group"
        aria-label={tUi('armasks', lang)}
        className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 bg-white/90 backdrop-blur-sm rounded-2xl p-1 sm:p-1.5 border-2 border-purple-200 shadow-lg overflow-x-auto max-w-full"
      >
        {AR_MASK_PACKS.map((p) => {
          const active = maskId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              data-testid={`emoji-pick-${p.id}`}
              onClick={() => {
                playSfx(() => playPop(2));
                handlePickMask(p.id);
              }}
              className={`kid-btn flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl text-xl sm:text-2xl cursor-pointer shrink-0 transition-transform ${
                active ? 'bg-purple-500 text-white shadow scale-105' : 'bg-purple-50/85 hover:bg-purple-100'
              }`}
            >
              {p.emoji}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <TwinShell
      mode="faces"
      singlePlayer
      maxFaces={mode === '1p' ? 1 : MAX_MASK_FACES}
      hideCheck
      hideCursors
      stageOverlay={maskDock}
      mascot={mascot}
      paused={paused}
      introClip="armasks_intro"
      options={topOptions}
      speedLevel={difficulty}
      onSpeedChange={setDifficulty}
      onRestart={handleRestart}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
