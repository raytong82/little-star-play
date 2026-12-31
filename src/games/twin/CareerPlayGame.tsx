import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { UiTextKey, VoiceClipId, tUi } from '../../i18n/translations';
import { isAudioMuted, isVoiceAudioPlaying, playRandomPraise } from '../../audio/audioManager';
import {
  playBalloonBoing,
  playBlowSparkle,
  playFanfare,
  playPop,
  playRinseSplash,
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

export type CareerId =
  | 'doctor'
  | 'firefighter'
  | 'police'
  | 'chef'
  | 'astronaut'
  | 'pilot'
  | 'superhero'
  | 'wizard'
  | 'pirate'
  | 'royal'
  | 'popstar'
  | 'builder'
  | 'diver'
  | 'artist';

export type CareerDifficulty = 1 | 2 | 3;
export type CareerTriggerKind = 'mouth' | 'blink' | 'pucker' | 'tilt';
export type CareerTeamMode = 'same' | 'mix';
export type CareerPlayMode = 'endless' | 'mission';

export const MAX_CAREER_FACES = 4;
export const ENDLESS_MILESTONE_STEP = 15;
export const MISSION_GOAL_SOLO = 20;
export const MISSION_GOAL_GROUP = 28;

export function getCareerMissionGoal(mode: '1p' | '2p'): number {
  return mode === '1p' ? MISSION_GOAL_SOLO : MISSION_GOAL_GROUP;
}

export interface CareerPackDef {
  id: CareerId;
  emoji: string;
  labelKey: UiTextKey;
  voiceClip: VoiceClipId;
  propEmojis: string[];
  doneEmoji: string;
  actionEmoji: string;
  accentColor: string;
}

export const CAREER_PACKS: CareerPackDef[] = [
  {
    id: 'doctor',
    emoji: '🩺',
    labelKey: 'careerDoctor',
    voiceClip: 'career_doctor',
    propEmojis: ['🧸', '🐶', '🐱'],
    doneEmoji: '💖',
    actionEmoji: '💖',
    accentColor: '#14b8a6',
  },
  {
    id: 'firefighter',
    emoji: '🚒',
    labelKey: 'careerFirefighter',
    voiceClip: 'career_firefighter',
    propEmojis: ['🔥', '🔥', '🔥'],
    doneEmoji: '✨',
    actionEmoji: '💦',
    accentColor: '#ef4444',
  },
  {
    id: 'police',
    emoji: '👮',
    labelKey: 'careerPolice',
    voiceClip: 'career_police',
    propEmojis: ['🚗', '🚌', '🚲'],
    doneEmoji: '🌟',
    actionEmoji: '🎵',
    accentColor: '#2563eb',
  },
  {
    id: 'chef',
    emoji: '👩‍🍳',
    labelKey: 'careerChef',
    voiceClip: 'career_chef',
    propEmojis: ['🍲', '🍕', '🎂'],
    doneEmoji: '🧁',
    actionEmoji: '✨',
    accentColor: '#f59e0b',
  },
  {
    id: 'astronaut',
    emoji: '🧑‍🚀',
    labelKey: 'careerAstronaut',
    voiceClip: 'career_astronaut',
    propEmojis: ['🪐', '🌙', '⭐'],
    doneEmoji: '🌟',
    actionEmoji: '🚀',
    accentColor: '#6366f1',
  },
  {
    id: 'pilot',
    emoji: '✈️',
    labelKey: 'careerPilot',
    voiceClip: 'career_pilot',
    propEmojis: ['☁️', '☁️', '☁️'],
    doneEmoji: '🌈',
    actionEmoji: '✈️',
    accentColor: '#0ea5e9',
  },
  {
    id: 'superhero',
    emoji: '🦸',
    labelKey: 'careerSuperhero',
    voiceClip: 'career_superhero',
    propEmojis: ['👾', '☄️', '💥'],
    doneEmoji: '⭐',
    actionEmoji: '⚡',
    accentColor: '#ef4444',
  },
  {
    id: 'wizard',
    emoji: '🧙',
    labelKey: 'careerWizard',
    voiceClip: 'career_wizard',
    propEmojis: ['🎩', '🎃', '🐸'],
    doneEmoji: '🐇',
    actionEmoji: '✨',
    accentColor: '#8b5cf6',
  },
  {
    id: 'pirate',
    emoji: '🏴‍☠️',
    labelKey: 'careerPirate',
    voiceClip: 'career_pirate',
    propEmojis: ['🏝️', '🧰', '🗺️'],
    doneEmoji: '💎',
    actionEmoji: '🫧',
    accentColor: '#0284c7',
  },
  {
    id: 'royal',
    emoji: '👑',
    labelKey: 'careerRoyal',
    voiceClip: 'career_royal',
    propEmojis: ['🦄', '🦋', '🏰'],
    doneEmoji: '🌸',
    actionEmoji: '💖',
    accentColor: '#eab308',
  },
  {
    id: 'popstar',
    emoji: '🎤',
    labelKey: 'careerPopstar',
    voiceClip: 'career_popstar',
    propEmojis: ['🎸', '🥁', '🎹'],
    doneEmoji: '🪩',
    actionEmoji: '🎵',
    accentColor: '#ec4899',
  },
  {
    id: 'builder',
    emoji: '👷',
    labelKey: 'careerBuilder',
    voiceClip: 'career_builder',
    propEmojis: ['🚧', '🪵', '🧱'],
    doneEmoji: '🏠',
    actionEmoji: '🔨',
    accentColor: '#f59e0b',
  },
  {
    id: 'diver',
    emoji: '🤿',
    labelKey: 'careerDiver',
    voiceClip: 'career_diver',
    propEmojis: ['🐠', '🐙', '🦀'],
    doneEmoji: '🐚',
    actionEmoji: '🫧',
    accentColor: '#06b6d4',
  },
  {
    id: 'artist',
    emoji: '🎨',
    labelKey: 'careerArtist',
    voiceClip: 'career_artist',
    propEmojis: ['🖼️', '🤍', '🖍️'],
    doneEmoji: '🌻',
    actionEmoji: '🌈',
    accentColor: '#f43f5e',
  },
];

function getPack(careerId: CareerId): CareerPackDef {
  return CAREER_PACKS.find((p) => p.id === careerId) ?? CAREER_PACKS[0];
}

export function cycleCareerId(current: CareerId): CareerId {
  const idx = CAREER_PACKS.findIndex((p) => p.id === current);
  if (idx < 0) return CAREER_PACKS[0].id;
  return CAREER_PACKS[(idx + 1) % CAREER_PACKS.length].id;
}

export interface CareerDifficultyConfig {
  level: CareerDifficulty;
  emoji: string;
  labelKey: UiTextKey;
  mouthOpen: number;
  blink: number;
  pucker: number;
  tilt: number;
  cooldownSec: number;
  propSpeed: number;
  confettiCount: number;
}

export const CAREER_DIFFICULTIES: Record<CareerDifficulty, CareerDifficultyConfig> = {
  1: {
    level: 1,
    emoji: '🐌',
    labelKey: 'careerPlayDiff1',
    mouthOpen: 0.28,
    blink: 0.34,
    pucker: 0.3,
    tilt: 0.18,
    cooldownSec: 0.95,
    propSpeed: 0.045,
    confettiCount: 16,
  },
  2: {
    level: 2,
    emoji: '🐢',
    labelKey: 'careerPlayDiff2',
    mouthOpen: 0.36,
    blink: 0.42,
    pucker: 0.38,
    tilt: 0.24,
    cooldownSec: 1.1,
    propSpeed: 0.075,
    confettiCount: 20,
  },
  3: {
    level: 3,
    emoji: '🐥',
    labelKey: 'careerPlayDiff3',
    mouthOpen: 0.46,
    blink: 0.5,
    pucker: 0.46,
    tilt: 0.3,
    cooldownSec: 1.2,
    propSpeed: 0.11,
    confettiCount: 26,
  },
};

export interface CareerTriggerTracker {
  cooldowns: Record<CareerTriggerKind, number>;
  armed: Record<CareerTriggerKind, boolean>;
}

export function createCareerTriggerTracker(): CareerTriggerTracker {
  return {
    cooldowns: { mouth: 0, blink: 0, pucker: 0, tilt: 0 },
    armed: { mouth: true, blink: true, pucker: true, tilt: true },
  };
}

export function evaluateCareerTriggers(
  face: Pick<TwinFace, 'mouthOpen' | 'blink' | 'pucker' | 'tilt'>,
  tracker: CareerTriggerTracker,
  cfg: CareerDifficultyConfig,
  dt: number,
): CareerTriggerKind[] {
  const safeDt = Math.max(0, dt);
  const fired: CareerTriggerKind[] = [];
  const checks: { kind: CareerTriggerKind; value: number; threshold: number }[] = [
    { kind: 'mouth', value: face.mouthOpen, threshold: cfg.mouthOpen },
    { kind: 'blink', value: face.blink, threshold: cfg.blink },
    { kind: 'pucker', value: face.pucker, threshold: cfg.pucker },
    { kind: 'tilt', value: Math.abs(face.tilt), threshold: cfg.tilt },
  ];

  for (const { kind, value, threshold } of checks) {
    tracker.cooldowns[kind] = Math.max(0, tracker.cooldowns[kind] - safeDt);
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

export interface CareerFaceSlot {
  slotId: number;
  x: number;
  y: number;
  lastSeen: number;
  careerId: CareerId;
  tracker: CareerTriggerTracker;
  flop: FlopState;
  flash: number;
}

export function assignMixCareers(
  slots: CareerFaceSlot[],
  baseCareer: CareerId,
  rand: () => number = Math.random,
): void {
  if (slots.length === 0) return;
  const ordered = [...slots].sort((a, b) => a.slotId - b.slotId);
  ordered[0].careerId = baseCareer;
  const used = new Set<CareerId>([baseCareer]);

  for (let i = 1; i < ordered.length; i++) {
    const unused = CAREER_PACKS.map((p) => p.id).filter((id) => !used.has(id));
    const pool = unused.length > 0 ? unused : CAREER_PACKS.map((p) => p.id);
    const pick = pool[Math.floor(rand() * pool.length) % pool.length];
    ordered[i].careerId = pick;
    used.add(pick);
  }
}

export function matchFacesToSlots(
  faces: TwinFace[],
  slots: CareerFaceSlot[],
  clock: number,
  defaultCareer: CareerId,
  teamMode: CareerTeamMode,
): { face: TwinFace; slot: CareerFaceSlot }[] {
  // Evict slots that have been out of view for more than 2.5s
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
      if (d <= maxDist) {
        pairs.push({ fi, si, dist: d });
      }
    }
  }
  pairs.sort((a, b) => a.dist - b.dist);

  const usedFaces = new Set<number>();
  const usedSlots = new Set<number>();
  const matched: { face: TwinFace; slot: CareerFaceSlot }[] = [];

  for (const { fi, si } of pairs) {
    if (usedFaces.has(fi) || usedSlots.has(si)) continue;
    usedFaces.add(fi);
    usedSlots.add(si);
    const face = faces[fi];
    const slot = slots[si];
    slot.x = face.x;
    slot.y = face.y;
    slot.lastSeen = clock;
    if (teamMode === 'same') {
      slot.careerId = defaultCareer;
    }
    matched.push({ face, slot });
  }

  for (let fi = 0; fi < faces.length; fi++) {
    if (usedFaces.has(fi)) continue;
    const face = faces[fi];
    const takenIds = new Set(slots.map((s) => s.slotId));
    let slotId = 0;
    while (takenIds.has(slotId)) slotId++;

    let assignedCareer = defaultCareer;
    if (teamMode === 'mix') {
      const wornCareers = new Set(slots.map((s) => s.careerId));
      if (wornCareers.has(assignedCareer)) {
        const nextUnused = CAREER_PACKS.find((p) => !wornCareers.has(p.id));
        assignedCareer = nextUnused ? nextUnused.id : cycleCareerId(defaultCareer);
      }
    }

    const newSlot: CareerFaceSlot = {
      slotId,
      x: face.x,
      y: face.y,
      lastSeen: clock,
      careerId: assignedCareer,
      tracker: createCareerTriggerTracker(),
      flop: { angle: 0, vel: 0 },
      flash: 0,
    };
    slots.push(newSlot);
    matched.push({ face, slot: newSlot });
  }

  matched.sort((a, b) => a.slot.slotId - b.slot.slotId);
  return matched;
}

export const CAREER_PROP_BOUNDS = {
  minX: 0.1,
  maxX: 0.9,
  minY: 0.2,
  maxY: 0.66,
} as const;

const PROP_SLOTS = [
  { nx: 0.14, ny: 0.28 },
  { nx: 0.86, ny: 0.28 },
  { nx: 0.14, ny: 0.58 },
  { nx: 0.86, ny: 0.58 },
];

export interface CareerProp {
  slot: number;
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  emoji: string;
  doneEmoji: string;
  accentColor: string;
  phase: number;
  status: 'active' | 'celebrating';
  celebrateUntil: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pickDir(rand: () => number): { vx: number; vy: number } {
  const angle = rand() * Math.PI * 2;
  return { vx: Math.cos(angle), vy: Math.sin(angle) };
}

function normalizePool(careerOrPool: CareerId | CareerId[]): CareerPackDef[] {
  if (Array.isArray(careerOrPool)) {
    const unique = Array.from(new Set(careerOrPool)).map(getPack);
    return unique.length > 0 ? unique : [CAREER_PACKS[0]];
  }
  return [getPack(careerOrPool)];
}

export function createCareerProps(
  careerOrPool: CareerId | CareerId[],
  rand: () => number = Math.random,
): CareerProp[] {
  const pool = normalizePool(careerOrPool);
  return PROP_SLOTS.map((slot, i) => {
    const pack = pool[i % pool.length];
    const dir = pickDir(rand);
    return {
      slot: i,
      nx: clamp(slot.nx + (rand() - 0.5) * 0.04, CAREER_PROP_BOUNDS.minX, CAREER_PROP_BOUNDS.maxX),
      ny: clamp(slot.ny + (rand() - 0.5) * 0.05, CAREER_PROP_BOUNDS.minY, CAREER_PROP_BOUNDS.maxY),
      vx: dir.vx,
      vy: dir.vy,
      emoji: pack.propEmojis[i % pack.propEmojis.length],
      doneEmoji: pack.doneEmoji,
      accentColor: pack.accentColor,
      phase: i * 1.9 + rand() * 0.7,
      status: 'active',
      celebrateUntil: 0,
    };
  });
}

export function stepCareerProps(
  props: CareerProp[],
  dt: number,
  cfg: CareerDifficultyConfig,
  clock: number,
  careerOrPool: CareerId | CareerId[],
  rand: () => number = Math.random,
): void {
  const pool = normalizePool(careerOrPool);
  for (const p of props) {
    if (p.status === 'celebrating') {
      if (clock >= p.celebrateUntil) {
        const slot = PROP_SLOTS[p.slot % PROP_SLOTS.length];
        const dir = pickDir(rand);
        const pack = pool[(p.slot + Math.floor(clock)) % pool.length];
        p.nx = clamp(slot.nx + (rand() - 0.5) * 0.06, CAREER_PROP_BOUNDS.minX, CAREER_PROP_BOUNDS.maxX);
        p.ny = clamp(slot.ny + (rand() - 0.5) * 0.06, CAREER_PROP_BOUNDS.minY, CAREER_PROP_BOUNDS.maxY);
        p.vx = dir.vx;
        p.vy = dir.vy;
        p.emoji = pack.propEmojis[(p.slot + Math.floor(clock)) % pack.propEmojis.length];
        p.doneEmoji = pack.doneEmoji;
        p.accentColor = pack.accentColor;
        p.status = 'active';
        p.celebrateUntil = 0;
      }
      continue;
    }

    p.nx += p.vx * cfg.propSpeed * dt;
    p.ny += (p.vy * cfg.propSpeed + Math.sin(clock * 2.8 + p.phase) * 0.015) * dt;

    if (p.nx < CAREER_PROP_BOUNDS.minX) {
      p.nx = CAREER_PROP_BOUNDS.minX;
      p.vx = Math.abs(p.vx);
    } else if (p.nx > CAREER_PROP_BOUNDS.maxX) {
      p.nx = CAREER_PROP_BOUNDS.maxX;
      p.vx = -Math.abs(p.vx);
    }
    if (p.ny < CAREER_PROP_BOUNDS.minY) {
      p.ny = CAREER_PROP_BOUNDS.minY;
      p.vy = Math.abs(p.vy);
    } else if (p.ny > CAREER_PROP_BOUNDS.maxY) {
      p.ny = CAREER_PROP_BOUNDS.maxY;
      p.vy = -Math.abs(p.vy);
    }
  }
}

export function helpNearestCareerProp(
  props: CareerProp[],
  originNx: number,
  originNy: number,
  clock: number,
): CareerProp | null {
  let best: CareerProp | null = null;
  let bestDist = Infinity;
  for (const p of props) {
    if (p.status !== 'active') continue;
    const d = Math.hypot(p.nx - originNx, p.ny - originNy);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) return null;
  best.status = 'celebrating';
  best.celebrateUntil = clock + 1.0;
  return best;
}

interface Projectile {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  emoji: string;
  life: number;
  maxLife: number;
  tilt: number;
}

function playCareerSfx(careerId: CareerId): void {
  if (careerId === 'firefighter') {
    playSfx(() => playRinseSplash());
  } else if (careerId === 'chef' || careerId === 'builder') {
    playSfx(() => playPop(4));
  } else if (careerId === 'astronaut' || careerId === 'wizard' || careerId === 'artist') {
    playSfx(() => playBlowSparkle(0.85));
  } else if (careerId === 'pilot' || careerId === 'diver' || careerId === 'pirate') {
    playSfx(() => playBalloonBoing(2));
  } else {
    playSfx(() => playSuccessChime());
  }
}

function drawMiniStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / points - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawCareerCostume(
  ctx: CanvasRenderingContext2D,
  careerId: CareerId,
  face: TwinFace,
  flopAngle: number,
  flash: number,
): void {
  const s = face.size;
  const eyeMidX = (face.leftEyeX + face.rightEyeX) / 2;
  const eyeMidY = (face.leftEyeY + face.rightEyeY) / 2;
  const eyeDist = Math.max(
    s * 0.34,
    Math.hypot(face.rightEyeX - face.leftEyeX, face.rightEyeY - face.leftEyeY),
  );

  // Doctor stethoscope hanging neatly below chin
  if (careerId === 'doctor') {
    const neckY = face.mouthY + s * 0.34;
    ctx.save();
    ctx.translate(face.x, neckY);
    ctx.rotate(face.tilt * 0.35);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = Math.max(4, s * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.22);
    ctx.quadraticCurveTo(-s * 0.28, s * 0.28, 0, s * 0.28);
    ctx.quadraticCurveTo(s * 0.28, s * 0.28, s * 0.34, -s * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, s * 0.28);
    ctx.lineTo(0, s * 0.44);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, s * 0.47, Math.max(8, s * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Superhero fluttering red cape collar below chin with gold clasp
  if (careerId === 'superhero') {
    const neckY = face.mouthY + s * 0.32;
    ctx.save();
    ctx.translate(face.x, neckY);
    ctx.rotate(face.tilt * 0.4 + flopAngle * 0.18);
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-s * 0.56, -s * 0.05);
    ctx.quadraticCurveTo(-s * 0.72, s * 0.35, -s * 0.42, s * 0.42);
    ctx.lineTo(0, s * 0.26);
    ctx.lineTo(s * 0.42, s * 0.42);
    ctx.quadraticCurveTo(s * 0.72, s * 0.35, s * 0.56, -s * 0.05);
    ctx.quadraticCurveTo(0, s * 0.12, -s * 0.56, -s * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold cape clasp
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, s * 0.1, Math.max(8, s * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Royal velvet & gold collar trim below chin
  if (careerId === 'royal') {
    const neckY = face.mouthY + s * 0.36;
    ctx.save();
    ctx.translate(face.x, neckY);
    ctx.rotate(face.tilt * 0.3);
    ctx.fillStyle = '#7e22ce';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(3, s * 0.032);
    ctx.beginPath();
    ctx.moveTo(-s * 0.48, -s * 0.06);
    ctx.quadraticCurveTo(0, s * 0.26, s * 0.48, -s * 0.06);
    ctx.quadraticCurveTo(s * 0.42, s * 0.26, 0, s * 0.32);
    ctx.quadraticCurveTo(-s * 0.42, s * 0.26, -s * 0.48, -s * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(0, s * 0.18, Math.max(6, s * 0.06), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Astronaut translucent glass helmet dome framing the entire head
  if (careerId === 'astronaut') {
    ctx.save();
    ctx.translate(face.x, face.y - s * 0.04);
    ctx.rotate(face.tilt * 0.5);
    const domeR = s * 0.72;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(5, s * 0.055);
    ctx.beginPath();
    ctx.arc(0, 0, domeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(3, s * 0.03);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, domeR * 0.84, Math.PI * 1.1, Math.PI * 1.48);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -domeR);
    ctx.lineTo(flopAngle * 35, -domeR - s * 0.22);
    ctx.stroke();
    ctx.fillStyle = flash > 0 ? '#fde047' : '#f472b6';
    ctx.beginPath();
    ctx.arc(flopAngle * 35, -domeR - s * 0.24, Math.max(6, s * 0.065), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Artist playful paint dabs on cheeks
  if (careerId === 'artist') {
    const cheekY = eyeMidY + s * 0.26;
    ctx.save();
    ctx.translate(eyeMidX, cheekY);
    ctx.rotate(face.tilt);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-eyeDist * 0.62, 0, s * 0.075, s * 0.04, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.beginPath();
    ctx.ellipse(eyeDist * 0.62, s * 0.02, s * 0.07, s * 0.038, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 63, 94, 0.82)';
    ctx.beginPath();
    ctx.arc(eyeDist * 0.56, -s * 0.045, s * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Forehead headgear
  ctx.save();
  ctx.translate(face.foreheadX, face.foreheadY);
  ctx.rotate(face.tilt);

  if (careerId === 'doctor') {
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.roundRect(-s * 0.42, -s * 0.14, s * 0.84, s * 0.12, s * 0.06);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(3, s * 0.025);
    ctx.beginPath();
    ctx.arc(0, -s * 0.16, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(0, -s * 0.16, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(0, -s * 0.16, s * 0.032, 0, Math.PI * 2);
    ctx.fill();
  } else if (careerId === 'firefighter') {
    ctx.save();
    ctx.rotate(flopAngle * 0.35);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = Math.max(3, s * 0.028);
    ctx.beginPath();
    ctx.arc(0, -s * 0.08, s * 0.48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.08, s * 0.58, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash > 0 ? '#fef08a' : '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.42);
    ctx.lineTo(s * 0.15, -s * 0.33);
    ctx.lineTo(s * 0.11, -s * 0.14);
    ctx.lineTo(-s * 0.11, -s * 0.14);
    ctx.lineTo(-s * 0.15, -s * 0.33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (flash > 0) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.beginPath();
      ctx.arc(0, -s * 0.58, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (careerId === 'police') {
    ctx.save();
    ctx.rotate(flopAngle * 0.3);
    ctx.fillStyle = '#1e3a8a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(3, s * 0.025);
    ctx.beginPath();
    ctx.moveTo(-s * 0.48, -s * 0.12);
    ctx.lineTo(-s * 0.56, -s * 0.44);
    ctx.quadraticCurveTo(0, -s * 0.62, s * 0.56, -s * 0.44);
    ctx.lineTo(s * 0.48, -s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.08, s * 0.48, s * 0.09, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -s * 0.32, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (flash > 0) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-s * 0.32, -s * 0.54, s * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(s * 0.32, -s * 0.54, s * 0.085, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (careerId === 'chef') {
    ctx.save();
    ctx.rotate(flopAngle * 0.85);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(2.5, s * 0.025);
    const puffs = [
      { x: -s * 0.28, y: -s * 0.44, r: s * 0.2 },
      { x: 0, y: -s * 0.54, r: s * 0.24 },
      { x: s * 0.28, y: -s * 0.44, r: s * 0.2 },
    ];
    for (const puff of puffs) {
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillRect(-s * 0.36, -s * 0.4, s * 0.72, s * 0.32);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(-s * 0.36, -s * 0.22, s * 0.72, s * 0.14);
    ctx.restore();
  } else if (careerId === 'pilot') {
    ctx.save();
    ctx.rotate(flopAngle * 0.4);
    ctx.fillStyle = '#0369a1';
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = Math.max(3, s * 0.025);
    ctx.beginPath();
    ctx.arc(0, -s * 0.14, s * 0.48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.34);
    ctx.lineTo(-s * 0.3, -s * 0.38);
    ctx.lineTo(-s * 0.14, -s * 0.28);
    ctx.lineTo(s * 0.14, -s * 0.28);
    ctx.lineTo(s * 0.3, -s * 0.38);
    ctx.closePath();
    ctx.fill();
    for (const dir of [-1, 1]) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(dir * s * 0.2, -s * 0.08, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (careerId === 'superhero') {
    // Gold star forehead crest + electric sparks on flash
    ctx.save();
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    drawMiniStar(ctx, 0, -s * 0.14, s * 0.18, s * 0.08, 5);
    ctx.fill();
    ctx.stroke();
    if (flash > 0) {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      drawMiniStar(ctx, -s * 0.48, -s * 0.28, s * 0.12, s * 0.05, 4);
      ctx.fill();
      ctx.stroke();
      drawMiniStar(ctx, s * 0.48, -s * 0.28, s * 0.12, s * 0.05, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (careerId === 'wizard') {
    // Starry purple brim + tall floppy cone hat
    ctx.save();
    ctx.fillStyle = '#5b21b6';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2.5, s * 0.025);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.08, s * 0.66, s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const tipX = flopAngle * s * 0.65;
    const tipY = -s * 0.92;
    ctx.fillStyle = '#6d28d9';
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.1);
    ctx.quadraticCurveTo(tipX * 0.35, -s * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(s * 0.2 + tipX * 0.25, -s * 0.52, s * 0.36, -s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold stars on hat cone
    ctx.fillStyle = '#fde047';
    drawMiniStar(ctx, tipX * 0.2 - s * 0.08, -s * 0.4, s * 0.08, s * 0.035, 5);
    ctx.fill();
    drawMiniStar(ctx, tipX * 0.45 + s * 0.09, -s * 0.6, s * 0.06, s * 0.028, 5);
    ctx.fill();
    if (flash > 0) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.beginPath();
      ctx.arc(tipX, tipY, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (careerId === 'pirate') {
    // Red bandana strip + navy tricorn hat + friendly mini-parrot
    ctx.save();
    ctx.rotate(flopAngle * 0.25);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-s * 0.46, -s * 0.14, s * 0.92, s * 0.14, s * 0.05);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(3, s * 0.025);
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.12);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.68, 0, -s * 0.46);
    ctx.quadraticCurveTo(s * 0.2, -s * 0.68, s * 0.62, -s * 0.12);
    ctx.quadraticCurveTo(0, -s * 0.24, -s * 0.62, -s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Friendly gold star emblem (not scary skull)
    ctx.fillStyle = '#fde047';
    drawMiniStar(ctx, 0, -s * 0.34, s * 0.11, s * 0.05, 5);
    ctx.fill();
    // Colorful mini-parrot swaying on right brim
    ctx.save();
    ctx.translate(s * 0.44, -s * 0.28);
    ctx.rotate(flopAngle * 0.9);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.1, s * 0.1, s * 0.13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(s * 0.02, -s * 0.2, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(s * 0.09, -s * 0.21);
    ctx.lineTo(s * 0.17, -s * 0.18);
    ctx.lineTo(s * 0.09, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(s * 0.04, -s * 0.22, s * 0.018, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  } else if (careerId === 'royal') {
    // Jeweled 5-point golden crown
    ctx.save();
    ctx.rotate(flopAngle * 0.35);
    if (flash > 0) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.36, s * 0.62, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(2.5, s * 0.026);
    ctx.beginPath();
    ctx.moveTo(-s * 0.44, -s * 0.08);
    ctx.lineTo(-s * 0.52, -s * 0.46);
    ctx.lineTo(-s * 0.24, -s * 0.26);
    ctx.lineTo(0, -s * 0.58);
    ctx.lineTo(s * 0.24, -s * 0.26);
    ctx.lineTo(s * 0.52, -s * 0.46);
    ctx.lineTo(s * 0.44, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gems
    const gems = [
      { x: -s * 0.26, y: -s * 0.19, c: '#38bdf8' },
      { x: 0, y: -s * 0.22, c: '#f43f5e' },
      { x: s * 0.26, y: -s * 0.19, c: '#22c55e' },
    ];
    for (const g of gems) {
      ctx.fillStyle = g.c;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(g.x, g.y, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#fef08a';
    for (const [tx, ty] of [
      [-s * 0.52, -s * 0.48],
      [0, -s * 0.6],
      [s * 0.52, -s * 0.48],
    ]) {
      ctx.beginPath();
      ctx.arc(tx, ty, s * 0.052, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (careerId === 'builder') {
    // Bright yellow hard hat + glowing headlamp beam
    ctx.save();
    ctx.rotate(flopAngle * 0.28);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = Math.max(3, s * 0.028);
    ctx.beginPath();
    ctx.arc(0, -s * 0.08, s * 0.49, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Center ridge
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.roundRect(-s * 0.08, -s * 0.58, s * 0.16, s * 0.46, s * 0.06);
    ctx.fill();
    ctx.stroke();
    // Brim
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.06, s * 0.58, s * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Headlamp beam when triggered
    if (flash > 0) {
      ctx.fillStyle = 'rgba(254, 249, 195, 0.48)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, -s * 0.3);
      ctx.lineTo(-s * 0.55, -s * 0.85);
      ctx.lineTo(s * 0.55, -s * 0.85);
      ctx.lineTo(s * 0.1, -s * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = flash > 0 ? '#fef9c3' : '#e0f2fe';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -s * 0.3, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (careerId === 'artist') {
    // Tilted magenta/crimson beret with floppy stem + colorful paint dots
    ctx.save();
    ctx.rotate(-0.18 + flopAngle * 0.75);
    ctx.fillStyle = '#be123c';
    ctx.strokeStyle = '#881337';
    ctx.lineWidth = Math.max(2.5, s * 0.026);
    ctx.beginPath();
    ctx.ellipse(s * 0.06, -s * 0.22, s * 0.56, s * 0.24, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#881337';
    ctx.beginPath();
    ctx.roundRect(s * 0.02, -s * 0.52, s * 0.08, s * 0.14, s * 0.04);
    ctx.fill();
    // Colorful paint-dot trim
    const dots = ['#38bdf8', '#fde047', '#4ade80', '#f472b6', '#fb923c'];
    dots.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(-s * 0.3 + i * s * 0.16, -s * 0.22, s * 0.052, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (careerId === 'popstar' && flash > 0) {
    ctx.fillStyle = '#fde047';
    drawMiniStar(ctx, -s * 0.44, -s * 0.24, s * 0.1, s * 0.045, 4);
    ctx.fill();
    drawMiniStar(ctx, s * 0.44, -s * 0.24, s * 0.1, s * 0.045, 4);
    ctx.fill();
  }
  ctx.restore();

  // Eye-anchored accessories
  if (careerId === 'police') {
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2.5, s * 0.025);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * eyeDist * 0.48, 0, eyeDist * 0.34, eyeDist * 0.23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.14, -2);
    ctx.lineTo(eyeDist * 0.14, -2);
    ctx.stroke();
    ctx.restore();
  } else if (careerId === 'superhero') {
    // Bold red/gold domino eye mask with cut-out eye openings
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2.5, s * 0.026);
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.95, -eyeDist * 0.2);
    ctx.quadraticCurveTo(-eyeDist * 0.46, -eyeDist * 0.42, 0, -eyeDist * 0.16);
    ctx.quadraticCurveTo(eyeDist * 0.46, -eyeDist * 0.42, eyeDist * 0.95, -eyeDist * 0.2);
    ctx.lineTo(eyeDist * 0.86, eyeDist * 0.22);
    ctx.quadraticCurveTo(eyeDist * 0.46, eyeDist * 0.38, 0, eyeDist * 0.14);
    ctx.quadraticCurveTo(-eyeDist * 0.46, eyeDist * 0.38, -eyeDist * 0.86, eyeDist * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bright cut-out eye openings
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * eyeDist * 0.46, 0, eyeDist * 0.25, eyeDist * 0.15, dir * -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  } else if (careerId === 'popstar') {
    // Hot-pink/gold star sunglasses + headset mic curving to mouth
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    ctx.fillStyle = 'rgba(236, 72, 153, 0.58)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2.5, s * 0.025);
    for (const dir of [-1, 1]) {
      drawMiniStar(ctx, dir * eyeDist * 0.5, 0, eyeDist * 0.42, eyeDist * 0.2, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.14, 0);
    ctx.lineTo(eyeDist * 0.14, 0);
    ctx.stroke();
    ctx.restore();

    // Curved headset microphone to mouth
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(3, s * 0.028);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(face.rightEyeX + s * 0.18, face.rightEyeY + s * 0.06);
    ctx.quadraticCurveTo(face.rightEyeX + s * 0.14, face.mouthY + s * 0.02, face.mouthX + s * 0.09, face.mouthY);
    ctx.stroke();
    ctx.fillStyle = flash > 0 ? '#fde047' : '#ec4899';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(face.mouthX + s * 0.09, face.mouthY, Math.max(7, s * 0.065), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (careerId === 'diver') {
    // Oversized scuba goggles + orange snorkel swaying with flopAngle
    ctx.save();
    ctx.translate(eyeMidX, eyeMidY);
    ctx.rotate(face.tilt);
    // Side snorkel tube
    ctx.save();
    ctx.translate(eyeDist * 0.96, 0);
    ctx.rotate(flopAngle * 0.45);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = Math.max(6, s * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.25);
    ctx.lineTo(0, -s * 0.65);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -s * 0.68, Math.max(5, s * 0.048), 0, Math.PI * 2);
    ctx.fill();
    if (flash > 0) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-s * 0.04, -s * 0.84, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.08, -s * 0.96, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Scuba goggle frame
    ctx.fillStyle = 'rgba(125, 211, 252, 0.34)';
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = Math.max(4, s * 0.048);
    ctx.beginPath();
    ctx.roundRect(-eyeDist * 0.92, -eyeDist * 0.34, eyeDist * 1.84, eyeDist * 0.68, eyeDist * 0.26);
    ctx.fill();
    ctx.stroke();
    // Yellow rim highlight
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-eyeDist * 0.88, -eyeDist * 0.3, eyeDist * 1.76, eyeDist * 0.6, eyeDist * 0.22);
    ctx.stroke();
    // Specular sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(2.5, s * 0.025);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-eyeDist * 0.62, -eyeDist * 0.14);
    ctx.lineTo(-eyeDist * 0.32, -eyeDist * 0.22);
    ctx.stroke();
    ctx.restore();
  }
}

export const CareerPlayGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '2p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [careerId, setCareerId] = useState<CareerId>('doctor');
  const [teamMode, setTeamMode] = useState<CareerTeamMode>('same');
  const [playMode, setPlayMode] = useState<CareerPlayMode>('endless');
  const [difficulty, setDifficulty] = useState<CareerDifficulty>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const effectiveTeamMode: CareerTeamMode = mode === '1p' ? 'same' : teamMode;

  const careerRef = useRef<CareerId>(careerId);
  careerRef.current = careerId;
  const teamModeRef = useRef<CareerTeamMode>(effectiveTeamMode);
  teamModeRef.current = effectiveTeamMode;
  const playModeRef = useRef<CareerPlayMode>(playMode);
  playModeRef.current = playMode;
  const modeRef = useRef<'1p' | '2p'>(mode);
  modeRef.current = mode;
  const diffRef = useRef<CareerDifficulty>(difficulty);
  diffRef.current = difficulty;
  const onEarnStarRef = useRef(onEarnStar);
  onEarnStarRef.current = onEarnStar;
  const speakRef = useRef(speak);
  speakRef.current = speak;

  const slotsRef = useRef<CareerFaceSlot[]>([]);
  const selectedSlotIdxRef = useRef(0);
  const propsRef = useRef<CareerProp[]>(createCareerProps('doctor'));
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const pointerCdRef = useRef<Map<number, number>>(new Map());
  const helpedCountRef = useRef(0);
  const nextMilestoneRef = useRef(ENDLESS_MILESTONE_STEP);
  const milestoneBannerRef = useRef<{ text: string; until: number } | null>(null);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const getActiveCareerPool = useCallback((): CareerId[] => {
    if (teamModeRef.current === 'mix' && slotsRef.current.length > 0) {
      return slotsRef.current.map((s) => s.careerId);
    }
    return [careerRef.current];
  }, []);

  const refreshPropsKeepingProgress = useCallback(() => {
    propsRef.current = createCareerProps(getActiveCareerPool());
  }, [getActiveCareerPool]);

  const handlePickCareer = useCallback(
    (nextCareer: CareerId) => {
      setCareerId(nextCareer);
      careerRef.current = nextCareer;
      const pack = getPack(nextCareer);

      if (teamModeRef.current === 'mix' && slotsRef.current.length > 0) {
        const ordered = [...slotsRef.current].sort((a, b) => a.slotId - b.slotId);
        const target = ordered[selectedSlotIdxRef.current % ordered.length];
        target.careerId = nextCareer;
        target.flash = 0.65;
        burst(particlesRef.current, target.x, target.y, 14, CONFETTI_COLORS, 180);
        selectedSlotIdxRef.current = (selectedSlotIdxRef.current + 1) % ordered.length;
      } else {
        for (const s of slotsRef.current) {
          s.careerId = nextCareer;
          s.flash = 0.65;
        }
      }

      refreshPropsKeepingProgress();
      speak(pack.voiceClip, true);
    },
    [refreshPropsKeepingProgress, speak],
  );

  const handleTeamModeChange = useCallback(
    (nextTeam: CareerTeamMode) => {
      if (nextTeam === teamModeRef.current) return;
      playSfx(() => playPop(2));
      setTeamMode(nextTeam);
      teamModeRef.current = nextTeam;
      selectedSlotIdxRef.current = 0;

      if (nextTeam === 'mix') {
        assignMixCareers(slotsRef.current, careerRef.current);
      } else {
        for (const s of slotsRef.current) {
          s.careerId = careerRef.current;
        }
      }
      refreshPropsKeepingProgress();
    },
    [refreshPropsKeepingProgress],
  );

  const handleShuffleMix = useCallback(() => {
    playSfx(() => playPop(3));
    const shuffled = [...CAREER_PACKS.map((p) => p.id)].sort(() => Math.random() - 0.5);
    let leadCareer = shuffled[0];

    if (slotsRef.current.length > 0) {
      const ordered = [...slotsRef.current].sort((a, b) => a.slotId - b.slotId);
      ordered.forEach((slot, i) => {
        slot.careerId = shuffled[i % shuffled.length];
        slot.flash = 0.7;
        burst(particlesRef.current, slot.x, slot.y, 14, CONFETTI_COLORS, 190);
      });
      leadCareer = ordered[0].careerId;
    } else if (leadCareer === careerRef.current) {
      leadCareer = shuffled[1];
    }

    setCareerId(leadCareer);
    careerRef.current = leadCareer;
    refreshPropsKeepingProgress();
    speak(getPack(leadCareer).voiceClip, true);
  }, [refreshPropsKeepingProgress, speak]);

  const handlePlayModeChange = useCallback((nextPlay: CareerPlayMode) => {
    if (nextPlay === playModeRef.current) return;
    playSfx(() => playPop(2));
    setPlayMode(nextPlay);
    playModeRef.current = nextPlay;
    finishedRef.current = false;
    milestoneBannerRef.current = null;
    setDone(null);

    if (nextPlay === 'mission' && helpedCountRef.current >= getCareerMissionGoal(modeRef.current)) {
      helpedCountRef.current = 0;
    } else if (nextPlay === 'endless') {
      nextMilestoneRef.current =
        (Math.floor(helpedCountRef.current / ENDLESS_MILESTONE_STEP) + 1) * ENDLESS_MILESTONE_STEP;
    }
  }, []);

  const handleRestart = useCallback(() => {
    for (const s of slotsRef.current) {
      s.tracker = createCareerTriggerTracker();
      s.flash = 0;
    }
    propsRef.current = createCareerProps(getActiveCareerPool());
    projectilesRef.current = [];
    particlesRef.current = [];
    helpedCountRef.current = 0;
    nextMilestoneRef.current = ENDLESS_MILESTONE_STEP;
    milestoneBannerRef.current = null;
    finishedRef.current = false;
    setDone(null);
  }, [getActiveCareerPool]);

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const cfg = CAREER_DIFFICULTIES[diffRef.current];
      const propSize = Math.max(52, Math.min(w, h) * 0.12);
      const currentTeamMode = teamModeRef.current;
      const currentPlayMode = playModeRef.current;
      const missionGoal = getCareerMissionGoal(modeRef.current);

      const matched = matchFacesToSlots(t.faces, slotsRef.current, clock, careerRef.current, currentTeamMode);
      const activePool =
        currentTeamMode === 'mix' && matched.length > 0
          ? matched.map((m) => m.slot.careerId)
          : [careerRef.current];
      const leadPack = getPack(careerRef.current);

      stepCareerProps(propsRef.current, dt, cfg, clock, activePool);

      const checkProgress = () => {
        if (currentPlayMode === 'endless') {
          if (helpedCountRef.current >= nextMilestoneRef.current) {
            nextMilestoneRef.current += ENDLESS_MILESTONE_STEP;
            onEarnStarRef.current();
            playSfx(() => playFanfare());
            if (!isAudioMuted() && !isVoiceAudioPlaying()) {
              void playRandomPraise(t.lang);
            }
            burst(particlesRef.current, w * 0.25, h * 0.28, 22, CONFETTI_COLORS, 260);
            burst(particlesRef.current, w * 0.5, h * 0.26, 26, CONFETTI_COLORS, 280);
            burst(particlesRef.current, w * 0.75, h * 0.28, 22, CONFETTI_COLORS, 260);
            milestoneBannerRef.current = {
              text: `🎉 ${tUi('careerMilestoneCheer', t.lang)} +1 ⭐`,
              until: clock + 2.6,
            };
          }
        } else if (helpedCountRef.current >= missionGoal && !finishedRef.current) {
          finishedRef.current = true;
          playSfx(() => playFanfare());
          setDone({ title: tUi('careerPlayDoneTitle', t.lang) });
        }
      };

      // Update pointer cooldowns & handle tap props or tap-face-to-swap in Mix mode
      for (const [id, cd] of pointerCdRef.current.entries()) {
        const nextCd = cd - dt;
        if (nextCd <= 0) pointerCdRef.current.delete(id);
        else pointerCdRef.current.set(id, nextCd);
      }

      if (!finishedRef.current) {
        for (const pt of t.pointers) {
          if (pointerCdRef.current.has(pt.id)) continue;
          const hitProp = propsRef.current.find(
            (p) =>
              p.status === 'active' &&
              Math.hypot(p.nx * w - pt.x, p.ny * h - pt.y) < propSize * 0.72,
          );
          if (hitProp) {
            pointerCdRef.current.set(pt.id, 0.35);
            hitProp.status = 'celebrating';
            hitProp.celebrateUntil = clock + 1.0;
            helpedCountRef.current += 1;

            let actorX = w * 0.5;
            let actorY = h * 0.72;
            let actorTilt = 0;
            let actorCareer = careerRef.current;
            let bestDist = Infinity;
            for (const m of matched) {
              const d = Math.hypot(m.face.x - pt.x, m.face.y - pt.y);
              if (d < bestDist) {
                bestDist = d;
                actorX = m.face.mouthX;
                actorY = m.face.mouthY;
                actorTilt = m.face.tilt;
                actorCareer = m.slot.careerId;
              }
            }
            const actorPack = getPack(actorCareer);
            projectilesRef.current.push({
              fromX: actorX,
              fromY: actorY,
              toX: hitProp.nx * w,
              toY: hitProp.ny * h,
              emoji: actorPack.actionEmoji,
              life: 0.45,
              maxLife: 0.45,
              tilt: actorTilt,
            });
            burst(particlesRef.current, hitProp.nx * w, hitProp.ny * h, cfg.confettiCount, CONFETTI_COLORS, 220);
            playCareerSfx(actorCareer);
            checkProgress();
            continue;
          }

          if (currentTeamMode === 'mix') {
            const hitFace = matched.find(
              (m) => Math.hypot(m.face.x - pt.x, m.face.y - pt.y) < m.face.size * 0.72,
            );
            if (hitFace) {
              pointerCdRef.current.set(pt.id, 0.35);
              const nextRole = cycleCareerId(hitFace.slot.careerId);
              hitFace.slot.careerId = nextRole;
              hitFace.slot.flash = 0.7;
              setCareerId(nextRole);
              careerRef.current = nextRole;
              burst(particlesRef.current, hitFace.face.x, hitFace.face.y, 16, CONFETTI_COLORS, 200);
              playSfx(() => playPop(3));
              speakRef.current(getPack(nextRole).voiceClip, true);
            }
          }
        }
      }

      // Draw interactive floating mini-props safely around the outer perimeter
      for (const p of propsRef.current) {
        const px = p.nx * w;
        const py = p.ny * h;
        const isDone = p.status === 'celebrating';
        const bob = isDone ? Math.sin(clock * 14) * 6 : Math.sin(clock * 3.5 + p.phase) * 5;
        ctx.save();
        ctx.fillStyle = isDone ? 'rgba(254, 240, 138, 0.55)' : 'rgba(255, 255, 255, 0.25)';
        ctx.strokeStyle = isDone ? '#fde047' : p.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py + bob, propSize * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawEmoji(ctx, isDone ? p.doneEmoji : p.emoji, px, py + bob, propSize * (isDone ? 1.05 : 0.92), 0, 1);
      }

      // Draw live AR costumes & evaluate facial magic triggers per tracked player slot
      for (const { face, slot } of matched) {
        slot.flash = Math.max(0, slot.flash - dt);
        const targetFlop = -face.tilt * 0.85;
        slot.flop.vel += ((targetFlop - slot.flop.angle) * 22 - slot.flop.vel * 5.5) * dt;
        slot.flop.angle += slot.flop.vel * dt;

        drawCareerCostume(ctx, slot.careerId, face, slot.flop.angle, slot.flash);

        if (finishedRef.current) continue;
        const playerPack = getPack(slot.careerId);
        const triggers = evaluateCareerTriggers(face, slot.tracker, cfg, dt);
        for (const kind of triggers) {
          slot.flash = 0.65;
          if (kind === 'tilt') {
            slot.flop.vel += (face.tilt >= 0 ? -1 : 1) * 4.8;
          }
          const originX = kind === 'blink' ? (face.leftEyeX + face.rightEyeX) / 2 : face.mouthX;
          const originY = kind === 'blink' ? (face.leftEyeY + face.rightEyeY) / 2 : face.mouthY;
          const helped = helpNearestCareerProp(propsRef.current, originX / w, originY / h, clock);
          if (helped) {
            helpedCountRef.current += 1;
            projectilesRef.current.push({
              fromX: originX,
              fromY: originY,
              toX: helped.nx * w,
              toY: helped.ny * h,
              emoji: playerPack.actionEmoji,
              life: 0.45,
              maxLife: 0.45,
              tilt: face.tilt,
            });
            burst(particlesRef.current, helped.nx * w, helped.ny * h, cfg.confettiCount, CONFETTI_COLORS, 220);
            checkProgress();
          } else {
            burst(particlesRef.current, originX, originY, Math.round(cfg.confettiCount * 0.6), CONFETTI_COLORS, 180);
          }
          playCareerSfx(slot.careerId);
        }
      }

      // Render flying occupation action projectiles
      for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
        const pr = projectilesRef.current[i];
        pr.life -= dt;
        if (pr.life <= 0) {
          projectilesRef.current.splice(i, 1);
          continue;
        }
        const frac = 1 - pr.life / pr.maxLife;
        const px = pr.fromX + (pr.toX - pr.fromX) * frac;
        const py = pr.fromY + (pr.toY - pr.fromY) * frac - Math.sin(frac * Math.PI) * 52;
        drawEmoji(ctx, pr.emoji, px, py, Math.max(32, propSize * 0.65), pr.tilt * 0.8, 1);
      }

      stepParticles(ctx, particlesRef.current, dt);

      // Top HUD status labels
      const headerPrefix =
        currentTeamMode === 'mix' && matched.length > 1
          ? `🌈 ${tUi('careerTeamMix', t.lang)}`
          : `${leadPack.emoji} ${tUi(leadPack.labelKey, t.lang)}`;
      const progressText =
        currentPlayMode === 'endless'
          ? `⭐ ${helpedCountRef.current}`
          : `${Math.min(helpedCountRef.current, missionGoal)} / ${missionGoal}`;
      drawLabel(ctx, `${headerPrefix} · ${progressText}`, w * 0.5, 40, 22, '#fef08a');

      const playerSuffix =
        modeRef.current === '2p' && matched.length > 0 ? ` · 👥 ${matched.length}` : '';
      drawLabel(ctx, `${cfg.emoji} ${tUi(cfg.labelKey, t.lang)}${playerSuffix}`, w * 0.5, 68, 16, '#f8fafc', 0.94);

      // Floating non-blocking milestone celebration banner in Endless Mode
      const banner = milestoneBannerRef.current;
      if (banner) {
        if (clock >= banner.until) {
          milestoneBannerRef.current = null;
        } else {
          const remain = banner.until - clock;
          const alpha = remain < 0.5 ? remain / 0.5 : 1;
          ctx.save();
          ctx.globalAlpha = alpha;
          const bw = Math.min(w * 0.82, 420);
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

      // Gentle hint safely positioned above the bottom costume dock
      if (t.faces.length === 0) {
        drawLabel(ctx, tUi('careerPlayHint', t.lang), w * 0.5, h - 104, 16, '#fef9c3', 0.92);
      } else if (currentTeamMode === 'mix') {
        drawLabel(ctx, tUi('careerMixTapHint', t.lang), w * 0.5, h - 104, 15, '#e0f2fe', 0.9);
      }
    },
    [],
  );

  const topOptions = (
    <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
      {/* Endless vs Mission toggle */}
      <div className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-0.5 border-2 border-emerald-200 shadow-sm">
        <button
          type="button"
          data-testid="career-playmode-endless"
          aria-pressed={playMode === 'endless'}
          aria-label={tUi('careerPlayEndless', lang)}
          title={tUi('careerPlayEndless', lang)}
          onClick={() => handlePlayModeChange('endless')}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
            playMode === 'endless'
              ? 'bg-emerald-500 text-white shadow scale-105'
              : 'bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          ♾️
        </button>
        <button
          type="button"
          data-testid="career-playmode-mission"
          aria-pressed={playMode === 'mission'}
          aria-label={tUi('careerPlayMission', lang)}
          title={tUi('careerPlayMission', lang)}
          onClick={() => handlePlayModeChange('mission')}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
            playMode === 'mission'
              ? 'bg-emerald-500 text-white shadow scale-105'
              : 'bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          🎯
        </button>
      </div>

      {/* Team Same vs Mix Squad toggle (Group 2-4P mode) */}
      {mode === '2p' && (
        <div className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-0.5 border-2 border-fuchsia-200 shadow-sm">
          <button
            type="button"
            data-testid="career-team-same"
            aria-pressed={effectiveTeamMode === 'same'}
            aria-label={tUi('careerTeamSame', lang)}
            title={tUi('careerTeamSame', lang)}
            onClick={() => handleTeamModeChange('same')}
            className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
              effectiveTeamMode === 'same'
                ? 'bg-fuchsia-500 text-white shadow scale-105'
                : 'bg-fuchsia-50 hover:bg-fuchsia-100'
            }`}
          >
            👥
          </button>
          <button
            type="button"
            data-testid="career-team-mix"
            aria-pressed={effectiveTeamMode === 'mix'}
            aria-label={tUi('careerTeamMix', lang)}
            title={tUi('careerTeamMix', lang)}
            onClick={() => handleTeamModeChange('mix')}
            className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
              effectiveTeamMode === 'mix'
                ? 'bg-fuchsia-500 text-white shadow scale-105'
                : 'bg-fuchsia-50 hover:bg-fuchsia-100'
            }`}
          >
            🌈
          </button>
          {effectiveTeamMode === 'mix' && (
            <button
              type="button"
              data-testid="career-shuffle-btn"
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

      {/* Quick Group Photo Button */}
      <button
        type="button"
        data-testid="career-photo-btn"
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

  const costumeDock = (
    <div className="absolute bottom-9 sm:bottom-10 inset-x-2 z-10 flex justify-center pointer-events-none">
      <div
        role="group"
        aria-label={tUi('careerplay', lang)}
        className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 bg-white/90 backdrop-blur-sm rounded-2xl p-1 sm:p-1.5 border-2 border-sky-200 shadow-lg overflow-x-auto max-w-full"
      >
        {CAREER_PACKS.map((p) => {
          const active = careerId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              aria-label={tUi(p.labelKey, lang)}
              title={tUi(p.labelKey, lang)}
              data-testid={`emoji-pick-${p.id}`}
              onClick={() => {
                playSfx(() => playPop(2));
                handlePickCareer(p.id);
              }}
              className={`kid-btn flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl text-xl sm:text-2xl cursor-pointer shrink-0 transition-transform ${
                active ? 'bg-sky-500 text-white shadow scale-105' : 'bg-sky-50/85 hover:bg-sky-100'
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
      maxFaces={mode === '1p' ? 1 : MAX_CAREER_FACES}
      hideCheck
      hideCursors
      stageOverlay={costumeDock}
      mascot={mascot}
      paused={paused}
      introClip="careerplay_intro"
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
