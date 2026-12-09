import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playPop, playSuccessChime } from '../../audio/sfx';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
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

const GIFTS = [
  { id: '🎁', emoji: '🎁' },
  { id: '🧸', emoji: '🧸' },
  { id: '🍎', emoji: '🍎' },
  { id: '🎈', emoji: '🎈' },
];
const SURPRISES = ['🧸', '🚗', '🦄', '🪀', '🍭', '🐥'];
const GOAL = 3;

interface St {
  holder: Side;
  flying: boolean;
  from: Side;
  prog: number;
  wait: number;
  passes: number;
  surprises: string[];
  reveal: { emoji: string; t: number } | null;
  particles: Particle[];
}
const fresh = (): St => ({
  holder: 'L', flying: false, from: 'L', prog: 0, wait: 0, passes: 0, surprises: [], reveal: null, particles: [],
});

export const PassPresentGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [gift, setGift] = useState('🎁');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const giftRef = useRef(gift);
  giftRef.current = gift;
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
    const xOf = (side: Side) => (side === 'L' ? t.zones.centerL : t.zones.centerR);
    const baseY = t.zones.seatY;
    const bob = Math.sin(performance.now() / 380) * u * 0.02;
    let gx = xOf(s.holder);
    let gy = baseY + bob;

    if (!s.flying) {
      s.wait += dt;
      const hit = handHit(t.hands, gx, gy, u * 0.16, s.holder);
      if (hit || s.wait > 8) {
        s.flying = true;
        s.from = s.holder;
        s.prog = 0;
        playSfx(() => playPop(3));
      }
    } else {
      s.prog += dt * 0.6 * t.speed;
      const p = Math.min(1, s.prog);
      const other: Side = s.from === 'L' ? 'R' : 'L';
      gx = xOf(s.from) + (xOf(other) - xOf(s.from)) * p;
      gy = baseY - Math.sin(p * Math.PI) * h * 0.3;
      if (p >= 1) {
        s.flying = false;
        s.holder = other;
        s.wait = 0;
        s.passes += 1;
        burst(s.particles, gx, baseY, 14, CONFETTI_COLORS, 150);
        playSfx(() => playSuccessChime());
        if (s.passes % 3 === 0) {
          const e = SURPRISES[s.surprises.length % SURPRISES.length];
          s.surprises.push(e);
          s.reveal = { emoji: e, t: 2 };
          burst(s.particles, t.zones.splitX, h / 2, 46, CONFETTI_COLORS, 280);
          playSfx(() => playFanfare());
          if (s.surprises.length >= GOAL && !doneRef.current) {
            doneRef.current = true;
            setDone({ title: tUi('twinDoneTitle', lang), subtitle: s.surprises.join(' ') });
          }
        }
      }
    }

    // arrow hint toward the holder's friend
    if (!s.flying) {
      const dir = s.holder === 'L' ? 1 : -1;
      drawEmoji(ctx, dir > 0 ? '👉' : '👈', gx + dir * u * 0.25, baseY, u * 0.18 + bob, 0, 0.92);
    }
    if (s.reveal) {
      s.reveal.t -= dt;
      drawEmoji(ctx, s.reveal.emoji, t.zones.splitX, h / 2 - u * 0.05, u * 0.52 * Math.min(1, 1.4 - s.reveal.t * 0.3), 0, 0.98);
      if (s.reveal.t <= 0) s.reveal = null;
    }
    drawEmoji(ctx, giftRef.current, gx, gy, u * 0.36, s.flying ? s.prog * 8 : Math.sin(performance.now() / 500) * 0.1, 0.98);
    stepParticles(ctx, s.particles, dt);
    drawLabel(ctx, `${s.surprises.join('')}  ${s.passes % 3}/3 🎁`, w / 2, u * 0.1, u * 0.08);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="passpresent_intro"
      options={<EmojiPicker items={GIFTS} value={gift} onChange={setGift} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
