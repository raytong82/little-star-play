import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { UiTextKey, VoiceClipId, tUi } from '../../i18n/translations';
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

export type CareerId = 'doctor' | 'firefighter' | 'police' | 'chef' | 'astronaut' | 'pilot';
export type CareerDifficulty = 1 | 2 | 3;
export type CareerTriggerKind = 'mouth' | 'blink' | 'pucker' | 'tilt';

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
];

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
    cooldownSec: 0.65,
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
    cooldownSec: 0.75,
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
    cooldownSec: 0.8,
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

export const CAREER_PROP_BOUNDS = {
  minX: 0.12,
  maxX: 0.88,
  minY: 0.22,
  maxY: 0.74,
} as const;

const PROP_SLOTS = [
  { nx: 0.16, ny: 0.34 },
  { nx: 0.84, ny: 0.34 },
  { nx: 0.82, ny: 0.68 },
];

export interface CareerProp {
  slot: number;
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  emoji: string;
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

export function createCareerProps(
  careerId: CareerId,
  rand: () => number = Math.random,
): CareerProp[] {
  const pack = CAREER_PACKS.find((p) => p.id === careerId) ?? CAREER_PACKS[0];
  return PROP_SLOTS.map((slot, i) => {
    const dir = pickDir(rand);
    return {
      slot: i,
      nx: clamp(slot.nx + (rand() - 0.5) * 0.04, CAREER_PROP_BOUNDS.minX, CAREER_PROP_BOUNDS.maxX),
      ny: clamp(slot.ny + (rand() - 0.5) * 0.05, CAREER_PROP_BOUNDS.minY, CAREER_PROP_BOUNDS.maxY),
      vx: dir.vx,
      vy: dir.vy,
      emoji: pack.propEmojis[i % pack.propEmojis.length],
      phase: i * 2.1 + rand() * 0.7,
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
  careerId: CareerId,
  rand: () => number = Math.random,
): void {
  const pack = CAREER_PACKS.find((p) => p.id === careerId) ?? CAREER_PACKS[0];
  for (const p of props) {
    if (p.status === 'celebrating') {
      if (clock >= p.celebrateUntil) {
        const slot = PROP_SLOTS[p.slot % PROP_SLOTS.length];
        const dir = pickDir(rand);
        p.nx = clamp(slot.nx + (rand() - 0.5) * 0.06, CAREER_PROP_BOUNDS.minX, CAREER_PROP_BOUNDS.maxX);
        p.ny = clamp(slot.ny + (rand() - 0.5) * 0.08, CAREER_PROP_BOUNDS.minY, CAREER_PROP_BOUNDS.maxY);
        p.vx = dir.vx;
        p.vy = dir.vy;
        p.emoji = pack.propEmojis[(p.slot + Math.floor(clock)) % pack.propEmojis.length];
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

const GOAL = 8;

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

interface FlopState {
  angle: number;
  vel: number;
}

function playCareerSfx(careerId: CareerId): void {
  if (careerId === 'firefighter') {
    playSfx(() => playRinseSplash());
  } else if (careerId === 'chef') {
    playSfx(() => playPop(4));
  } else if (careerId === 'astronaut') {
    playSfx(() => playBlowSparkle(0.85));
  } else if (careerId === 'pilot') {
    playSfx(() => playBalloonBoing(2));
  } else {
    playSfx(() => playSuccessChime());
  }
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
    // Specular reflection crescent
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(3, s * 0.03);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, domeR * 0.84, Math.PI * 1.1, Math.PI * 1.48);
    ctx.stroke();
    // Bobble antenna on top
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
    // Gold shield badge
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
    // Flashing rescue beacon light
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
    // Navy peaked police cap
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
    // Visor brim
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.08, s * 0.48, s * 0.09, 0, 0, Math.PI);
    ctx.fill();
    // Gold badge star
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -s * 0.32, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Flashing red/blue cruiser lights on trigger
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
    // Puffy chef hat puffs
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
    // Gold pilot wings emblem
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.34);
    ctx.lineTo(-s * 0.3, -s * 0.38);
    ctx.lineTo(-s * 0.14, -s * 0.28);
    ctx.lineTo(s * 0.14, -s * 0.28);
    ctx.lineTo(s * 0.3, -s * 0.38);
    ctx.closePath();
    ctx.fill();
    // Retro aviator goggles perched on forehead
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
  }
  ctx.restore();

  // Police cool sunglasses anchored to eyes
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
  }
}

export const CareerPlayGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '1p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { speak } = useLanguage();
  const [careerId, setCareerId] = useState<CareerId>('doctor');
  const [difficulty, setDifficulty] = useState<CareerDifficulty>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const careerRef = useRef<CareerId>(careerId);
  careerRef.current = careerId;
  const diffRef = useRef<CareerDifficulty>(difficulty);
  diffRef.current = difficulty;

  const trackersRef = useRef<Record<Side, CareerTriggerTracker>>({
    L: createCareerTriggerTracker(),
    R: createCareerTriggerTracker(),
  });
  const flopsRef = useRef<Record<Side, FlopState>>({
    L: { angle: 0, vel: 0 },
    R: { angle: 0, vel: 0 },
  });
  const flashRef = useRef<Record<Side, number>>({ L: 0, R: 0 });
  const propsRef = useRef<CareerProp[]>(createCareerProps('doctor'));
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const pointerCdRef = useRef<Map<number, number>>(new Map());
  const helpedCountRef = useRef(0);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const resetRound = useCallback(
    (nextCareer: CareerId, announce: boolean) => {
      setCareerId(nextCareer);
      careerRef.current = nextCareer;
      trackersRef.current = {
        L: createCareerTriggerTracker(),
        R: createCareerTriggerTracker(),
      };
      propsRef.current = createCareerProps(nextCareer);
      projectilesRef.current = [];
      particlesRef.current = [];
      helpedCountRef.current = 0;
      finishedRef.current = false;
      setDone(null);

      if (announce) {
        const pack = CAREER_PACKS.find((p) => p.id === nextCareer) ?? CAREER_PACKS[0];
        speak(pack.voiceClip, true);
      }
    },
    [speak],
  );

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const activeCareer = careerRef.current;
      const pack = CAREER_PACKS.find((p) => p.id === activeCareer) ?? CAREER_PACKS[0];
      const cfg = CAREER_DIFFICULTIES[diffRef.current];
      const propSize = Math.max(54, Math.min(w, h) * 0.13);

      stepCareerProps(propsRef.current, dt, cfg, clock, activeCareer);

      // Update pointer tap cooldowns & allow tapping props directly as fallback
      for (const [id, cd] of pointerCdRef.current.entries()) {
        const nextCd = cd - dt;
        if (nextCd <= 0) pointerCdRef.current.delete(id);
        else pointerCdRef.current.set(id, nextCd);
      }

      if (!finishedRef.current) {
        for (const pt of t.pointers) {
          if (pointerCdRef.current.has(pt.id)) continue;
          const hit = propsRef.current.find(
            (p) =>
              p.status === 'active' &&
              Math.hypot(p.nx * w - pt.x, p.ny * h - pt.y) < propSize * 0.72,
          );
          if (hit) {
            pointerCdRef.current.set(pt.id, 0.35);
            hit.status = 'celebrating';
            hit.celebrateUntil = clock + 1.0;
            helpedCountRef.current += 1;
            const originX = t.faces[0]?.mouthX ?? w * 0.5;
            const originY = t.faces[0]?.mouthY ?? h * 0.75;
            projectilesRef.current.push({
              fromX: originX,
              fromY: originY,
              toX: hit.nx * w,
              toY: hit.ny * h,
              emoji: pack.actionEmoji,
              life: 0.45,
              maxLife: 0.45,
              tilt: t.faces[0]?.tilt ?? 0,
            });
            burst(particlesRef.current, hit.nx * w, hit.ny * h, cfg.confettiCount, CONFETTI_COLORS, 220);
            playCareerSfx(activeCareer);
          }
        }
      }

      // Draw interactive floating mini-props safely around the sides
      for (const p of propsRef.current) {
        const px = p.nx * w;
        const py = p.ny * h;
        const isDone = p.status === 'celebrating';
        const bob = isDone ? Math.sin(clock * 14) * 6 : Math.sin(clock * 3.5 + p.phase) * 5;
        ctx.save();
        ctx.fillStyle = isDone ? 'rgba(254, 240, 138, 0.55)' : 'rgba(255, 255, 255, 0.25)';
        ctx.strokeStyle = isDone ? '#fde047' : pack.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py + bob, propSize * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawEmoji(ctx, isDone ? pack.doneEmoji : p.emoji, px, py + bob, propSize * (isDone ? 1.05 : 0.92), 0, 1);
      }

      // Draw live AR costumes & evaluate facial magic triggers
      for (const face of t.faces) {
        flashRef.current[face.side] = Math.max(0, flashRef.current[face.side] - dt);
        const flop = flopsRef.current[face.side];
        const targetFlop = -face.tilt * 0.85;
        flop.vel += ((targetFlop - flop.angle) * 22 - flop.vel * 5.5) * dt;
        flop.angle += flop.vel * dt;

        drawCareerCostume(ctx, activeCareer, face, flop.angle, flashRef.current[face.side]);

        if (finishedRef.current) continue;
        const triggers = evaluateCareerTriggers(face, trackersRef.current[face.side], cfg, dt);
        for (const kind of triggers) {
          flashRef.current[face.side] = 0.65;
          if (kind === 'tilt') {
            flop.vel += (face.tilt >= 0 ? -1 : 1) * 4.8;
          }
          const originX = kind === 'blink' ? (face.leftEyeX + face.rightEyeX) / 2 : face.mouthX;
          const originY = kind === 'blink' ? (face.leftEyeY + face.rightEyeY) / 2 : face.mouthY;
          const helped = helpNearestCareerProp(propsRef.current, originX / w, originY / h, clock);
          helpedCountRef.current += 1;
          if (helped) {
            projectilesRef.current.push({
              fromX: originX,
              fromY: originY,
              toX: helped.nx * w,
              toY: helped.ny * h,
              emoji: pack.actionEmoji,
              life: 0.45,
              maxLife: 0.45,
              tilt: face.tilt,
            });
            burst(particlesRef.current, helped.nx * w, helped.ny * h, cfg.confettiCount, CONFETTI_COLORS, 220);
          } else {
            burst(particlesRef.current, originX, originY, cfg.confettiCount, CONFETTI_COLORS, 200);
          }
          playCareerSfx(activeCareer);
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

      const shown = Math.min(helpedCountRef.current, GOAL);
      drawLabel(ctx, `${pack.emoji} ${tUi(pack.labelKey, t.lang)} · ${shown} / ${GOAL}`, w * 0.5, 40, 22, '#fef08a');
      drawLabel(ctx, `${cfg.emoji} ${tUi(cfg.labelKey, t.lang)}`, w * 0.5, 68, 16, '#f8fafc', 0.94);

      if (t.faces.length === 0) {
        drawLabel(ctx, tUi('careerPlayHint', t.lang), w * 0.5, h - 38, 17, '#fef9c3', 0.92);
      }

      if (helpedCountRef.current >= GOAL && !finishedRef.current) {
        finishedRef.current = true;
        playSfx(() => playFanfare());
        setDone({ title: tUi('careerPlayDoneTitle', t.lang) });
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
      introClip="careerplay_intro"
      options={
        <EmojiPicker
          items={CAREER_PACKS.map((p) => ({ id: p.id, emoji: p.emoji }))}
          value={careerId}
          onChange={(id) => resetRound(id as CareerId, true)}
        />
      }
      speedLevel={difficulty}
      onSpeedChange={setDifficulty}
      onRestart={() => resetRound(careerRef.current, false)}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
