import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playPop, playSuccessChime } from '../../audio/sfx';
import {
  CONFETTI_COLORS,
  Particle,
  TwinCtx,
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  drawProgressBar,
  stepParticles,
} from './twinKit';

const ANIMALS = ['🐶', '🐱', '🐰', '🐼', '🦁', '🐸', '🐵', '🐘'];
const GOAL = 5;

interface St {
  hold: number;
  success: number;
  cooldown: number;
  idle: number;
  parade: { emoji: string; x: number }[];
  particles: Particle[];
}
const fresh = (): St => ({ hold: 0, success: 0, cooldown: 0, idle: 0, parade: [], particles: [] });

export const HighFiveGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());

  const restart = useCallback(() => {
    playPop(2);
    st.current = fresh();
    setDone(null);
  }, []);

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    s.cooldown = Math.max(0, s.cooldown - dt);
    s.idle += dt;
    // zone grows when kids need a little help
    const grow = s.idle > 10 ? 1.5 : 1;
    const zoneW = w * 0.3 * grow;
    const zx = w / 2 - zoneW / 2;
    const zy = h * 0.14;
    const zh = h * 0.7;

    const inZone = (x: number, y: number) => x > zx && x < zx + zoneW && y > zy && y < zy + zh;
    const leftIn = t.hands.some((hd) => hd.side === 'L' && inZone(hd.x, hd.y));
    const rightIn = t.hands.some((hd) => hd.side === 'R' && inZone(hd.x, hd.y));
    const both = leftIn && rightIn;
    const need = 0.4 / Math.max(0.6, t.speed);
    s.hold = both ? s.hold + dt : Math.max(0, s.hold - dt * 2);

    const celebrate = () => {
      const emoji = ANIMALS[s.parade.length % ANIMALS.length];
      s.parade.push({ emoji, x: -u * 0.2 });
      s.success = 1.2;
      s.cooldown = 1.6;
      s.hold = 0;
      s.idle = 0;
      burst(s.particles, w / 2, h / 2, 40, CONFETTI_COLORS, 260);
      playSuccessChime();
      if (s.parade.length >= GOAL) {
        playFanfare();
        setDone({ title: tUi('twinDoneTitle', lang), subtitle: s.parade.map((p) => p.emoji).join(' ') });
      }
    };
    if (s.cooldown <= 0 && s.hold >= need) celebrate();
    else if (s.cooldown <= 0 && s.idle > 18) celebrate(); // auto-help

    // magic zone
    s.success = Math.max(0, s.success - dt);
    const pulse = 1 + Math.sin(performance.now() / 260) * 0.06 + s.success * 0.25;
    ctx.save();
    ctx.fillStyle = both ? 'rgba(250,204,21,0.38)' : 'rgba(255,255,255,0.20)';
    ctx.strokeStyle = both ? '#facc15' : 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.roundRect(zx, zy, zoneW, zh, u * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawEmoji(ctx, '⭐', w / 2, h / 2, u * 0.4 * pulse, Math.sin(performance.now() / 700) * 0.2);
    drawEmoji(ctx, '👋', zx - u * 0.02, h * 0.18, u * 0.12, -0.3, leftIn ? 1 : 0.5);
    drawEmoji(ctx, '🤚', zx + zoneW + u * 0.02, h * 0.18, u * 0.12, 0.3, rightIn ? 1 : 0.5);
    drawProgressBar(ctx, w / 2 - u * 0.3, h * 0.88, u * 0.6, u * 0.05, s.hold / need, '#facc15');

    // animal parade
    s.parade.forEach((p, i) => {
      p.x = Math.min(w - u * 0.15 - i * u * 0.2, p.x + dt * w * 0.12);
      drawEmoji(ctx, p.emoji, p.x, h * 0.93 - Math.abs(Math.sin(performance.now() / 220 + i)) * u * 0.05, u * 0.15);
    });
    stepParticles(ctx, s.particles, dt);
    drawLabel(ctx, `${s.parade.length} / ${GOAL} 🐾`, w / 2, u * 0.08, u * 0.075);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="highfive_intro"
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
