import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playChomp, playFanfare, playPop } from '../../audio/sfx';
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
  playSfx,
  stepParticles,
} from './twinKit';

const HATS = [
  { id: '🦖', emoji: '🦖' },
  { id: '🐼', emoji: '🐼' },
  { id: '🐰', emoji: '🐰' },
];
const FRUITS = ['🍎', '🍌', '🍓', '🍇', '🍉', '🍊'];
const GOAL = 6;
const OPEN = 0.35;

interface SideSt {
  p: number;
  eaten: number;
  wait: number;
  fruit: number;
  x: number;
  y: number;
  chomp: number;
}
interface St {
  L: SideSt;
  R: SideSt;
  hatch: number;
  particles: Particle[];
}
const side0 = (): SideSt => ({ p: 0, eaten: 0, wait: 0, fruit: 0, x: 0, y: 0, chomp: 0 });
const fresh = (): St => ({ L: side0(), R: side0(), hatch: 0, particles: [] });

export const TwinDinosGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [hat, setHat] = useState('🦖');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const hatRef = useRef(hat);
  hatRef.current = hat;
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
    (['L', 'R'] as Side[]).forEach((side) => {
      const ss = s[side];
      const face = t.faces.find((f) => f.side === side);
      const homeX = side === 'L' ? t.zones.centerL : t.zones.centerR;
      const mx = face ? face.mouthX : homeX;
      const my = face ? face.mouthY : t.zones.seatY;
      ss.x += (mx - ss.x) * Math.min(1, dt * 6);
      ss.y = ss.y === 0 ? my : ss.y;
      ss.chomp = Math.max(0, ss.chomp - dt);

      if (ss.eaten >= GOAL) {
        drawEmoji(ctx, '🥚', homeX, h * 0.55, u * 0.36, Math.sin(performance.now() / 120) * 0.15 * (s.hatch > 0 ? 1 : 0.4), 0.96);
        drawLabel(ctx, '🎉', homeX, h * 0.8, u * 0.12);
      } else {
        if (face) {
          ss.p = Math.min(1, ss.p + dt * 0.14 * t.speed);
          const fy = h * 0.14 + (my - u * 0.1 - h * 0.14) * ss.p;
          ss.y += (fy - ss.y) * Math.min(1, dt * 8);
          ss.wait = ss.p >= 1 ? ss.wait + dt : 0;
          const open = face.mouthOpen > OPEN;
          const chompNow = ss.p > 0.7 && (open || ss.wait > 6);
          if (chompNow) {
            ss.eaten += 1;
            ss.p = 0;
            ss.wait = 0;
            ss.fruit += 1;
            ss.chomp = 0.35;
            ss.y = h * 0.14;
            playSfx(() => playChomp());
            burst(s.particles, mx, my, 16, [SIDE_COLOR[side], '#fde047', '#ffffff'], 190);
          }
          // open-wide hint ring around the mouth
          if (ss.p > 0.7 && !open) {
            ctx.save();
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
            ctx.lineWidth = 4;
            ctx.setLineDash([8, 8]);
            ctx.beginPath();
            ctx.arc(mx, my, u * (0.12 + 0.02 * Math.sin(performance.now() / 150)), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        const bob = ss.p >= 1 ? Math.sin(performance.now() / 180) * u * 0.02 : 0;
        drawEmoji(ctx, FRUITS[ss.fruit % FRUITS.length], ss.x, ss.y + bob, u * (0.28 + ss.chomp * 0.2), 0, 0.96);
      }
      if (face) {
        drawEmoji(ctx, hatRef.current, face.foreheadX, face.foreheadY - face.size * 0.15, face.size * 0.88, face.tilt * 0.8, 0.96);
      }
      // little progress eggs
      const bx = side === 'L' ? w * 0.06 : w * 0.56;
      for (let i = 0; i < GOAL; i++) {
        drawEmoji(ctx, i < ss.eaten ? '⭐' : '▫️', bx + i * w * 0.07, u * 0.14, u * 0.08, 0, 0.96);
      }
    });

    if (s.L.eaten >= GOAL && s.R.eaten >= GOAL) {
      s.hatch += dt;
      if (s.hatch > 1.2 && !doneRef.current) {
        doneRef.current = true;
        burst(s.particles, w / 2, h / 2, 60, CONFETTI_COLORS, 300);
        playSfx(() => playFanfare());
        setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${hatRef.current} 🥚` });
      }
    }
    stepParticles(ctx, s.particles, dt);
    if (!t.faces.length) drawLabel(ctx, tUi('twinHintDino', lang), w / 2, h * 0.5, u * 0.08);
  };

  return (
    <TwinShell
      {...props}
      mode="faces"
      introClip="twindinos_intro"
      options={<EmojiPicker items={HATS} value={hat} onChange={setHat} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
