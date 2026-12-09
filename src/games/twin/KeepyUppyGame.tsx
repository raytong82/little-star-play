import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playBalloonBoing, playFanfare, playPop } from '../../audio/sfx';
import { getArObjectOpacity } from '../../storage/arOpacityStore';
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
  handHit,
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const OBJECTS = [
  { id: '🎈', emoji: '🎈' },
  { id: '🫧', emoji: '🫧' },
  { id: '🏖️', emoji: '🏖️' },
  { id: '⭐', emoji: '⭐' },
  { id: '🦋', emoji: '🦋' },
];
const GOAL = 20;

interface St {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bumps: number;
  cooldown: number;
  idle: number;
  rainbow: number;
  spin: number;
  init: boolean;
  particles: Particle[];
}
const fresh = (): St => ({
  x: 0, y: 0, vx: 0, vy: 0, bumps: 0, cooldown: 0, idle: 0, rainbow: 0, spin: 0, init: false, particles: [],
});

export const KeepyUppyGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [obj, setObj] = useState('🎈');
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const objRef = useRef(obj);
  objRef.current = obj;
  const doneRef = useRef(false);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    doneRef.current = false;
    setDone(null);
  }, []);

  const bump = (s: St, vyBase: number, mult: number, x: number, y: number, cueLang: TwinCtx['lang']) => {
    s.vy = -vyBase * Math.sqrt(mult);
    s.cooldown = 0.35;
    s.idle = 0;
    s.bumps += 1;
    s.spin = 0.4;
    playSfx(() => playBalloonBoing(s.bumps));
    burst(s.particles, x, y, 12, CONFETTI_COLORS, 150);
    if (s.bumps % 5 === 0) {
      s.rainbow = 1.6;
      playSfx(() => playFanfare());
      playCue('cue_rainbow', cueLang);
    }
  };

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    const r = u * 0.18;
    const m = t.speed;
    if (!s.init) {
      s.init = true;
      s.x = t.zones.splitX;
      s.y = h * 0.3;
    }
    s.cooldown = Math.max(0, s.cooldown - dt);
    s.idle += dt;
    s.rainbow = Math.max(0, s.rainbow - dt);
    s.spin = Math.max(0, s.spin - dt);

    // feather-light physics
    s.vy += h * 0.28 * m * dt;
    const maxFall = h * 0.2 * m;
    if (s.vy > maxFall) s.vy = maxFall;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 1 - Math.min(1, 0.8 * dt);
    const wallMin = Math.max(r, t.zones.courtLeft);
    const wallMax = Math.min(w - r, t.zones.courtRight);
    if (s.x < wallMin) { s.x = wallMin; s.vx = Math.abs(s.vx); }
    if (s.x > wallMax) { s.x = wallMax; s.vx = -Math.abs(s.vx); }
    if (s.y < r) { s.y = r; s.vy = Math.abs(s.vy) * 0.5; }

    const floorY = h - r * 0.7;
    if (s.y > floorY) {
      s.y = floorY;
      s.vy = -h * 0.35 * Math.sqrt(m); // soft cloud cushion: never a fail
      s.cooldown = 0.2;
    }

    if (s.cooldown <= 0) {
      const hit = handHit(t.hands, s.x, s.y, r * 0.9);
      if (hit) {
        s.vx = Math.max(-w * 0.3, Math.min(w * 0.3, ((s.x - hit.x) / (r + hit.r)) * w * 0.45 + hit.vx * 0.15));
        bump(s, h * 0.6, m, s.x, s.y, t.lang);
      } else if (s.idle > 7 && s.y > h * 0.45) {
        // gentle auto-help: a puff of wind from the cloud
        s.vx = (t.zones.splitX - s.x) * 0.5;
        bump(s, h * 0.6, m, s.x, s.y, t.lang);
      }
    }

    // rainbow reward
    if (s.rainbow > 0) {
      const cols = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8', '#a78bfa'];
      ctx.save();
      ctx.globalAlpha = Math.min(0.75, s.rainbow) * getArObjectOpacity();
      cols.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = u * 0.045;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.95, w * 0.3 + i * u * 0.045, Math.PI, 0);
        ctx.stroke();
      });
      ctx.restore();
    }

    // translucent cloud cushion
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc((w / 8) * i, h + u * 0.02, u * 0.13 + (i % 2) * u * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }

    drawEmoji(ctx, objRef.current, s.x, s.y, r * 2.3, s.spin > 0 ? Math.sin(s.spin * 20) * 0.2 : 0, 0.98);
    stepParticles(ctx, s.particles, dt);
    drawLabel(ctx, `${tUi('twinTogether', lang)}  ${s.bumps} / ${GOAL}`, w / 2, u * 0.13, u * 0.075);

    if (s.bumps >= GOAL && !doneRef.current) {
      doneRef.current = true;
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${s.bumps} 🎈` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="keepyuppy_intro"
      options={<EmojiPicker items={OBJECTS} value={obj} onChange={setObj} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
