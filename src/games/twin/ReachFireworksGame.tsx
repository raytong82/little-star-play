import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playBlowSparkle, playFanfare, playPop, playSuccessChime } from '../../audio/sfx';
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
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const SHAPES = [
  { id: '⭐', emoji: '⭐' },
  { id: '💖', emoji: '💖' },
  { id: '🌈', emoji: '🌈' },
  { id: '🐾', emoji: '🐾' },
];
const GOAL = 18;
const ENDLESS_STEP = 10;

interface Rocket {
  x: number;
  y: number;
  ty: number;
  vy: number;
  color: string;
  mega: boolean;
}

interface BurstEmoji {
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

interface St {
  launched: number;
  nextMilestone: number;
  clock: number;
  idle: number;
  cool: Record<Side, number>;
  lastAt: Record<Side, number>;
  megaCool: number;
  rockets: Rocket[];
  burstEmojis: BurstEmoji[];
  particles: Particle[];
}

const fresh = (): St => ({
  launched: 0,
  nextMilestone: ENDLESS_STEP,
  clock: 0,
  idle: 0,
  cool: { L: 0, R: 0 },
  lastAt: { L: -9, R: -9 },
  megaCool: 0,
  rockets: [],
  burstEmojis: [],
  particles: [],
});

export const ReachFireworksGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [shape, setShape] = useState('⭐');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [endlessMode, setEndlessMode] = useState(false);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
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

  const explode = (s: St, x: number, y: number, color: string, mega: boolean, u: number) => {
    const count = mega ? 12 : 8;
    const speed = mega ? u * 0.65 : u * 0.45;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      s.burstEmojis.push({
        emoji: shapeRef.current,
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 1.2,
        size: mega ? u * 0.2 : u * 0.15,
      });
    }
    burst(
      s.particles,
      x,
      y,
      mega ? 50 : 24,
      mega ? CONFETTI_COLORS : [color, '#fde047', '#ffffff'],
      mega ? 300 : 210,
    );
    playSfx(() => {
      if (mega) playSuccessChime();
      else {
        playPop(3);
        playBlowSparkle(0.9);
      }
    });
  };

  const launchRocket = (s: St, x: number, startY: number, ty: number, color: string, mega: boolean, h: number) => {
    s.rockets.push({
      x,
      y: startY,
      ty,
      vy: -h * (mega ? 1.0 : 0.85),
      color,
      mega,
    });
  };

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    s.clock += dt;
    s.idle += dt;
    s.megaCool = Math.max(0, s.megaCool - dt);

    // Light translucent twilight sky + twinkling stars
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) {
      const sx = (((i * 73 + 19) % 100) / 100) * w;
      const sy = (((i * 41 + 11) % 85) / 100) * h;
      const alpha = 0.28 + 0.45 * Math.abs(Math.sin(s.clock * 2.2 + i));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing upper launch zone
    const zoneH = h * 0.48;
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.06)';
    ctx.fillRect(0, 0, w, zoneH);
    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, zoneH);
    ctx.lineTo(w, zoneH);
    ctx.stroke();
    ctx.restore();

    drawLabel(ctx, `⬆️  ${tUi('twinReachUp', lang)}  ⬆️`, w / 2, zoneH - u * 0.05, u * 0.06, '#fde047', 0.88);

    // Check high hands per side
    (['L', 'R'] as Side[]).forEach((side) => {
      s.cool[side] = Math.max(0, s.cool[side] - dt);
      const highHand = t.hands.find((hd) => hd.side === side && hd.y < zoneH);
      if (highHand && s.cool[side] <= 0 && !doneRef.current) {
        s.cool[side] = 1.1 / Math.max(0.75, Math.sqrt(t.speed));
        s.lastAt[side] = s.clock;
        s.launched += 1;
        s.idle = 0;
        launchRocket(
          s,
          highHand.x,
          h * 0.86,
          h * (0.2 + Math.random() * 0.18),
          SIDE_COLOR[side],
          false,
          h,
        );
      }
    });

    // Both raised within 1.2s -> MEGA FIREWORK!
    if (s.megaCool <= 0 && Math.abs(s.lastAt.L - s.lastAt.R) <= 1.2 && s.lastAt.L > 0 && s.lastAt.R > 0) {
      s.megaCool = 2.0;
      s.lastAt = { L: -9, R: -9 };
      s.launched += 2;
      launchRocket(s, w / 2, h * 0.9, h * 0.25, '#fde047', true, h);
      playCue('cue_mega_firework', t.lang);
    }

    // Auto-help surprise shooting star
    if (s.idle > 8 && !doneRef.current) {
      s.idle = 0;
      s.launched += 1;
      const rx = w * (0.25 + Math.random() * 0.5);
      launchRocket(s, rx, h * 0.88, h * 0.24, '#fde047', false, h);
    }

    // Step rockets
    for (let i = s.rockets.length - 1; i >= 0; i--) {
      const rk = s.rockets[i];
      rk.y += rk.vy * dt * Math.max(0.8, Math.sqrt(t.speed));
      drawEmoji(ctx, '🎆', rk.x, rk.y, u * (rk.mega ? 0.2 : 0.18), 0, 0.98);
      burst(s.particles, rk.x, rk.y + u * 0.04, 1, [rk.color, '#fde047'], 70);
      if (rk.y <= rk.ty) {
        explode(s, rk.x, rk.y, rk.color, rk.mega, u);
        s.rockets.splice(i, 1);
      }
    }

    // Step shape burst emojis
    for (let i = s.burstEmojis.length - 1; i >= 0; i--) {
      const b = s.burstEmojis[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 120 * dt;
      b.life -= dt;
      if (b.life <= 0) {
        s.burstEmojis.splice(i, 1);
        continue;
      }
      drawEmoji(ctx, b.emoji, b.x, b.y, b.size, b.life * 3, Math.min(0.98, b.life));
    }

    stepParticles(ctx, s.particles, dt, 0.85);
    const label = endlessRef.current ? `♾️ ${s.launched} ${shapeRef.current}` : `${Math.min(s.launched, GOAL)} / ${GOAL} ${shapeRef.current}`;
    drawLabel(ctx, label, w / 2, u * 0.1, u * 0.08, '#ffffff', 0.95);

    if (endlessRef.current) {
      if (s.launched >= s.nextMilestone) {
        s.nextMilestone += ENDLESS_STEP;
        earnStarRef.current();
        burst(s.particles, w / 2, h * 0.35, 55, CONFETTI_COLORS, 300);
        playSfx(() => playFanfare());
      }
    } else if (s.launched >= GOAL && !doneRef.current) {
      doneRef.current = true;
      burst(s.particles, w / 2, h * 0.35, 60, CONFETTI_COLORS, 320);
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${shapeRef.current} 🎆` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="reachfireworks_intro"
      options={<EmojiPicker items={SHAPES} value={shape} onChange={setShape} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      endlessMode={endlessMode}
      onEndlessToggle={(v) => {
        setEndlessMode(v);
        if (v) {
          doneRef.current = false;
          setDone(null);
          st.current.nextMilestone = (Math.floor(st.current.launched / ENDLESS_STEP) + 1) * ENDLESS_STEP;
        }
      }}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
