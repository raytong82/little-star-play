import React, { useCallback, useRef, useState } from 'react';
import { tUi } from '../../i18n/translations';
import { playPop, playSuccessChime } from '../../audio/sfx';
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
  playSfx,
  stepParticles,
} from './twinKit';

const ANIMALS = ['🐥', '🐰', '🐱', '🐶', '🦆', '🐻'];
const RAINBOW_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];

export const RainbowBridgeGame: React.FC<TwinGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const [speedLevel, setSpeedLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const bridgeRef = useRef(0);
  const crossedRef = useRef(0);
  const walkerT = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const reset = () => {
    bridgeRef.current = 0;
    crossedRef.current = 0;
    walkerT.current = 0;
    particlesRef.current = [];
    finishedRef.current = false;
    setDone(null);
  };

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const splitX = t.zones.splitX;
      const leftUp =
        t.hands.some((hd) => hd.x < splitX && hd.y < h * 0.78) ||
        t.pointers.some((p) => p.x < splitX);
      const rightUp =
        t.hands.some((hd) => hd.x >= splitX && hd.y < h * 0.78) ||
        t.pointers.some((p) => p.x >= splitX);

      // Fill rainbow bridge smoothly when both friends lift hands; gentle decay if paused
      if (leftUp && rightUp) {
        bridgeRef.current = Math.min(1, bridgeRef.current + dt * (1.2 + t.speed * 0.4));
      } else {
        bridgeRef.current = Math.max(0, bridgeRef.current - dt * 0.35);
      }

      // Draw calm river water along bottom
      const bankY = h * 0.74;
      ctx.fillStyle = 'rgba(14,165,233,0.48)';
      ctx.fillRect(0, bankY, w, h - bankY);
      // Left & right green banks
      ctx.fillStyle = 'rgba(74,222,128,0.88)';
      ctx.beginPath();
      ctx.ellipse(w * 0.08, bankY + 46, w * 0.16, h * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.92, bankY + 46, w * 0.16, h * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Anchor glow pads on left & right sides
      const drawPad = (x: number, active: boolean, color: string) => {
        ctx.save();
        ctx.fillStyle = active ? color : 'rgba(255,255,255,0.22)';
        ctx.strokeStyle = active ? '#ffffff' : color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, bankY - 12, active ? 38 : 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawEmoji(ctx, '👋', x, bankY - 12, 34, 0, active ? 1 : 0.72, false);
        ctx.restore();
      };
      drawPad(w * 0.15, leftUp, 'rgba(56,189,248,0.75)');
      drawPad(w * 0.85, rightUp, 'rgba(244,114,182,0.75)');

      // Draw glowing 6-band rainbow arc bridge
      const b = bridgeRef.current;
      const startX = w * 0.15;
      const endX = w * 0.85;
      const midX = w * 0.5;
      const arcTop = h * 0.25;
      if (b > 0.04) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.95, 0.2 + b * 0.8);
        RAINBOW_COLORS.forEach((color, idx) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(8, Math.min(16, h * 0.032));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(startX, bankY - 12 + idx * 7);
          ctx.quadraticCurveTo(midX, arcTop + idx * 10, endX, bankY - 12 + idx * 7);
          ctx.stroke();
        });
        ctx.restore();
      }

      // Advance crossing animal when bridge is lit enough
      if (b > 0.35 && crossedRef.current < ANIMALS.length) {
        walkerT.current += dt * (0.48 + t.speed * 0.32);
        if (walkerT.current >= 1) {
          walkerT.current = 0;
          crossedRef.current++;
          playSfx(() => playSuccessChime());
          burst(particlesRef.current, endX, bankY - 34, 20, CONFETTI_COLORS, 220);
        } else if (Math.random() < 0.06) {
          playSfx(() => playPop(Math.min(5, Math.floor(walkerT.current * 5))));
        }
      }

      // Draw waiting animals on left bank
      for (let i = crossedRef.current + 1; i < ANIMALS.length; i++) {
        const offset = i - crossedRef.current;
        drawEmoji(ctx, ANIMALS[i], w * 0.06 + offset * 14, bankY - 32 - offset * 8, 34, 0, 0.9);
      }

      // Draw crossed animals cheering on right bank
      for (let i = 0; i < crossedRef.current; i++) {
        const bounce = Math.sin(clockRef.current * 5 + i) * 5;
        drawEmoji(ctx, ANIMALS[i], w * 0.88 - (i % 3) * 26, bankY - 32 - Math.floor(i / 3) * 28 + bounce, 36);
      }

      // Draw active animal walking across the quadratic curve
      if (crossedRef.current < ANIMALS.length) {
        const u = walkerT.current;
        const inv = 1 - u;
        const wx = inv * inv * startX + 2 * inv * u * midX + u * u * endX;
        const wy = inv * inv * (bankY - 12) + 2 * inv * u * arcTop + u * u * (bankY - 12);
        const hop = b > 0.35 ? Math.abs(Math.sin(u * Math.PI * 6)) * 16 : 0;
        drawEmoji(ctx, ANIMALS[crossedRef.current], wx, wy - 24 - hop, 52);
      }

      stepParticles(ctx, particlesRef.current, dt);
      drawProgressBar(ctx, w * 0.3, 24, w * 0.4, 14, crossedRef.current / ANIMALS.length, '#fde047');
      drawLabel(ctx, `🌉 ${crossedRef.current} / ${ANIMALS.length}`, w * 0.5, 58, 22, '#fef08a');
      drawLabel(
        ctx,
        b > 0.35 ? tUi('rainbowBridgeReady', t.lang) : tUi('rainbowBridgeHint', t.lang),
        w * 0.5,
        h - 28,
        18,
        '#ffffff',
        0.92,
      );

      if (crossedRef.current >= ANIMALS.length && !finishedRef.current) {
        finishedRef.current = true;
        setDone({ title: tUi('rainbowBridgeDoneTitle', t.lang) });
      }
    },
    [],
  );

  return (
    <TwinShell
      mode="hands"
      mascot={mascot}
      paused={paused}
      introClip="rainbowbridge_intro"
      speedLevel={speedLevel}
      onSpeedChange={setSpeedLevel}
      onRestart={reset}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
