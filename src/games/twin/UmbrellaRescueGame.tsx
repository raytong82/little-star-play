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

interface FallingDrop {
  x: number;
  y: number;
  vy: number;
  kind: 'rain' | 'star';
}

const GOAL_STARS = 8;

export const UmbrellaRescueGame: React.FC<TwinGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const [speedLevel, setSpeedLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const dropsRef = useRef<FallingDrop[]>([]);
  const spawnTimerRef = useRef(0);
  const starTimerRef = useRef(0);
  const umbLRef = useRef(0.25);
  const umbRRef = useRef(0.75);
  const starsRef = useRef(0);
  const petSplashL = useRef(0);
  const petSplashR = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const finishedRef = useRef(false);

  const reset = () => {
    dropsRef.current = [];
    spawnTimerRef.current = 0;
    starTimerRef.current = 0;
    umbLRef.current = 0.25;
    umbRRef.current = 0.75;
    starsRef.current = 0;
    petSplashL.current = 0;
    petSplashR.current = 0;
    particlesRef.current = [];
    finishedRef.current = false;
    setDone(null);
  };

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      const splitX = t.zones.splitX;
      // Steer left & right umbrellas from hands or pointers
      const leftCtrl =
        t.hands.find((hd) => hd.x < splitX)?.x ?? t.pointers.find((p) => p.x < splitX)?.x;
      const rightCtrl =
        t.hands.find((hd) => hd.x >= splitX)?.x ?? t.pointers.find((p) => p.x >= splitX)?.x;

      if (leftCtrl !== undefined) {
        const targetL = Math.max(0.1, Math.min(0.45, leftCtrl / w));
        umbLRef.current += (targetL - umbLRef.current) * Math.min(1, dt * 10);
      }
      if (rightCtrl !== undefined) {
        const targetR = Math.max(0.55, Math.min(0.9, rightCtrl / w));
        umbRRef.current += (targetR - umbRRef.current) * Math.min(1, dt * 10);
      }

      const umbY = h * 0.56;
      const umbR = Math.max(66, Math.min(110, w * 0.12));
      const umbLX = umbLRef.current * w;
      const umbRX = umbRRef.current * w;

      // Spawn raindrops & golden stars
      spawnTimerRef.current += dt * (0.85 + t.speed * 0.4);
      if (spawnTimerRef.current >= 0.42) {
        spawnTimerRef.current = 0;
        dropsRef.current.push({
          x: w * (0.08 + Math.random() * 0.84),
          y: -16,
          vy: (130 + Math.random() * 75) * (0.75 + t.speed * 0.3),
          kind: 'rain',
        });
      }
      starTimerRef.current += dt * (0.85 + t.speed * 0.35);
      if (starTimerRef.current >= 1.35) {
        starTimerRef.current = 0;
        dropsRef.current.push({
          x: w * (0.14 + Math.random() * 0.72),
          y: -22,
          vy: (95 + Math.random() * 35) * (0.75 + t.speed * 0.25),
          kind: 'star',
        });
      }

      // Draw grass & safe pets
      ctx.fillStyle = 'rgba(74,222,128,0.85)';
      ctx.fillRect(0, h * 0.82, w, h * 0.18);
      petSplashL.current = Math.max(0, petSplashL.current - dt);
      petSplashR.current = Math.max(0, petSplashR.current - dt);
      drawEmoji(ctx, petSplashL.current > 0 ? '💦' : '🐥', w * 0.2, h * 0.84, 52);
      drawEmoji(ctx, petSplashL.current > 0 ? '💧' : '🐱', w * 0.34, h * 0.85, 48);
      drawEmoji(ctx, petSplashR.current > 0 ? '💧' : '🐰', w * 0.66, h * 0.85, 48);
      drawEmoji(ctx, petSplashR.current > 0 ? '💦' : '🐶', w * 0.8, h * 0.84, 52);

      // Draw umbrellas
      const drawUmbrella = (cx: number, color: string) => {
        ctx.save();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, umbY);
        ctx.lineTo(cx, umbY + 52);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, umbY + 4, umbR, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawUmbrella(umbLX, 'rgba(56,189,248,0.92)');
      drawUmbrella(umbRX, 'rgba(244,114,182,0.92)');

      // Update & draw falling raindrops and stars
      for (let i = dropsRef.current.length - 1; i >= 0; i--) {
        const d = dropsRef.current[i];
        d.y += d.vy * dt;

        const hitUmbL =
          d.y >= umbY - umbR * 0.45 && d.y <= umbY + 24 && Math.abs(d.x - umbLX) <= umbR * 1.05;
        const hitUmbR =
          d.y >= umbY - umbR * 0.45 && d.y <= umbY + 24 && Math.abs(d.x - umbRX) <= umbR * 1.05;

        if (d.kind === 'star') {
          const hitHand = t.hands.some((hd) => Math.hypot(hd.x - d.x, hd.y - d.y) < hd.r + 28);
          const hitPtr = t.pointers.some((p) => Math.hypot(p.x - d.x, p.y - d.y) < 58);
          if (hitUmbL || hitUmbR || hitHand || hitPtr) {
            starsRef.current++;
            playSfx(() => playSuccessChime());
            burst(particlesRef.current, d.x, d.y, 16, CONFETTI_COLORS, 200);
            dropsRef.current.splice(i, 1);
            continue;
          }
          drawEmoji(ctx, '⭐', d.x, d.y, 44);
        } else {
          if (hitUmbL || hitUmbR) {
            burst(particlesRef.current, d.x, umbY - 8, 5, ['#bae6fd', '#e0f2fe'], 110);
            if (Math.random() < 0.25) playSfx(() => playPop(0));
            dropsRef.current.splice(i, 1);
            continue;
          }
          if (d.y > h * 0.84) {
            if (Math.abs(d.x - w * 0.27) < w * 0.14) petSplashL.current = 0.45;
            if (Math.abs(d.x - w * 0.73) < w * 0.14) petSplashR.current = 0.45;
            dropsRef.current.splice(i, 1);
            continue;
          }
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, 4.5, 11, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        if (d.y > h + 30) {
          dropsRef.current.splice(i, 1);
        }
      }

      stepParticles(ctx, particlesRef.current, dt);
      drawProgressBar(ctx, w * 0.3, 24, w * 0.4, 14, starsRef.current / GOAL_STARS, '#fde047');
      drawLabel(ctx, `☂️ ⭐ ${starsRef.current} / ${GOAL_STARS}`, w * 0.5, 58, 22, '#fef08a');
      if (leftCtrl === undefined && rightCtrl === undefined) {
        drawLabel(ctx, tUi('umbrellaHint', t.lang), w * 0.5, h - 24, 17, '#ffffff', 0.92);
      }

      if (starsRef.current >= GOAL_STARS && !finishedRef.current) {
        finishedRef.current = true;
        setDone({ title: tUi('umbrellaDoneTitle', t.lang) });
      }
    },
    [],
  );

  return (
    <TwinShell
      mode="hands"
      mascot={mascot}
      paused={paused}
      introClip="umbrella_intro"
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
