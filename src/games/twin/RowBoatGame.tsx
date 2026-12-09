import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playNote, playPop, playRinseSplash } from '../../audio/sfx';
import { getArObjectOpacity } from '../../storage/arOpacityStore';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
  SIDE_COLOR,
  TwinCtx,
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  drawProgressBar,
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const VEHICLES = [
  { id: '🚣', emoji: '🚣' },
  { id: '🚂', emoji: '🚂' },
  { id: '✈️', emoji: '✈️' },
];

interface St {
  progress: number;
  scroll: number;
  idle: number;
  oarL: number;
  oarR: number;
  sfxTimer: number;
  sparkTimer: number;
  turboCueCool: number;
  finishHold: number;
  particles: Particle[];
}

const fresh = (): St => ({
  progress: 0,
  scroll: 0,
  idle: 0,
  oarL: 0,
  oarR: 0,
  sfxTimer: 0,
  sparkTimer: 0,
  turboCueCool: 0,
  finishHold: 0,
  particles: [],
});

export const RowBoatGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [vehicle, setVehicle] = useState('🚣');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const vehicleRef = useRef(vehicle);
  vehicleRef.current = vehicle;
  const doneRef = useRef(false);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    doneRef.current = false;
    setDone(null);
  }, []);

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    s.sfxTimer = Math.max(0, s.sfxTimer - dt);
    s.sparkTimer = Math.max(0, s.sparkTimer - dt);
    s.turboCueCool = Math.max(0, s.turboCueCool - dt);

    const activeL = t.hands.some((hd) => hd.side === 'L' && hd.speed > 110) || t.motion.L > 0.14;
    const activeR = t.hands.some((hd) => hd.side === 'R' && hd.speed > 110) || t.motion.R > 0.14;
    const turbo = activeL && activeR;

    if (turbo && s.turboCueCool <= 0 && s.progress < 0.95) {
      s.turboCueCool = 6;
      playCue('cue_turbo', t.lang);
    }

    if (activeL) s.oarL += dt * 9;
    if (activeR) s.oarR += dt * 9;

    const baseRate = 0.028 * t.speed;
    let delta = 0;
    if (turbo) {
      delta = baseRate * 2;
      s.idle = 0;
    } else if (activeL || activeR) {
      delta = baseRate;
      s.idle = 0;
    } else {
      s.idle += dt;
    }

    const stepProg = turbo || activeL || activeR ? delta * dt : s.idle > 6 ? 0.025 * dt : 0;
    if (s.progress < 1) {
      s.progress = Math.min(1, s.progress + stepProg);
      s.scroll += (0.2 + (turbo ? 1.8 : activeL || activeR ? 1.0 : s.idle > 6 ? 0.6 : 0.15)) * dt * u * 0.4;
    }

    if ((activeL || activeR) && s.sparkTimer <= 0) {
      s.sparkTimer = 0.18;
      if (activeL) burst(s.particles, w * 0.34, h * 0.74, 8, [SIDE_COLOR.L, '#ffffff'], 140);
      if (activeR) burst(s.particles, w * 0.66, h * 0.74, 8, [SIDE_COLOR.R, '#ffffff'], 140);
      if (turbo) burst(s.particles, w * 0.5, h * 0.78, 12, CONFETTI_COLORS, 180);
    }

    if ((activeL || activeR) && s.sfxTimer <= 0) {
      s.sfxTimer = turbo ? 0.45 : 0.65;
      playSfx(() => {
        if (turbo) {
          playNote(392 + Math.round(s.progress * 5) * 44, 0.25);
        } else {
          playRinseSplash();
        }
      });
    }

    // Water / sky band along bottom
    const vEmoji = vehicleRef.current;
    const op = getArObjectOpacity();
    ctx.save();
    if (vEmoji === '🚣') {
      ctx.fillStyle = `rgba(14, 165, 233, ${(0.2 * op).toFixed(2)})`;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.strokeStyle = `rgba(255,255,255,${(0.65 * op).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.72 + Math.sin((x + s.scroll * 2) * 0.03) * u * 0.025;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (vEmoji === '🚂') {
      ctx.fillStyle = `rgba(120, 53, 15, ${(0.24 * op).toFixed(2)})`;
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
      ctx.fillStyle = `rgba(226, 232, 240, ${(0.68 * op).toFixed(2)})`;
      for (let i = 0; i < 10; i++) {
        const tx = ((i * w * 0.14 - (s.scroll % (w * 0.14)) + w * 1.4) % (w * 1.2)) - w * 0.1;
        ctx.fillRect(tx, h * 0.8, w * 0.06, u * 0.025);
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const cx = ((i * w * 0.35 - (s.scroll * 0.7) % (w * 0.35) + w * 1.4) % (w * 1.2)) - w * 0.1;
        drawEmoji(ctx, '☁️', cx, h * (0.28 + (i % 2) * 0.2), u * 0.22, 0, 0.78);
      }
    }
    ctx.restore();

    // Passing scenery friends (duck, dolphin, cloud)
    const friends = vEmoji === '✈️' ? ['☁️', '🦅', '🌈'] : ['🦆', '🐬', '☁️'];
    friends.forEach((fe, idx) => {
      const span = w + u * 0.5;
      const fx = w + u * 0.2 - ((s.scroll + idx * span * 0.35) % span);
      const fy = fe === '☁️' ? h * 0.26 : h * 0.77 + Math.sin(s.scroll * 0.04 + idx) * u * 0.02;
      drawEmoji(ctx, fe, fx, fy, u * 0.2, 0, 0.92);
    });

    // Turbo rainbow wake
    if (turbo) {
      const cols = ['#ef4444', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
      ctx.save();
      ctx.globalAlpha = 0.75 * op;
      cols.forEach((c, idx) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = u * 0.018;
        ctx.beginPath();
        ctx.moveTo(w * 0.2, h * 0.82 + idx * u * 0.015);
        ctx.lineTo(w * 0.8, h * 0.82 + idx * u * 0.015);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Swinging oars / paddles / wings
    const bx = w / 2;
    const by = h * 0.68 + Math.sin(performance.now() / 240) * u * 0.02;
    drawEmoji(ctx, '🪃', bx - u * 0.28, by + u * 0.05, u * 0.2, -0.5 + Math.sin(s.oarL) * 0.65, 0.96);
    drawEmoji(ctx, '🪃', bx + u * 0.28, by + u * 0.05, u * 0.2, 0.5 - Math.sin(s.oarR) * 0.65, 0.96);
    drawEmoji(ctx, vEmoji, bx, by, u * 0.4, (activeL ? 0.05 : 0) - (activeR ? 0.05 : 0), 0.98);

    if (s.idle > 6 && !activeL && !activeR && s.progress < 1) {
      drawEmoji(ctx, '💨', bx - u * 0.4, by, u * 0.2, 0, 0.92);
    }

    // Treasure island growing on horizon + top progress bar
    const islandSize = u * (0.18 + s.progress * 0.16);
    drawEmoji(ctx, '🏝️', w * 0.88, h * 0.3, islandSize, 0, 0.95);
    drawProgressBar(ctx, w * 0.2, u * 0.06, w * 0.6, u * 0.055, s.progress, turbo ? '#facc15' : '#38bdf8');
    drawEmoji(ctx, vEmoji, w * 0.2 + w * 0.6 * s.progress, u * 0.088, u * 0.12, 0, 0.96);
    drawEmoji(ctx, '🏝️', w * 0.82, u * 0.088, u * 0.12, 0, 0.96);

    if (s.progress >= 1) {
      s.finishHold += dt;
      drawEmoji(ctx, '👑', w / 2 - u * 0.14, h * 0.44, u * 0.3, 0, 0.98);
      drawEmoji(ctx, '💰', w / 2 + u * 0.14, h * 0.46, u * 0.3, 0, 0.98);
      if (!doneRef.current) {
        doneRef.current = true;
        burst(s.particles, w / 2, h * 0.45, 55, CONFETTI_COLORS, 300);
        playSfx(() => playFanfare());
        window.setTimeout(() => {
          setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${vEmoji} 🏝️ 👑` });
        }, 1200);
      }
    } else if (!activeL && !activeR) {
      drawLabel(ctx, tUi('twinRowHint', lang), w / 2, u * 0.2, u * 0.065, '#fde047');
    }

    stepParticles(ctx, s.particles, dt);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      hideCheck
      introClip="rowboat_intro"
      options={<EmojiPicker items={VEHICLES} value={vehicle} onChange={setVehicle} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
