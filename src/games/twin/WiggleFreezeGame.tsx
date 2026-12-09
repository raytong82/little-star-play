import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import {
  playDanceBeatStep,
  playFanfare,
  playFreezeChime,
  playPop,
  playSuccessChime,
} from '../../audio/sfx';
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
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const BUDDIES = [
  { id: '🕺', emoji: '🕺' },
  { id: '🦁', emoji: '🦁' },
  { id: '🦖', emoji: '🦖' },
  { id: '🦄', emoji: '🦄' },
];
const ROUNDS = 4;

type Phase = 'green' | 'red' | 'celebrate';

interface St {
  round: number;
  phase: Phase;
  phaseTime: number;
  beatTimer: number;
  beatStep: number;
  hold: number;
  sparkTimer: number;
  particles: Particle[];
}

const fresh = (): St => ({
  round: 0,
  phase: 'green',
  phaseTime: 0,
  beatTimer: 0,
  beatStep: 0,
  hold: 0,
  sparkTimer: 0,
  particles: [],
});

export const WiggleFreezeGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [buddy, setBuddy] = useState('🕺');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const buddyRef = useRef(buddy);
  buddyRef.current = buddy;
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
    s.phaseTime += dt;
    s.sparkTimer = Math.max(0, s.sparkTimer - dt);

    if (s.phase === 'green') {
      // Tint sky gently on dance phase
      ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
      ctx.fillRect(0, 0, w, h);

      s.beatTimer += dt;
      if (s.beatTimer >= 0.5) {
        s.beatTimer -= 0.5;
        const step = s.beatStep++;
        playSfx(() => playDanceBeatStep(step));
      }

      if (s.sparkTimer <= 0) {
        let spawned = false;
        if (t.motion.L > 0.12) {
          burst(s.particles, t.zones.centerL + (Math.random() - 0.5) * w * 0.2, t.zones.seatY, 6, [SIDE_COLOR.L, '#fde047'], 150);
          spawned = true;
        }
        if (t.motion.R > 0.12) {
          burst(s.particles, t.zones.centerR + (Math.random() - 0.5) * w * 0.2, t.zones.seatY, 6, [SIDE_COLOR.R, '#fde047'], 150);
          spawned = true;
        }
        if (spawned) s.sparkTimer = 0.18;
      }

      const greenDuration = 5.2 / Math.max(0.8, Math.sqrt(t.speed));
      if (s.phaseTime >= greenDuration) {
        s.phase = 'red';
        s.phaseTime = 0;
        s.hold = 0;
        playSfx(() => playFreezeChime());
        playCue('cue_red_freeze', t.lang);
      }
    } else if (s.phase === 'red') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.fillRect(0, 0, w, h);

      const lStill = t.motion.L < 0.16;
      const rStill = t.motion.R < 0.16;
      const need = 2.0 / Math.max(0.75, t.speed);
      if (lStill && rStill) {
        s.hold += dt;
      } else {
        s.hold = Math.max(0, s.hold - dt * 0.4);
      }

      if (s.hold >= need || s.phaseTime > 8) {
        s.phase = 'celebrate';
        s.phaseTime = 0;
        s.hold = 0;
        burst(s.particles, t.zones.splitX, h * 0.48, 42, CONFETTI_COLORS, 280);
        playSfx(() => playSuccessChime());
      }
    } else if (s.phase === 'celebrate') {
      if (s.phaseTime >= 1.4) {
        s.round += 1;
        if (s.round >= ROUNDS) {
          if (!doneRef.current) {
            doneRef.current = true;
            playSfx(() => playFanfare());
            setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${buddyRef.current} 👑` });
          }
        } else {
          s.phase = 'green';
          s.phaseTime = 0;
          s.beatTimer = 0;
          playCue('cue_green_wiggle', t.lang);
        }
      }
    }

    // Center glowing traffic light badge
    const lightColor = s.phase === 'green' ? '#22c55e' : s.phase === 'red' ? '#ef4444' : '#facc15';
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.44)';
    ctx.strokeStyle = lightColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(t.zones.splitX, h * 0.44, u * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (s.phase === 'celebrate') {
      drawEmoji(ctx, '👑', t.zones.splitX, h * 0.44, u * 0.31 * (1 + Math.sin(s.phaseTime * 10) * 0.12), 0, 0.84);
    } else if (s.phase === 'green') {
      const danceBob = Math.sin(performance.now() / 130) * u * 0.035;
      const danceTilt = Math.sin(performance.now() / 180) * 0.22;
      drawEmoji(ctx, buddyRef.current, t.zones.splitX, h * 0.44 + danceBob, u * 0.31, danceTilt, 0.84);
    } else {
      drawEmoji(ctx, '🛑', t.zones.splitX, h * 0.44, u * 0.31, 0, 0.84);
    }

    // Per-half motion / freeze feedback icons
    (['L', 'R'] as Side[]).forEach((side) => {
      const cx = side === 'L' ? t.zones.centerL : t.zones.centerR;
      const moving = t.motion[side] >= 0.16;
      if (s.phase === 'green') {
        const jump = t.motion[side] > 0.12 ? Math.abs(Math.sin(performance.now() / 110)) * u * 0.05 : 0;
        drawEmoji(ctx, t.motion[side] > 0.12 ? '✨' : '🎵', cx, t.zones.seatY - jump, u * 0.26, 0, 0.84);
      } else if (s.phase === 'red') {
        drawEmoji(ctx, moving ? '〰️' : '🧊', cx, t.zones.seatY, u * 0.26, 0, 0.84);
      } else {
        drawEmoji(ctx, '⭐', cx, t.zones.seatY, u * 0.26, 0, 0.84);
      }
    });

    if (s.phase === 'red') {
      const need = 2.0 / Math.max(0.75, t.speed);
      drawProgressBar(ctx, w / 2 - u * 0.34, h * 0.85, u * 0.68, u * 0.06, s.hold / need, '#38bdf8');
    }

    stepParticles(ctx, s.particles, dt);

    const statusText =
      s.phase === 'green'
        ? tUi('twinGreenGo', lang)
        : s.phase === 'red'
          ? tUi('twinRedFreeze', lang)
          : '👑 🎉';
    drawLabel(ctx, statusText, w / 2, h * 0.74, u * 0.085, lightColor);
    drawLabel(ctx, `${Math.min(s.round, ROUNDS)} / ${ROUNDS} 🚦`, w / 2, u * 0.1, u * 0.08);
  };

  return (
    <TwinShell
      {...props}
      mode="motion"
      hideCheck
      introClip="wigglefreeze_intro"
      options={<EmojiPicker items={BUDDIES} value={buddy} onChange={setBuddy} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
