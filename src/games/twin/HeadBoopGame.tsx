import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { isAudioMuted, isVoiceAudioPlaying, playRandomPraise } from '../../audio/audioManager';
import { playBalloonBoing, playFanfare, playPop } from '../../audio/sfx';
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
  playSfx,
  stepParticles,
} from './twinKit';

interface Props extends TwinGameProps {
  mode?: '1p' | '2p';
}

export type HeadBoopThemeId = 'party' | 'hearts' | 'stars' | 'bubbles' | 'sports';
export type HeadBoopPlayMode = 'endless' | 'mission';

export const MAX_HEADBOOP_FACES = 4;
export const HEADBOOP_ENDLESS_MILESTONE = 15;
export const HEADBOOP_SOLO_GOAL = 18;
export const HEADBOOP_GROUP_GOAL = 24;

export function getHeadBoopGoal(mode: '1p' | '2p'): number {
  return mode === '1p' ? HEADBOOP_SOLO_GOAL : HEADBOOP_GROUP_GOAL;
}

export interface HeadBoopThemeDef {
  id: HeadBoopThemeId;
  emoji: string;
  items: string[];
  colors: string[];
}

export const HEADBOOP_THEMES: HeadBoopThemeDef[] = [
  { id: 'party', emoji: '🎈', items: ['🎈', '🎉', '🎊', '🎈'], colors: ['#fb7185', '#facc15', '#38bdf8', '#c084fc'] },
  { id: 'hearts', emoji: '💖', items: ['💖', '💕', '🩷', '💜'], colors: ['#f472b6', '#fb7185', '#c084fc', '#fda4af'] },
  { id: 'stars', emoji: '⭐', items: ['⭐', '🌟', '✨', '🌙'], colors: ['#facc15', '#fde047', '#38bdf8', '#fb923c'] },
  { id: 'bubbles', emoji: '🫧', items: ['🫧', '💧', '🐬', '🫧'], colors: ['#38bdf8', '#67e8f9', '#818cf8', '#a5f3fc'] },
  { id: 'sports', emoji: '⚽', items: ['⚽', '🏀', '🏐', '🎾'], colors: ['#4ade80', '#fb923c', '#facc15', '#f87171'] },
];

export const HEADBOOP_SPEEDS: Record<1 | 2 | 3, number> = {
  1: 0.65,
  2: 1.0,
  3: 1.45,
};

const BUMPER_COLORS = ['#38bdf8', '#f472b6', '#4ade80', '#facc15'];

export interface BoopBalloon {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  emoji: string;
  color: string;
  cooldown: number;
  swayPhase: number;
}

let nextBalloonId = 1;

export function createBoopBalloons(
  count: number,
  w: number,
  h: number,
  themeId: HeadBoopThemeId = 'party',
): BoopBalloon[] {
  const theme = HEADBOOP_THEMES.find((t) => t.id === themeId) ?? HEADBOOP_THEMES[0];
  const list: BoopBalloon[] = [];
  for (let i = 0; i < count; i++) {
    const spreadX = ((i + 0.5) / Math.max(1, count)) * Math.max(200, w - 80) + 40;
    list.push({
      id: nextBalloonId++,
      x: spreadX,
      y: 70 + (i % 3) * Math.min(80, h * 0.14),
      vx: (Math.random() - 0.5) * 44,
      vy: 30 + Math.random() * 25,
      r: 36,
      emoji: theme.items[i % theme.items.length],
      color: theme.colors[i % theme.colors.length],
      cooldown: 0,
      swayPhase: Math.random() * Math.PI * 2,
    });
  }
  return list;
}

export function stepBoopBalloons(
  balloons: BoopBalloon[],
  dt: number,
  w: number,
  h: number,
  speedMult = 1,
): void {
  const gravity = 82 * speedMult;
  for (const b of balloons) {
    if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);
    b.swayPhase += dt * 2.1;
    b.vy = Math.min(180 * speedMult, b.vy + gravity * dt);
    b.x += (b.vx + Math.sin(b.swayPhase) * 18) * dt;
    b.y += b.vy * dt;

    // Gentle side bounce
    if (b.x < b.r + 12) {
      b.x = b.r + 12;
      b.vx = Math.abs(b.vx) * 0.9 + 12;
    } else if (b.x > w - b.r - 12) {
      b.x = w - b.r - 12;
      b.vx = -Math.abs(b.vx) * 0.9 - 12;
    }

    // Soft top ceiling bounce
    if (b.y < b.r + 48) {
      b.y = b.r + 48;
      b.vy = Math.abs(b.vy) * 0.5 + 15;
    }

    // Never penalize toddlers: softly re-float from bottom floor
    if (b.y > h - b.r - 20) {
      b.y = h - b.r - 20;
      b.vy = -210 * Math.max(0.75, speedMult * 0.85);
      b.vx += (Math.random() - 0.5) * 40;
    }
  }
}

export function checkHeadBoopCollision(
  balloon: Pick<BoopBalloon, 'x' | 'y' | 'r' | 'cooldown'>,
  fx: number,
  fy: number,
  bumperRadius: number,
): boolean {
  if (balloon.cooldown > 0) return false;
  return Math.hypot(balloon.x - fx, balloon.y - fy) <= balloon.r + bumperRadius;
}

export const HeadBoopGame: React.FC<Props> = ({
  mascot,
  mode = '2p',
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang } = useLanguage();
  const [themeId, setThemeId] = useState<HeadBoopThemeId>('party');
  const [speedLevel, setSpeedLevel] = useState<1 | 2 | 3>(2);
  const [playMode, setPlayMode] = useState<HeadBoopPlayMode>('endless');
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);

  const themeRef = useRef<HeadBoopThemeId>(themeId);
  themeRef.current = themeId;
  const playModeRef = useRef<HeadBoopPlayMode>(playMode);
  playModeRef.current = playMode;
  const speedLevelRef = useRef<1 | 2 | 3>(speedLevel);
  speedLevelRef.current = speedLevel;
  const modeRef = useRef<'1p' | '2p'>(mode);
  modeRef.current = mode;

  const balloonsRef = useRef<BoopBalloon[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const scoreRef = useRef(0);
  const clockRef = useRef(0);
  const bannerRef = useRef<{ text: string; until: number } | null>(null);
  const doneRef = useRef(false);
  const lastPointerIdsRef = useRef<Set<number>>(new Set());

  const applyThemeToBalloons = (nextTheme: HeadBoopThemeId) => {
    const theme = HEADBOOP_THEMES.find((t) => t.id === nextTheme) ?? HEADBOOP_THEMES[0];
    balloonsRef.current.forEach((b, idx) => {
      b.emoji = theme.items[idx % theme.items.length];
      b.color = theme.colors[idx % theme.colors.length];
    });
  };

  const handleRestart = useCallback(() => {
    balloonsRef.current = [];
    particlesRef.current = [];
    scoreRef.current = 0;
    clockRef.current = 0;
    bannerRef.current = null;
    doneRef.current = false;
    setDone(null);
  }, []);

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const clock = clockRef.current;
      const desiredCount = modeRef.current === '1p' ? 4 : 5;
      if (balloonsRef.current.length === 0) {
        balloonsRef.current = createBoopBalloons(desiredCount, w, h, themeRef.current);
      }

      const speedMult = HEADBOOP_SPEEDS[speedLevelRef.current];
      stepBoopBalloons(balloonsRef.current, dt, w, h, speedMult);

      const triggerBoop = (b: BoopBalloon, pushX: number, labelColor: string) => {
        b.vy = -285 * Math.max(0.85, speedMult * 0.9);
        b.vx = Math.max(-160, Math.min(160, pushX));
        b.cooldown = 0.42;
        scoreRef.current += 1;

        playSfx(() => playBalloonBoing(scoreRef.current % 6));
        burst(particlesRef.current, b.x, b.y, 12, [b.color, ...CONFETTI_COLORS], 150);

        const nextScore = scoreRef.current;
        if (playModeRef.current === 'endless') {
          if (nextScore % HEADBOOP_ENDLESS_MILESTONE === 0) {
            playSfx(() => playFanfare());
            if (!isAudioMuted() && !isVoiceAudioPlaying()) playRandomPraise(t.lang);
            onEarnStar();
            bannerRef.current = { text: `⭐ ${tUi('headBoopMilestone', t.lang)}`, until: clock + 2.1 };
          }
        } else {
          const goal = getHeadBoopGoal(modeRef.current);
          if (nextScore >= goal && !doneRef.current) {
            doneRef.current = true;
            playSfx(() => playFanfare());
            setDone({
              title: tUi('headBoopDoneTitle', t.lang),
              subtitle: `🎉 ${nextScore} / ${goal}`,
            });
          }
        }

        // Tiny floating +1 pop feedback
        burst(particlesRef.current, b.x, b.y - 10, 4, [labelColor, '#ffffff'], 90);
      };

      // Draw colorful forehead headband bumpers & check collisions
      t.faces.forEach((face, idx) => {
        const bx = face.foreheadX;
        const by = face.foreheadY - face.size * 0.16;
        const br = Math.max(42, face.size * 0.46);
        const color = BUMPER_COLORS[idx % BUMPER_COLORS.length];

        // Headband bumper arc
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(7, face.size * 0.09);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(face.x, face.y - face.size * 0.06, br, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        // Soft glowing boop pad on forehead
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bx, by, br * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        for (const b of balloonsRef.current) {
          if (checkHeadBoopCollision(b, bx, by, br * 0.62)) {
            triggerBoop(b, (b.x - bx) * 2.8, color);
          }
        }
      });

      // Pointer / tap fallback for toddlers or devices without camera framing
      const currentPointerIds = new Set(t.pointers.map((p) => p.id));
      for (const p of t.pointers) {
        if (!lastPointerIdsRef.current.has(p.id)) {
          for (const b of balloonsRef.current) {
            if (checkHeadBoopCollision(b, p.x, p.y, 44)) {
              triggerBoop(b, (b.x - p.x) * 2.2, '#facc15');
              break;
            }
          }
        }
      }
      lastPointerIdsRef.current = currentPointerIds;

      // Draw balloons
      for (const b of balloonsRef.current) {
        const scale = b.cooldown > 0.25 ? 1.18 : 1;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(scale, scale);

        // Soft glowing bubble ring
        ctx.fillStyle = `${b.color}44`;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        drawEmoji(ctx, b.emoji, b.x, b.y, b.r * 1.48 * scale, Math.sin(b.swayPhase) * 0.12, 1, false);
      }

      stepParticles(ctx, particlesRef.current, dt);

      // Score pill at top-center
      const goal = getHeadBoopGoal(modeRef.current);
      const scoreText =
        playModeRef.current === 'endless'
          ? `🎈 ${scoreRef.current}`
          : `🎯 ${Math.min(scoreRef.current, goal)} / ${goal}`;
      drawLabel(ctx, scoreText, w * 0.5, 44, 26, '#fef08a', 0.96);

      // Live non-blocking milestone banner
      if (bannerRef.current) {
        if (clock > bannerRef.current.until) {
          bannerRef.current = null;
        } else {
          const remain = bannerRef.current.until - clock;
          const alpha = remain < 0.5 ? remain / 0.5 : 1;
          ctx.save();
          ctx.globalAlpha = alpha;
          const bw = Math.min(w * 0.78, 360);
          ctx.fillStyle = 'rgba(250, 204, 21, 0.94)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.roundRect(w * 0.5 - bw / 2, h * 0.15, bw, 50, 25);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          drawLabel(ctx, bannerRef.current.text, w * 0.5, h * 0.15 + 25, 22, '#78350f', alpha);
        }
      }

      if (t.faces.length === 0) {
        drawLabel(ctx, tUi('headBoopHint', t.lang), w * 0.5, h - 42, 16, '#fef9c3', 0.92);
      }
    },
    [onEarnStar],
  );

  const options = (
    <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
      <div className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-0.5 border-2 border-emerald-200 shadow-sm">
        <button
          type="button"
          data-testid="headboop-playmode-endless"
          aria-pressed={playMode === 'endless'}
          aria-label={tUi('careerPlayEndless', lang)}
          title={tUi('careerPlayEndless', lang)}
          onClick={() => {
            playSfx(() => playPop(1));
            setPlayMode('endless');
            doneRef.current = false;
            setDone(null);
          }}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
            playMode === 'endless' ? 'bg-emerald-500 text-white shadow scale-105' : 'bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          ♾️
        </button>
        <button
          type="button"
          data-testid="headboop-playmode-mission"
          aria-pressed={playMode === 'mission'}
          aria-label={tUi('careerPlayMission', lang)}
          title={tUi('careerPlayMission', lang)}
          onClick={() => {
            playSfx(() => playPop(2));
            setPlayMode('mission');
            scoreRef.current = 0;
            doneRef.current = false;
            setDone(null);
          }}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-base sm:text-lg cursor-pointer ${
            playMode === 'mission' ? 'bg-emerald-500 text-white shadow scale-105' : 'bg-emerald-50 hover:bg-emerald-100'
          }`}
        >
          🎯
        </button>
      </div>

      <EmojiPicker
        items={HEADBOOP_THEMES.map((th) => ({ id: th.id, emoji: th.emoji }))}
        value={themeId}
        onChange={(id) => {
          const next = id as HeadBoopThemeId;
          setThemeId(next);
          applyThemeToBalloons(next);
        }}
      />

      <button
        type="button"
        data-testid="headboop-photo-btn"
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

  return (
    <TwinShell
      mode="faces"
      singlePlayer
      maxFaces={mode === '1p' ? 1 : MAX_HEADBOOP_FACES}
      hideCheck
      hideCursors
      mascot={mascot}
      paused={paused}
      introClip="headboop_intro"
      options={options}
      speedLevel={speedLevel}
      onSpeedChange={setSpeedLevel}
      onRestart={handleRestart}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
