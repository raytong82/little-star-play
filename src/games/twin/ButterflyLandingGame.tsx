import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playBlowSparkle, playFanfare, playNote, playPop } from '../../audio/sfx';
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

const CRITTERS = [
  { id: '🦋', emoji: '🦋' },
  { id: '🐝', emoji: '🐝' },
  { id: '🐞', emoji: '🐞' },
  { id: '🧚', emoji: '🧚' },
];
const GOAL = 5;

interface CritterSt {
  x: number;
  y: number;
  ring: number;
  perched: number;
  cool: number;
  angleOffset: number;
  init: boolean;
}

interface St {
  L: CritterSt;
  R: CritterSt;
  clock: number;
  idle: number;
  landings: number;
  doubleDone: boolean;
  flowerBoost: number;
  particles: Particle[];
}

const critter0 = (offset: number): CritterSt => ({
  x: 0,
  y: 0,
  ring: 0,
  perched: 0,
  cool: 0,
  angleOffset: offset,
  init: false,
});

const fresh = (): St => ({
  L: critter0(0),
  R: critter0(2.1),
  clock: 0,
  idle: 0,
  landings: 0,
  doubleDone: false,
  flowerBoost: 0,
  particles: [],
});

export const ButterflyLandingGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [critter, setCritter] = useState('🦋');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const critterRef = useRef(critter);
  critterRef.current = critter;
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
    s.clock += dt;
    s.idle += dt;
    s.flowerBoost = Math.max(0, s.flowerBoost - dt);

    (['L', 'R'] as Side[]).forEach((side) => {
      const c = s[side];
      const homeX = side === 'L' ? t.zones.centerL : t.zones.centerR;
      const homeY = t.zones.seatY;
      const sideBounds = side === 'L' ? t.zones.boundsL : t.zones.boundsR;
      const ampX = Math.max(w * 0.08, (sideBounds[1] - sideBounds[0]) * 0.34);
      if (!c.init) {
        c.init = true;
        c.x = homeX;
        c.y = homeY;
      }
      c.cool = Math.max(0, c.cool - dt);

      // Find matching hand on this child's half
      const sideHands = t.hands.filter((hd) => hd.side === side);
      const stillHand = sideHands.find((hd) => hd.speed < 130);
      const fastHand = sideHands.find((hd) => hd.speed > 380);

      if (c.perched > 0) {
        c.perched -= dt;
        if (stillHand) {
          c.x += (stillHand.x - c.x) * Math.min(1, dt * 8);
          c.y += (stillHand.y - u * 0.04 - c.y) * Math.min(1, dt * 8);
        }
        if (Math.random() < 0.25) {
          burst(s.particles, c.x, c.y, 2, [SIDE_COLOR[side], '#fde047', '#ffffff'], 90);
        }
        if (c.perched <= 0) {
          c.cool = 1.4;
          c.ring = 0;
          burst(s.particles, c.x, c.y, 18, CONFETTI_COLORS, 180);
        }
      } else if (stillHand && c.cool <= 0) {
        const d = Math.hypot(stillHand.x - c.x, stillHand.y - c.y);
        c.x += (stillHand.x - c.x) * Math.min(1, dt * 2.4 * t.speed);
        c.y += (stillHand.y - u * 0.04 - c.y) * Math.min(1, dt * 2.4 * t.speed);
        if (d < 85) {
          c.ring += dt / (1.2 / t.speed);
          if (c.ring >= 1) {
            c.perched = 1.5;
            c.ring = 0;
            s.landings += 1;
            s.idle = 0;
            burst(s.particles, c.x, c.y, 20, [SIDE_COLOR[side], '#fde047', '#ffffff'], 160);
            playSfx(() => {
              playNote(523.3 + s.landings * 40, 0.45);
              playBlowSparkle(0.5);
            });
          }
        } else {
          c.ring = Math.max(0, c.ring - dt * 0.8);
        }
      } else {
        c.ring = Math.max(0, c.ring - dt);
        const speedMult = fastHand ? 2.8 : 1;
        const fx = homeX + Math.sin(s.clock * 1.1 * t.speed * speedMult + c.angleOffset) * ampX;
        const fy = homeY + Math.sin(s.clock * 2.2 * t.speed * speedMult + c.angleOffset) * h * 0.17;
        c.x += (fx - c.x) * Math.min(1, dt * (fastHand ? 6 : 2.2));
        c.y += (fy - c.y) * Math.min(1, dt * (fastHand ? 6 : 2.2));
        if (fastHand && Math.random() < 0.2) {
          burst(s.particles, c.x, c.y, 3, CONFETTI_COLORS, 130);
        }
      }
    });

    // Double simultaneous perch rainbow celebration
    if (s.L.perched > 0 && s.R.perched > 0) {
      if (!s.doubleDone) {
        s.doubleDone = true;
        burst(s.particles, t.zones.splitX, t.zones.seatY, 40, CONFETTI_COLORS, 260);
        playSfx(() => playNote(784, 0.6));
      }
    } else {
      s.doubleDone = false;
    }

    // Center glowing calm flower (also hosts auto-help landings)
    const flowerX = t.zones.splitX;
    const flowerY = Math.min(h * 0.78, t.zones.seatY + u * 0.1);
    const flowerPulse = 1 + (s.flowerBoost > 0 ? 0.22 : Math.sin(s.clock * 2) * 0.04);
    drawEmoji(ctx, '🌸', flowerX, flowerY, u * 0.28 * flowerPulse, 0, 0.85);
    if (s.idle > 10 && !doneRef.current) {
      s.idle = 0;
      s.flowerBoost = 1.6;
      s.landings += 1;
      burst(s.particles, flowerX, flowerY, 24, CONFETTI_COLORS, 190);
      playSfx(() => {
        playNote(523.3 + s.landings * 40, 0.45);
        playBlowSparkle(0.5);
      });
    }

    // Draw golden rings and critters
    (['L', 'R'] as Side[]).forEach((side) => {
      const c = s[side];
      if (c.ring > 0.02) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(c.x, c.y, u * 0.16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, c.ring));
        ctx.stroke();
        ctx.restore();
      }
      const flap = c.perched > 0 ? Math.sin(s.clock * 5) * 0.08 : Math.sin(s.clock * 14 + c.angleOffset) * 0.22;
      drawEmoji(ctx, critterRef.current, c.x, c.y, u * 0.29, flap, 0.98);
    });

    stepParticles(ctx, s.particles, dt, 0.82);
    drawLabel(ctx, `${Math.min(s.landings, GOAL)} / ${GOAL} 🌸`, w / 2, u * 0.1, u * 0.08, '#ffffff', 0.95);
    drawLabel(ctx, tUi('twinStillHint', lang), w / 2, h * 0.88, u * 0.065, '#fde047', 0.88);

    if (s.landings >= GOAL && !doneRef.current) {
      doneRef.current = true;
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${critterRef.current} 🌸` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="butterflyland_intro"
      options={<EmojiPicker items={CRITTERS} value={critter} onChange={setCritter} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
