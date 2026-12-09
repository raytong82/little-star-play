import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playPop, playSuccessChime } from '../../audio/sfx';
import { getArObjectOpacity } from '../../storage/arOpacityStore';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
  SIDE_COLOR,
  Side,
  TwinCtx,
  TwinFace,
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

const STICKERS = [
  { id: '👑', emoji: '👑' },
  { id: '🐱', emoji: '🐱' },
  { id: '🐶', emoji: '🐶' },
];
// big, easy-to-read expressions only (reliable at ~1 metre)
const FACES = [
  { id: 'smile', emoji: '😁', test: (f: TwinFace) => f.smile > 0.45 },
  { id: 'open', emoji: '😮', test: (f: TwinFace) => f.mouthOpen > 0.4 },
  { id: 'tilt', emoji: '🙃', test: (f: TwinFace) => Math.abs(f.tilt) > 0.25 },
];
const ROUNDS = 4;
const HOLD = 0.6;

interface St {
  round: number;
  hold: number;
  roundTime: number;
  bridge: number;
  particles: Particle[];
}
const fresh = (): St => ({ round: 0, hold: 0, roundTime: 0, bridge: 0, particles: [] });

export const FaceTwinsGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [sticker, setSticker] = useState('👑');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const stickerRef = useRef(sticker);
  stickerRef.current = sticker;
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
    const target = FACES[s.round % FACES.length];
    s.roundTime += dt;
    s.bridge = Math.max(0, s.bridge - dt);

    const match: Record<Side, boolean> = { L: false, R: false };
    t.faces.forEach((f) => {
      match[f.side] = target.test(f);
      drawEmoji(ctx, stickerRef.current, f.foreheadX, f.foreheadY - f.size * 0.2, f.size * 0.78, f.tilt * 0.8, 0.96);
    });
    const both = match.L && match.R;
    s.hold = both ? s.hold + dt : Math.max(0, s.hold - dt * 1.5);
    const need = HOLD / Math.max(0.6, t.speed);

    if ((s.hold >= need || s.roundTime > 14) && !doneRef.current) {
      s.round += 1;
      s.hold = 0;
      s.roundTime = 0;
      s.bridge = 1.6;
      burst(s.particles, t.zones.splitX, h * 0.4, 50, CONFETTI_COLORS, 280);
      playSfx(() => playSuccessChime());
      if (s.round >= ROUNDS) {
        doneRef.current = true;
        playSfx(() => playFanfare());
        setDone({ title: tUi('twinDoneTitle', lang), subtitle: '😁 😮 🙃' });
      } else {
        playCue('cue_rainbow', t.lang);
      }
    }

    if (s.bridge > 0) {
      const cols = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8', '#a78bfa'];
      ctx.save();
      ctx.globalAlpha = Math.min(0.75, s.bridge) * getArObjectOpacity();
      cols.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = u * 0.04;
        ctx.beginPath();
        ctx.arc(t.zones.splitX, h * 0.75, Math.max(u * 0.25, t.zones.gapPx * 0.44) + i * u * 0.04, Math.PI, 0);
        ctx.stroke();
      });
      ctx.restore();
    }

    // target face + per-child tick
    const pulse = 1 + Math.sin(performance.now() / 250) * 0.06;
    drawEmoji(ctx, target.emoji, t.zones.splitX, h * 0.42, u * 0.42 * pulse, 0, 0.96);
    (['L', 'R'] as Side[]).forEach((side) => {
      const x = side === 'L' ? t.zones.centerL : t.zones.centerR;
      drawEmoji(ctx, match[side] ? '✅' : '⭕', x, h * 0.88, u * 0.16, 0, 0.96);
      ctx.strokeStyle = SIDE_COLOR[side];
    });
    drawProgressBar(ctx, t.zones.splitX - u * 0.3, h * 0.88, u * 0.6, u * 0.05, s.hold / need, '#facc15');
    stepParticles(ctx, s.particles, dt);
    drawLabel(ctx, `${Math.min(s.round, ROUNDS)} / ${ROUNDS} 🌈`, w / 2, u * 0.09, u * 0.075);
  };

  return (
    <TwinShell
      {...props}
      mode="faces"
      introClip="facetwins_intro"
      options={<EmojiPicker items={STICKERS} value={sticker} onChange={setSticker} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
