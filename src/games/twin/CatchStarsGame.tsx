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
  drawProgressBar,
  playSfx,
  stepParticles,
} from './twinKit';

const ITEMS = [
  { id: '⭐', emoji: '⭐' },
  { id: '🍓', emoji: '🍓' },
  { id: '❄️', emoji: '❄️' },
];
const GOAL = 14;

interface Falling {
  x: number;
  y: number;
  vy: number;
  vx: number;
  lane: Side | 'C';
  bonus: boolean;
  bounced: boolean;
}

interface St {
  basketX: Record<Side, number>;
  noHand: Record<Side, number>;
  init: boolean;
  items: Falling[];
  spawnTimer: number;
  count: number;
  caught: number;
  jarGlow: number;
  particles: Particle[];
}

const fresh = (): St => ({
  basketX: { L: 0, R: 0 },
  noHand: { L: 0, R: 0 },
  init: false,
  items: [],
  spawnTimer: 0.3,
  count: 0,
  caught: 0,
  jarGlow: 0,
  particles: [],
});

export const CatchStarsGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [itemEmoji, setItemEmoji] = useState('⭐');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const itemRef = useRef(itemEmoji);
  itemRef.current = itemEmoji;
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
    if (!s.init) {
      s.init = true;
      s.basketX = { L: t.zones.centerL, R: t.zones.centerR };
    }
    s.jarGlow = Math.max(0, s.jarGlow - dt);

    const by = h * 0.8;
    const bounds: Record<Side, [number, number]> = {
      L: t.zones.boundsL,
      R: t.zones.boundsR,
    };

    // Update baskets from hand X or gentle auto-help when no hand on side for >5s
    (['L', 'R'] as Side[]).forEach((side) => {
      const [minX, maxX] = bounds[side];
      s.basketX[side] = Math.max(minX, Math.min(maxX, s.basketX[side]));
      const hd = t.hands.find((x) => x.side === side);
      if (hd) {
        s.noHand[side] = 0;
        const clamped = Math.max(minX, Math.min(maxX, hd.x));
        s.basketX[side] += (clamped - s.basketX[side]) * Math.min(1, dt * 8);
      } else {
        s.noHand[side] += dt;
        if (s.noHand[side] > 5) {
          const targetItem = s.items
            .filter((it) => !it.bounced && (it.lane === side || it.lane === 'C'))
            .sort((a, b) => b.y - a.y)[0];
          if (targetItem) {
            const clamped = Math.max(minX, Math.min(maxX, targetItem.x));
            s.basketX[side] += (clamped - s.basketX[side]) * Math.min(1, dt * 3);
          }
        }
      }
    });

    // Spawn giant slow stars / strawberries / snowflakes
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0 && s.items.length < 5) {
      s.spawnTimer = 1.4 / Math.max(0.7, t.speed);
      s.count += 1;
      const isBonus = s.count % 5 === 0;
      const lane: Side | 'C' = isBonus ? 'C' : s.count % 2 === 0 ? 'L' : 'R';
      const [lMin, lMax] = bounds.L;
      const [rMin, rMax] = bounds.R;
      const x =
        lane === 'C'
          ? t.zones.splitX + (Math.random() - 0.5) * u * 0.14
          : lane === 'L'
            ? lMin + Math.random() * Math.max(20, lMax - lMin)
            : rMin + Math.random() * Math.max(20, rMax - rMin);
      s.items.push({
        x,
        y: -u * 0.1,
        vy: h * (0.18 + Math.random() * 0.05) * t.speed,
        vx: 0,
        lane,
        bonus: isBonus,
        bounced: false,
      });
    }

    // Bottom cloud cushions (soft bounce on miss, zero penalty)
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc((w / 8) * i, h + u * 0.03, u * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Update falling items
    const catchW = u * 0.22;
    const catchH = u * 0.15;
    for (let i = s.items.length - 1; i >= 0; i--) {
      const it = s.items[i];
      if (!it.bounced && it.y > h * 0.55) {
        // Subtle magnet pull toward nearest basket
        const nearSide: Side =
          Math.abs(it.x - s.basketX.L) <= Math.abs(it.x - s.basketX.R) ? 'L' : 'R';
        it.x += (s.basketX[nearSide] - it.x) * Math.min(1, dt * 1.4);
      }
      it.x += it.vx * dt;
      it.y += it.vy * dt;

      if (!it.bounced) {
        const hitL = Math.abs(it.x - s.basketX.L) < catchW && Math.abs(it.y - by) < catchH;
        const hitR = Math.abs(it.x - s.basketX.R) < catchW && Math.abs(it.y - by) < catchH;
        if (hitL || hitR) {
          s.caught += it.bonus ? 2 : 1;
          s.jarGlow = 0.6;
          const bx = hitL ? s.basketX.L : s.basketX.R;
          burst(
            s.particles,
            bx,
            by,
            it.bonus ? 26 : 16,
            [hitL ? SIDE_COLOR.L : SIDE_COLOR.R, '#fde047', '#ffffff'],
            190,
          );
          playSfx(() => playNote(349.2 + (s.caught % 7) * 52, 0.34));
          s.items.splice(i, 1);
          continue;
        }
        if (it.y > h - u * 0.04) {
          it.bounced = true;
          it.vy = -h * 0.18;
          it.vx = (it.x < w / 2 ? -1 : 1) * w * 0.08;
        }
      } else {
        it.vy += h * 0.45 * dt;
      }

      if (it.y > h + u * 0.15) {
        s.items.splice(i, 1);
      } else {
        drawEmoji(
          ctx,
          it.bonus ? '🌟' : itemRef.current,
          it.x,
          it.y,
          u * (it.bonus ? 0.34 : 0.28),
          Math.sin(it.y * 0.025) * 0.18,
          it.bounced ? 0.36 : 0.56,
        );
      }
    }

    // Draw wide glowing baskets/clouds
    (['L', 'R'] as Side[]).forEach((side) => {
      const bx = s.basketX[side];
      ctx.save();
      ctx.fillStyle = side === 'L' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(244, 114, 182, 0.22)';
      ctx.strokeStyle = SIDE_COLOR[side];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx - u * 0.2, by - u * 0.08, u * 0.4, u * 0.16, u * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawEmoji(ctx, '🧺', bx, by, u * 0.26, 0, 0.58);
    });

    // Top-center Magic Jar & counter
    const jarX = t.zones.splitX;
    const jarScale = 1 + s.jarGlow * 0.3;
    drawEmoji(ctx, '🫙', jarX, u * 0.12, u * 0.22 * jarScale, 0, 0.58);
    drawProgressBar(ctx, jarX - u * 0.22, u * 0.23, u * 0.44, u * 0.045, s.caught / GOAL, '#fde047');
    drawLabel(ctx, `${Math.min(s.caught, GOAL)} / ${GOAL} ${itemRef.current}`, jarX, u * 0.33, u * 0.07);
    if (!t.hands.length) {
      drawLabel(ctx, tUi('twinCatchHint', lang), jarX, h * 0.52, u * 0.062, '#fde047');
    }

    stepParticles(ctx, s.particles, dt);

    if (s.caught >= GOAL && !doneRef.current) {
      doneRef.current = true;
      burst(s.particles, jarX, u * 0.16, 55, CONFETTI_COLORS, 300);
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${itemRef.current} 🫙 ✨` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="catchstars_intro"
      options={<EmojiPicker items={ITEMS} value={itemEmoji} onChange={setItemEmoji} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
