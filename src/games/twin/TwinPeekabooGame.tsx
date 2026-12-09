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
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const ANIMALS = [
  { id: '🐶', emoji: '🐶' },
  { id: '🐱', emoji: '🐱' },
  { id: '🐰', emoji: '🐰' },
  { id: '🐼', emoji: '🐼' },
];
const GOAL = 5;

interface SideSt {
  wasSeen: boolean;
  hiddenTime: number;
  hiding: boolean;
  curtain: number; // 0 = closed, 1 = open
  booTimer: number;
  lastBooAt: number;
}

interface St {
  L: SideSt;
  R: SideSt;
  boos: number;
  clock: number;
  idle: number;
  megaTimer: number;
  lastMegaAt: number;
  particles: Particle[];
}

const side0 = (): SideSt => ({
  wasSeen: false,
  hiddenTime: 0,
  hiding: false,
  curtain: 0.72,
  booTimer: 0,
  lastBooAt: -99,
});

const fresh = (): St => ({
  L: side0(),
  R: side0(),
  boos: 0,
  clock: 0,
  idle: 0,
  megaTimer: 0,
  lastMegaAt: -99,
  particles: [],
});

export const TwinPeekabooGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [animal, setAnimal] = useState('🐶');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const animalRef = useRef(animal);
  animalRef.current = animal;
  const doneRef = useRef(false);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    doneRef.current = false;
    setDone(null);
  }, []);

  const triggerBoo = (s: St, side: Side, w: number, h: number, cueLang: TwinCtx['lang']) => {
    const ss = s[side];
    ss.hiding = false;
    ss.hiddenTime = 0;
    ss.curtain = 1;
    ss.booTimer = 1.6;
    ss.lastBooAt = s.clock;
    s.boos += 1;
    s.idle = 0;
    const cx = side === 'L' ? w * 0.25 : w * 0.75;
    burst(s.particles, cx, h * 0.55, 22, [SIDE_COLOR[side], ...CONFETTI_COLORS], 220);
    playSfx(() => {
      playPop(4);
      playSuccessChime();
    });
    playCue('cue_boo', cueLang);

    const other: Side = side === 'L' ? 'R' : 'L';
    if (s.clock - s[other].lastBooAt <= 3.5 && s.clock - s.lastMegaAt > 3.5) {
      s.lastMegaAt = s.clock;
      s.megaTimer = 1.8;
      burst(s.particles, w / 2, h * 0.45, 42, CONFETTI_COLORS, 290);
      playSfx(() => playFanfare());
    }
  };

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    s.clock += dt;
    s.idle += dt;
    s.megaTimer = Math.max(0, s.megaTimer - dt);

    (['L', 'R'] as Side[]).forEach((side) => {
      const ss = s[side];
      const face = t.faces.find((f) => f.side === side);
      ss.booTimer = Math.max(0, ss.booTimer - dt);

      if (face) {
        if (ss.hiding) {
          triggerBoo(s, side, w, h, t.lang);
        } else {
          ss.wasSeen = true;
          ss.hiddenTime = 0;
          ss.curtain = Math.min(1, ss.curtain + dt * 2.2 * t.speed);
        }
      } else if (ss.wasSeen) {
        ss.hiddenTime += dt;
        if (ss.hiddenTime >= 0.35) {
          ss.hiding = true;
          ss.curtain = Math.max(0, ss.curtain - dt * 2.6 * t.speed);
        }
      } else {
        // gentle curtain sway waiting for toddler
        ss.curtain = 0.7 + Math.sin(s.clock * 1.8 + (side === 'R' ? 1 : 0)) * 0.08;
      }
    });

    // Auto-help so toddlers watching calmly still get joyful peekaboos
    if (s.idle > 10 && !doneRef.current) {
      const side: Side = s.boos % 2 === 0 ? 'L' : 'R';
      s[side].wasSeen = true;
      triggerBoo(s, side, w, h, t.lang);
    }

    // Draw stage curtains and peeking animals on each half
    (['L', 'R'] as Side[]).forEach((side) => {
      const ss = s[side];
      const halfX = side === 'L' ? 0 : t.zones.splitX;
      const halfW = side === 'L' ? t.zones.splitX : w - t.zones.splitX;
      const cx = side === 'L' ? t.zones.centerL : t.zones.centerR;
      const popScale = ss.booTimer > 0 ? 1 + Math.sin(ss.booTimer * 8) * 0.14 : 1;

      // Peeking animal behind curtain gap
      const animalEmoji = animalRef.current;
      const peekY = t.zones.seatY - (ss.booTimer > 0 ? u * 0.05 : 0);
      drawEmoji(
        ctx,
        animalEmoji,
        cx,
        peekY,
        u * 0.44 * popScale,
        ss.booTimer > 0 ? Math.sin(s.clock * 14) * 0.12 : 0,
        ss.hiding ? 0.45 : 0.98,
      );

      // Left & Right drapes for this half (scaled by AR visibility setting)
      const op = getArObjectOpacity();
      const panelMax = halfW * 0.48;
      const panelW = Math.max(u * 0.06, panelMax * (1 - ss.curtain * 0.85));
      ctx.save();
      ctx.globalAlpha = 0.7 * op;
      const gradL = ctx.createLinearGradient(halfX, 0, halfX + panelW, 0);
      gradL.addColorStop(0, '#991b1b');
      gradL.addColorStop(0.5, '#dc2626');
      gradL.addColorStop(1, '#b91c1c');
      ctx.fillStyle = gradL;
      ctx.fillRect(halfX, 0, panelW, h);

      const rx = halfX + halfW - panelW;
      const gradR = ctx.createLinearGradient(rx, 0, halfX + halfW, 0);
      gradR.addColorStop(0, '#b91c1c');
      gradR.addColorStop(0.5, '#dc2626');
      gradR.addColorStop(1, '#991b1b');
      ctx.fillStyle = gradR;
      ctx.fillRect(rx, 0, panelW, h);

      // Gold valance scallops across top of half
      ctx.globalAlpha = 0.82 * op;
      ctx.fillStyle = '#facc15';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(halfX + ((i + 0.5) * halfW) / 6, u * 0.02, halfW / 10, 0, Math.PI);
        ctx.fill();
      }
      ctx.restore();

      if (ss.booTimer > 0) {
        drawLabel(ctx, tUi('twinBoo', lang), cx, h * 0.28, u * 0.14, '#fde047');
      } else if (ss.hiding) {
        drawLabel(ctx, '👀 ?', cx, t.zones.seatY, u * 0.14, '#ffffff');
      }
    });

    if (s.megaTimer > 0) {
      drawEmoji(
        ctx,
        '🌟',
        t.zones.splitX,
        h * 0.45,
        u * 0.5 * Math.min(1.2, s.megaTimer),
        s.clock * 2,
        0.98,
      );
    }

    stepParticles(ctx, s.particles, dt);
    drawLabel(ctx, `${Math.min(s.boos, GOAL)} / ${GOAL} 🙈`, w / 2, u * 0.1, u * 0.08);
    if (s.boos === 0 && !s.L.hiding && !s.R.hiding) {
      drawLabel(ctx, tUi('twinHideHint', lang), w / 2, h * 0.88, u * 0.065, '#fde047');
    }

    if (s.boos >= GOAL && !doneRef.current) {
      doneRef.current = true;
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${animalRef.current} 🙈 🎉` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="faces"
      hideCheck
      introClip="twinpeekaboo_intro"
      options={<EmojiPicker items={ANIMALS} value={animal} onChange={setAnimal} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
