import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playNote, playPop } from '../../audio/sfx';
import { getArObjectOpacity } from '../../storage/arOpacityStore';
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

const VEHICLES = [
  { id: '✈️', emoji: '✈️', item: '⭐' },
  { id: '🚗', emoji: '🚗', item: '🪙' },
  { id: '🐳', emoji: '🐳', item: '🫧' },
];
const GOAL = 12;

interface Drop {
  side: Side;
  x: number;
  y: number;
  vy: number;
  emoji: string;
}

interface St {
  x: Record<Side, number>;
  bank: Record<Side, number>;
  init: boolean;
  drops: Drop[];
  spawnTimer: number;
  caught: number;
  idle: number;
  particles: Particle[];
}

const fresh = (): St => ({
  x: { L: 0, R: 0 },
  bank: { L: 0, R: 0 },
  init: false,
  drops: [],
  spawnTimer: 0.4,
  caught: 0,
  idle: 0,
  particles: [],
});

export const TiltFlyGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [vehicle, setVehicle] = useState('✈️');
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
    const def = VEHICLES.find((v) => v.id === vehicleRef.current) ?? VEHICLES[0];

    if (!s.init) {
      s.init = true;
      s.x = { L: t.zones.centerL, R: t.zones.centerR };
    }
    s.idle += dt;

    const vyBase = h * 0.76;
    (['L', 'R'] as Side[]).forEach((side) => {
      const face = t.faces.find((f) => f.side === side);
      const [minX, maxX] = side === 'L' ? t.zones.boundsL : t.zones.boundsR;
      s.x[side] = Math.max(minX, Math.min(maxX, s.x[side]));
      let targetBank = 0;
      if (face && Math.abs(face.tilt) > 0.06) {
        const steer = Math.max(-0.6, Math.min(0.6, face.tilt));
        s.x[side] = Math.max(minX, Math.min(maxX, s.x[side] + steer * w * 0.75 * dt));
        targetBank = steer * 0.7;
      }
      s.bank[side] += (targetBank - s.bank[side]) * Math.min(1, dt * 8);
    });

    // Spawn large slow collectibles in both lanes
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0 && s.drops.length < 4) {
      s.spawnTimer = 1.65 / Math.max(0.7, t.speed);
      const side: Side = s.drops.filter((d) => d.side === 'L').length <= s.drops.filter((d) => d.side === 'R').length ? 'L' : 'R';
      const [minX, maxX] = side === 'L' ? t.zones.boundsL : t.zones.boundsR;
      s.drops.push({
        side,
        x: minX + Math.random() * Math.max(20, maxX - minX),
        y: -u * 0.1,
        vy: h * (0.16 + Math.random() * 0.05) * t.speed,
        emoji: def.item,
      });
    }

    // Update collectibles
    const catchR = u * 0.18;
    for (let i = s.drops.length - 1; i >= 0; i--) {
      const d = s.drops[i];
      d.y += d.vy * dt;
      const vx = s.x[d.side];
      const dist = Math.hypot(vx - d.x, vyBase - d.y);

      // Gentle magnet pull when near OR auto-help when idle > 7s
      if (dist < u * 0.32 || s.idle > 7) {
        d.x += (vx - d.x) * Math.min(1, dt * (s.idle > 7 ? 3.2 : 1.8));
      }

      if (Math.hypot(vx - d.x, vyBase - d.y) < catchR) {
        s.caught += 1;
        s.idle = 0;
        burst(s.particles, d.x, vyBase, 18, [SIDE_COLOR[d.side], '#fde047', '#ffffff'], 190);
        playSfx(() => playNote(392 + (s.caught % 6) * 55, 0.32));
        s.drops.splice(i, 1);
        continue;
      }

      if (d.y > h + u * 0.14) {
        s.drops.splice(i, 1);
      } else {
        drawEmoji(ctx, d.emoji, d.x, d.y, u * 0.28, Math.sin(d.y * 0.02) * 0.2, 0.98);
      }
    }

    // Draw Left & Right piloted vehicles
    const ringAlpha = 0.85 * getArObjectOpacity();
    (['L', 'R'] as Side[]).forEach((side) => {
      const vx = s.x[side];
      ctx.save();
      ctx.globalAlpha = ringAlpha;
      ctx.strokeStyle = SIDE_COLOR[side];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(vx, vyBase, u * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawEmoji(ctx, def.emoji, vx, vyBase, u * 0.3, s.bank[side], 0.98);
    });

    stepParticles(ctx, s.particles, dt);
    drawLabel(ctx, `${Math.min(s.caught, GOAL)} / ${GOAL} ${def.item}`, w / 2, u * 0.1, u * 0.08);
    if (t.faces.length === 0) {
      drawLabel(ctx, tUi('twinTiltHint', lang), w / 2, h * 0.5, u * 0.065, '#fde047');
    }

    if (s.caught >= GOAL && !doneRef.current) {
      doneRef.current = true;
      burst(s.particles, w / 2, h * 0.45, 55, CONFETTI_COLORS, 300);
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${def.emoji} ${def.item}` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="faces"
      introClip="tiltfly_intro"
      options={<EmojiPicker items={VEHICLES} value={vehicle} onChange={setVehicle} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
