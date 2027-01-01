import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playNote, playPop } from '../../audio/sfx';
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
  handHit,
  playSfx,
  stepParticles,
} from './twinKit';

const SETS = [
  { id: 'bells', emoji: '🔔', notes: [261.6, 329.6, 392, 523.3] },
  { id: 'drums', emoji: '🥁', notes: [130.8, 164.8, 196, 261.6] },
  { id: 'piano', emoji: '🎹', notes: [293.7, 370, 440, 587.3] },
];
const GOAL = 10;
const ENDLESS_STEP = 8;
const PAD_COLORS = ['#38bdf8', '#60a5fa', '#f472b6', '#fb7185'];

interface St {
  glow: number[];
  cool: number[];
  last: Record<Side, number>;
  clock: number;
  idle: number;
  duets: number;
  nextMilestone: number;
  particles: Particle[];
}
const fresh = (): St => ({
  glow: [0, 0, 0, 0],
  cool: [0, 0, 0, 0],
  last: { L: -9, R: -9 },
  clock: 0,
  idle: 0,
  duets: 0,
  nextMilestone: ENDLESS_STEP,
  particles: [],
});

export const DuetBandGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [setId, setSetId] = useState('bells');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [endlessMode, setEndlessMode] = useState(false);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const setRef = useRef(setId);
  setRef.current = setId;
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
    const set = SETS.find((x) => x.id === setRef.current) ?? SETS[0];
    const r = u * 0.22;
    const y = t.zones.seatY;
    const clampPadX = (x: number) => Math.max(r + 6, Math.min(w - r - 6, x));
    const spanL = Math.max(r * 1.15, (t.zones.boundsL[1] - t.zones.boundsL[0]) * 0.25);
    const spanR = Math.max(r * 1.15, (t.zones.boundsR[1] - t.zones.boundsR[0]) * 0.25);
    const padXs = [
      clampPadX(t.zones.centerL - spanL),
      clampPadX(t.zones.centerL + spanL),
      clampPadX(t.zones.centerR - spanR),
      clampPadX(t.zones.centerR + spanR),
    ];
    s.clock += dt;
    s.idle += dt;

    const trigger = (i: number) => {
      const side: Side = i < 2 ? 'L' : 'R';
      s.glow[i] = 1;
      s.cool[i] = 0.45;
      s.last[side] = s.clock;
      s.idle = 0;
      playSfx(() => playNote(set.notes[i]));
      burst(s.particles, padXs[i], y, 10, [PAD_COLORS[i], '#fde047', '#ffffff'], 140);
      if (Math.abs(s.last.L - s.last.R) < 1) {
        s.duets += 1;
        s.last = { L: -9, R: -9 };
        burst(s.particles, t.zones.splitX, h * 0.3, 50, CONFETTI_COLORS, 300);
        set.notes.forEach((n, k) => window.setTimeout(() => playSfx(() => playNote(n * 1.5, 0.5)), k * 90));
        if (endlessRef.current) {
          if (s.duets >= s.nextMilestone) {
            s.nextMilestone += ENDLESS_STEP;
            earnStarRef.current();
            playSfx(() => playFanfare());
          }
        } else if (s.duets >= GOAL && !doneRef.current) {
          doneRef.current = true;
          playSfx(() => playFanfare());
          setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${set.emoji} x ${s.duets}` });
        }
      }
    };

    for (let i = 0; i < 4; i++) {
      s.glow[i] = Math.max(0, s.glow[i] - dt * 2.2);
      s.cool[i] = Math.max(0, s.cool[i] - dt);
      if (s.cool[i] <= 0 && handHit(t.hands, padXs[i], y, r * 0.72)) trigger(i);
    }
    // gentle auto-help: demo one pad that is waiting for a friend
    if (s.idle > 10 && !doneRef.current) {
      const waiting: Side = s.clock - s.last.L < 1 ? 'R' : 'L';
      trigger(waiting === 'L' ? 0 : 3);
    }

    // glowing hint on the pad that should be played next
    const hintSide: Side | null = s.clock - s.last.L < 1 ? 'R' : s.clock - s.last.R < 1 ? 'L' : null;
    for (let i = 0; i < 4; i++) {
      const cx = padXs[i];
      const side: Side = i < 2 ? 'L' : 'R';
      const hint = hintSide === side ? 0.5 + 0.5 * Math.sin(s.clock * 8) : 0;
      ctx.save();
      ctx.globalAlpha = 0.42 + s.glow[i] * 0.42;
      ctx.fillStyle = PAD_COLORS[i];
      ctx.beginPath();
      ctx.arc(cx, y, r * (1 + s.glow[i] * 0.2 + hint * 0.06), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 5;
      ctx.strokeStyle = hint > 0 ? '#fde047' : SIDE_COLOR[side];
      ctx.stroke();
      ctx.restore();
      drawEmoji(ctx, set.emoji, cx, y, r * 1.25, 0, 0.98);
    }
    stepParticles(ctx, s.particles, dt);
    const label = endlessRef.current ? `${set.emoji} ♾️ ${s.duets} 🎶` : `${set.emoji} ${Math.min(s.duets, GOAL)} / ${GOAL} 🎶`;
    drawLabel(ctx, label, w / 2, u * 0.1, u * 0.08);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="duetband_intro"
      options={<EmojiPicker items={SETS} value={setId} onChange={setSetId} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      endlessMode={endlessMode}
      onEndlessToggle={(v) => {
        setEndlessMode(v);
        if (v) {
          doneRef.current = false;
          setDone(null);
          st.current.nextMilestone = (Math.floor(st.current.duets / ENDLESS_STEP) + 1) * ENDLESS_STEP;
        }
      }}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
