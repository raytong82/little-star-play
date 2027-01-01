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
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const ANIMALS = ['🐶', '🐱', '🐰', '🐼', '🦁', '🐸', '🐵', '🐘'];
const GOAL = 10;
const ENDLESS_STEP = 6;

interface St {
  hold: number;
  success: number;
  cooldown: number;
  idle: number;
  nextMilestone: number;
  parade: { emoji: string; x: number }[];
  particles: Particle[];
}
const fresh = (): St => ({
  hold: 0,
  success: 0,
  cooldown: 0,
  idle: 0,
  nextMilestone: ENDLESS_STEP,
  parade: [],
  particles: [],
});

export const HighFiveGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [endlessMode, setEndlessMode] = useState(false);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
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

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    s.cooldown = Math.max(0, s.cooldown - dt);
    s.idle += dt;
    // zone grows when kids need a little help
    const grow = s.idle > 10 ? 1.5 : 1;
    const zoneW = Math.min(w * 0.75, Math.max(w * 0.3, t.zones.gapPx * 0.62) * grow);
    const zx = Math.max(u * 0.04, Math.min(w - zoneW - u * 0.04, t.zones.splitX - zoneW / 2));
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
      burst(s.particles, t.zones.splitX, t.zones.seatY, 40, CONFETTI_COLORS, 260);
      playSfx(() => playSuccessChime());
      if (endlessRef.current) {
        if (s.parade.length >= s.nextMilestone) {
          s.nextMilestone += ENDLESS_STEP;
          earnStarRef.current();
          playSfx(() => playFanfare());
          burst(s.particles, w * 0.5, h * 0.3, 45, CONFETTI_COLORS, 290);
        } else {
          playCue('cue_highfive', t.lang);
        }
      } else if (s.parade.length >= GOAL && !doneRef.current) {
        doneRef.current = true;
        playSfx(() => playFanfare());
        setDone({ title: tUi('twinDoneTitle', lang), subtitle: s.parade.slice(0, GOAL).map((p) => p.emoji).join(' ') });
      } else {
        playCue('cue_highfive', t.lang);
      }
    };
    if (s.cooldown <= 0 && s.hold >= need) celebrate();
    else if (s.cooldown <= 0 && s.idle > 18) celebrate(); // auto-help

    // magic zone (translucent overlay so kids see hands meeting)
    s.success = Math.max(0, s.success - dt);
    const pulse = 1 + Math.sin(performance.now() / 260) * 0.06 + s.success * 0.25;
    ctx.save();
    ctx.fillStyle = both ? 'rgba(250,204,21,0.24)' : 'rgba(255,255,255,0.14)';
    ctx.strokeStyle = both ? 'rgba(250,204,21,0.85)' : 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 5;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.roundRect(zx, zy, zoneW, zh, u * 0.08);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawEmoji(ctx, '⭐', t.zones.splitX, t.zones.seatY, u * 0.44 * pulse, Math.sin(performance.now() / 700) * 0.2, 0.96);
    drawEmoji(ctx, '👋', zx - u * 0.02, h * 0.18, u * 0.16, -0.3, leftIn ? 0.92 : 0.55);
    drawEmoji(ctx, '🤚', zx + zoneW + u * 0.02, h * 0.18, u * 0.16, 0.3, rightIn ? 0.92 : 0.55);
    drawProgressBar(ctx, w / 2 - u * 0.3, h * 0.88, u * 0.6, u * 0.05, s.hold / need, '#facc15');

    // animal parade (show up to last 8 so endless parade stays tidy)
    s.parade.slice(-8).forEach((p, i) => {
      p.x = Math.min(w - u * 0.15 - i * u * 0.22, p.x + dt * w * 0.12);
      drawEmoji(ctx, p.emoji, p.x, h * 0.91 - Math.abs(Math.sin(performance.now() / 220 + i)) * u * 0.05, u * 0.2, 0, 0.96);
    });
    stepParticles(ctx, s.particles, dt);
    const label = endlessRef.current ? `♾️ ${s.parade.length} 🐾` : `${Math.min(s.parade.length, GOAL)} / ${GOAL} 🐾`;
    drawLabel(ctx, label, w / 2, u * 0.08, u * 0.075);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="highfive_intro"
      speedLevel={level}
      onSpeedChange={setLevel}
      endlessMode={endlessMode}
      onEndlessToggle={(v) => {
        setEndlessMode(v);
        if (v) {
          doneRef.current = false;
          setDone(null);
          st.current.nextMilestone = (Math.floor(st.current.parade.length / ENDLESS_STEP) + 1) * ENDLESS_STEP;
        }
      }}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
