import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playBlowSparkle, playFanfare, playNote, playPop, playSuccessChime } from '../../audio/sfx';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
  SIDE_COLOR,
  Side,
  TwinCtx,
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  drawProgressBar,
  handHit,
  playSfx,
  stepParticles,
} from './twinKit';

type ThemeId = '🦋' | '🫧' | '✨' | '🐝' | '🌸' | '🐠';

const THEMES: { id: ThemeId; emoji: string; colors: string[] }[] = [
  { id: '🦋', emoji: '🦋', colors: ['#f472b6', '#c084fc', '#fde047', '#ffffff'] },
  { id: '🫧', emoji: '🫧', colors: ['#38bdf8', '#a5f3fc', '#f472b6', '#ffffff'] },
  { id: '✨', emoji: '✨', colors: ['#fde047', '#fef08a', '#fb923c', '#ffffff'] },
  { id: '🐝', emoji: '🐝', colors: ['#facc15', '#fb923c', '#fde047', '#ffffff'] },
  { id: '🌸', emoji: '🌸', colors: ['#fda4af', '#f472b6', '#fbcfe8', '#ffffff'] },
  { id: '🐠', emoji: '🐠', colors: ['#38bdf8', '#22d3ee', '#fb923c', '#ffffff'] },
];

const GOAL = 18;
const ENDLESS_STEP = 10;

interface Critter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  lane: Side | 'C';
  bonus: boolean;
  age: number;
}

interface Floater {
  emoji: string;
  x: number;
  y: number;
  size: number;
  life: number;
}

interface St {
  critters: Critter[];
  floaters: Floater[];
  particles: Particle[];
  spawnTimer: number;
  spawned: number;
  caught: number;
  nextMilestone: number;
  idle: number;
  jarPulse: number;
  clock: number;
}

const fresh = (): St => ({
  critters: [],
  floaters: [],
  particles: [],
  spawnTimer: 0.25,
  spawned: 0,
  caught: 0,
  nextMilestone: ENDLESS_STEP,
  idle: 0,
  jarPulse: 0,
  clock: 0,
});

export const ButterflyCatchGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [theme, setTheme] = useState<ThemeId>('🦋');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [endlessMode, setEndlessMode] = useState(false);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const themeRef = useRef<ThemeId>(theme);
  themeRef.current = theme;
  const endlessRef = useRef(endlessMode);
  endlessRef.current = endlessMode;
  const earnStarRef = useRef(props.onEarnStar);
  earnStarRef.current = props.onEarnStar;
  const doneRef = useRef(false);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    doneRef.current = false;
    setDone(null);
  }, []);

  const catchCritter = (
    s: St,
    c: Critter,
    side: Side | null,
    activeTheme: (typeof THEMES)[number],
    u: number,
  ) => {
    const pts = c.bonus ? 2 : 1;
    s.caught += pts;
    s.idle = 0;
    s.jarPulse = 0.65;

    const fxColors = side ? [SIDE_COLOR[side], ...activeTheme.colors] : activeTheme.colors;
    burst(s.particles, c.x, c.y, c.bonus ? 26 : 16, fxColors, c.bonus ? 240 : 175);
    s.floaters.push({
      emoji: c.bonus ? '🌟' : activeTheme.emoji,
      x: c.x,
      y: c.y,
      size: u * (c.bonus ? 0.26 : 0.22),
      life: 1,
    });

    playSfx(() => {
      if (c.bonus) {
        playSuccessChime();
      } else if (activeTheme.id === '🫧' || activeTheme.id === '🐠') {
        playPop(2 + (s.caught % 4));
      } else if (activeTheme.id === '✨' || activeTheme.id === '🌸') {
        playBlowSparkle(0.65);
      } else {
        playNote(392 + (s.caught % 6) * 52, 0.34);
      }
    });
  };

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    const activeTheme = THEMES.find((th) => th.id === themeRef.current) ?? THEMES[0];
    s.clock += dt;
    s.idle += dt;
    s.jarPulse = Math.max(0, s.jarPulse - dt);

    const minX = Math.max(u * 0.1, t.zones.courtLeft);
    const maxX = Math.min(w - u * 0.1, t.zones.courtRight);
    const minY = Math.max(u * 0.28, t.zones.seatY - h * 0.26);
    const maxY = Math.min(h * 0.84, t.zones.seatY + h * 0.22);

    // Spawn balanced floating critters across L / R / middle zones
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0 && s.critters.length < 4 && !doneRef.current) {
      s.spawnTimer = 1.25 / Math.max(0.7, t.speed);
      s.spawned += 1;
      const bonus = s.spawned % 4 === 0;
      const lane: Side | 'C' = bonus ? 'C' : s.spawned % 2 === 1 ? 'L' : 'R';
      const [bx0, bx1] =
        lane === 'L'
          ? t.zones.boundsL
          : lane === 'R'
            ? t.zones.boundsR
            : [t.zones.splitX - u * 0.12, t.zones.splitX + u * 0.12];

      const x = Math.max(minX, Math.min(maxX, bx0 + Math.random() * Math.max(20, bx1 - bx0)));
      const y =
        activeTheme.id === '🫧'
          ? maxY
          : activeTheme.id === '🌸'
            ? minY
            : minY + Math.random() * Math.max(20, maxY - minY);
      const baseSpeed = u * 0.14 * t.speed;
      const dir = Math.random() > 0.5 ? 1 : -1;

      s.critters.push({
        x,
        y,
        vx: dir * baseSpeed * (0.75 + Math.random() * 0.5),
        vy:
          activeTheme.id === '🫧'
            ? -baseSpeed * 0.65
            : activeTheme.id === '🌸'
              ? baseSpeed * 0.45
              : (Math.random() - 0.5) * baseSpeed * 0.55,
        phase: Math.random() * Math.PI * 2,
        lane,
        bonus,
        age: 0,
      });
    }

    // Update critters, check hand catches, and draw translucent AR objects
    const hitRadius = u * 0.145;
    for (let i = s.critters.length - 1; i >= 0; i--) {
      const c = s.critters[i];
      c.age += dt;
      const spd = t.speed;

      if (activeTheme.id === '🦋') {
        // Lazy figure-8 + swooping arcs
        c.x += (c.vx + Math.cos(c.age * 1.9 * spd + c.phase) * u * 0.09 * spd) * dt;
        c.y += (c.vy + Math.sin(c.age * 3.1 * spd + c.phase) * u * 0.12 * spd) * dt;
      } else if (activeTheme.id === '🫧') {
        // Gentle buoyant float + side wobble
        c.x += Math.sin(c.age * 2.1 * spd + c.phase) * u * 0.11 * spd * dt;
        c.y += c.vy * dt;
        if (c.y < minY) {
          c.y = minY;
          c.vy = Math.abs(c.vy);
        } else if (c.y > maxY) {
          c.y = maxY;
          c.vy = -Math.abs(c.vy);
        }
      } else if (activeTheme.id === '✨') {
        // Soft hovering firefly drift
        c.x += Math.cos(c.age * 1.4 * spd + c.phase) * u * 0.14 * spd * dt;
        c.y += Math.sin(c.age * 2.2 * spd + c.phase * 1.3) * u * 0.1 * spd * dt;
      } else if (activeTheme.id === '🐝') {
        // Playful hop wave
        c.x += c.vx * 1.05 * dt;
        c.y += Math.sin(c.age * 4.2 * spd + c.phase) * u * 0.16 * spd * dt;
      } else if (activeTheme.id === '🌸') {
        // Swirling breeze glide
        c.x += (c.vx * 0.65 + Math.sin(c.age * 1.8 + c.phase) * u * 0.12) * dt;
        c.y += (Math.abs(c.vy) * 0.7 + Math.cos(c.age * 2.3 + c.phase) * u * 0.05) * dt;
        if (c.y > maxY) c.y = minY;
      } else {
        // Undulating swim
        c.x += c.vx * 1.1 * dt;
        c.y += Math.sin(c.age * 3.0 * spd + c.phase) * u * 0.1 * spd * dt;
      }

      // Soft keep-in-court reflection
      if (c.x < minX) {
        c.x = minX;
        c.vx = Math.abs(c.vx);
      } else if (c.x > maxX) {
        c.x = maxX;
        c.vx = -Math.abs(c.vx);
      }
      if (c.y < minY) {
        c.y = minY;
        c.vy = Math.abs(c.vy);
      } else if (c.y > maxY) {
        c.y = maxY;
        c.vy = -Math.abs(c.vy);
      }

      const hitter = doneRef.current ? null : handHit(t.hands, c.x, c.y, hitRadius);
      if (hitter) {
        catchCritter(s, c, hitter.side, activeTheme, u);
        s.critters.splice(i, 1);
        continue;
      }

      // Render crisp ring for bonus/bubble + critter (stage buffer handles AR opacity)
      const size = u * (c.bonus ? 0.31 : 0.25);
      if (activeTheme.id === '🫧' || c.bonus) {
        ctx.save();
        const pulse = c.bonus ? 1 + Math.sin(s.clock * 7 + c.phase) * 0.1 : 1;
        ctx.beginPath();
        ctx.arc(c.x, c.y, size * 0.52 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = c.bonus ? 'rgba(253, 224, 71, 0.72)' : 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      const rot =
        activeTheme.id === '🌸'
          ? s.clock * 1.1 + c.phase
          : activeTheme.id === '🦋' || activeTheme.id === '🐝'
            ? Math.sin(s.clock * 8 + c.phase) * 0.18
            : Math.sin(s.clock * 3 + c.phase) * 0.08;

      if (activeTheme.id === '🐠' && c.vx > 0) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(-1, 1);
        drawEmoji(ctx, activeTheme.emoji, 0, 0, size, rot, 1);
        ctx.restore();
      } else {
        drawEmoji(ctx, activeTheme.emoji, c.x, c.y, size, rot, 1);
      }

      if (c.bonus) {
        drawEmoji(ctx, '✨', c.x + size * 0.34, c.y - size * 0.34, size * 0.42, s.clock * 2, 1, false);
      }
    }

    // Gentle auto-help if toddlers are sitting quietly for > 11s
    if (s.idle > 11 && s.critters.length > 0 && !doneRef.current) {
      const c = s.critters.shift()!;
      catchCritter(s, c, null, activeTheme, u);
    }

    // Caught floaters zipping gently up toward jar
    const jarX = t.zones.splitX;
    const jarY = u * 0.11;
    for (let i = s.floaters.length - 1; i >= 0; i--) {
      const f = s.floaters[i];
      f.life -= dt * 1.45;
      if (f.life <= 0) {
        s.floaters.splice(i, 1);
        continue;
      }
      f.x += (jarX - f.x) * Math.min(1, dt * 5.2);
      f.y += (jarY - f.y) * Math.min(1, dt * 5.2);
      drawEmoji(ctx, f.emoji, f.x, f.y, f.size * (0.55 + 0.45 * f.life), 0, Math.min(0.95, f.life));
    }

    stepParticles(ctx, s.particles, dt, 0.82);

    // Top Magic Meadow Jar & shared counter
    const jarScale = 1 + s.jarPulse * 0.28;
    drawEmoji(ctx, '🫙', jarX, jarY, u * 0.2 * jarScale, 0, 1);
    drawProgressBar(ctx, jarX - u * 0.2, u * 0.21, u * 0.4, u * 0.042, endlessRef.current ? ((s.caught % ENDLESS_STEP) / ENDLESS_STEP) : (s.caught / GOAL), '#fde047');
    const jarLabel = endlessRef.current ? `♾️ ${s.caught} ${activeTheme.emoji}` : `${Math.min(s.caught, GOAL)} / ${GOAL} ${activeTheme.emoji}`;
    drawLabel(ctx, jarLabel, jarX, u * 0.3, u * 0.072, '#ffffff', 0.95);

    if (!t.hands.length) {
      drawLabel(ctx, tUi('twinCatchFlyHint', lang), t.zones.splitX, h * 0.88, u * 0.062, '#fde047', 0.88);
    }

    if (endlessRef.current) {
      if (s.caught >= s.nextMilestone) {
        s.nextMilestone += ENDLESS_STEP;
        earnStarRef.current();
        burst(s.particles, jarX, u * 0.16, 50, CONFETTI_COLORS, 290);
        playSfx(() => playFanfare());
      }
    } else if (s.caught >= GOAL && !doneRef.current) {
      doneRef.current = true;
      burst(s.particles, jarX, u * 0.16, 55, CONFETTI_COLORS, 300);
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${activeTheme.emoji} 🫙 ✨` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="butterflycatch_intro"
      options={<EmojiPicker items={THEMES} value={theme} onChange={(id) => setTheme(id as ThemeId)} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      endlessMode={endlessMode}
      onEndlessToggle={(v) => {
        setEndlessMode(v);
        if (v) {
          doneRef.current = false;
          setDone(null);
          st.current.nextMilestone = (Math.floor(st.current.caught / ENDLESS_STEP) + 1) * ENDLESS_STEP;
        }
      }}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
