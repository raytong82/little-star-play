import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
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

interface Props extends TwinGameProps {
  mode?: '1p' | '2p';
}

type Kind = 'blue' | 'pink';

export const AIR_PINCH_HOVER_SECONDS = 0.14;
export const AIR_PINCH_DROP_GRACE_SECONDS = 0.38;

interface FloatingItem {
  id: number;
  kind: Kind;
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  grabbedBy: string | null;
  lostGrace: number;
  hoverTime: number;
}

const BLUE_EMOJIS = ['🐳', '🦋', '🫐', '💎'];
const PINK_EMOJIS = ['🌸', '🍓', '🦩', '🎀'];
const GOAL_ITEMS = 6;

function spawnItem(id: number, w: number, h: number): FloatingItem {
  const kind: Kind = id % 2 === 0 ? 'blue' : 'pink';
  const pool = kind === 'blue' ? BLUE_EMOJIS : PINK_EMOJIS;
  return {
    id,
    kind,
    emoji: pool[Math.floor(Math.random() * pool.length)],
    x: w * (0.25 + Math.random() * 0.5),
    y: h * (0.24 + Math.random() * 0.25),
    vx: (Math.random() - 0.5) * 32,
    vy: (Math.random() - 0.5) * 20,
    grabbedBy: null,
    lostGrace: 0,
    hoverTime: 0,
  };
}

export const AirPinchGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '1p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang } = useLanguage();
  const [speedLevel, setSpeedLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const itemsRef = useRef<FloatingItem[]>([]);
  const nextIdRef = useRef(0);
  const scoreRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const finishedRef = useRef(false);

  const reset = () => {
    itemsRef.current = [];
    nextIdRef.current = 0;
    scoreRef.current = 0;
    particlesRef.current = [];
    finishedRef.current = false;
    setDone(null);
  };

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      if (itemsRef.current.length === 0 && scoreRef.current < GOAL_ITEMS) {
        itemsRef.current = [
          spawnItem(nextIdRef.current++, w, h),
          spawnItem(nextIdRef.current++, w, h),
          spawnItem(nextIdRef.current++, w, h),
        ];
      }

      const basketW = Math.min(200, w * 0.34);
      const basketH = Math.min(92, h * 0.2);
      const blueBx = w * 0.22;
      const pinkBx = w * 0.78;
      const by = h - basketH * 0.68;

      // Draw sorting baskets
      const drawBasket = (cx: number, fill: string, stroke: string, icon: string) => {
        ctx.save();
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(cx - basketW / 2, by - basketH / 2, basketW, basketH, 20);
        ctx.fill();
        ctx.stroke();
        drawEmoji(ctx, icon, cx, by + 2, Math.min(44, basketH * 0.56), 0, 0.95, false);
        ctx.restore();
      };
      drawBasket(blueBx, 'rgba(56,189,248,0.42)', '#e0f2fe', '🔵');
      drawBasket(pinkBx, 'rgba(244,114,182,0.42)', '#fce7f3', '🩷');

      // Active grabbers (hands + touch pointers)
      const grabbers: { id: string; x: number; y: number; activePinch: boolean }[] = [];
      t.hands.forEach((hd, i) => {
        grabbers.push({
          id: `h-${i}`,
          x: hd.pinching && hd.pinchX !== undefined ? hd.pinchX : hd.x,
          y: hd.pinching && hd.pinchY !== undefined ? hd.pinchY : hd.y,
          activePinch: Boolean(hd.pinching),
        });
      });
      t.pointers.forEach((pt) => {
        grabbers.push({ id: `p-${pt.id}`, x: pt.x, y: pt.y, activePinch: true });
      });

      const grabRadius = Math.max(76, Math.min(w, h) * 0.16);
      const itemSize = Math.max(52, Math.min(w, h) * 0.12);

      for (let i = itemsRef.current.length - 1; i >= 0; i--) {
        const it = itemsRef.current[i];

        if (it.grabbedBy) {
          let g = grabbers.find((x) => x.id === it.grabbedBy);
          if (!g) {
            // Re-latch smoothly onto a nearby grabber if tracking briefly blips
            let bestDist = grabRadius * 1.4;
            for (const cand of grabbers) {
              const d = Math.hypot(cand.x - it.x, cand.y - it.y);
              if (d <= bestDist) {
                bestDist = d;
                g = cand;
              }
            }
            if (g) {
              it.grabbedBy = g.id;
              it.lostGrace = 0;
            }
          } else {
            it.lostGrace = 0;
          }

          if (!g) {
            it.lostGrace += dt;
            if (it.lostGrace >= AIR_PINCH_DROP_GRACE_SECONDS) {
              it.grabbedBy = null;
              it.lostGrace = 0;
            }
          } else {
            it.x += (g.x - it.x) * Math.min(1, dt * 18);
            it.y += (g.y - it.y) * Math.min(1, dt * 18);
          }

          // Gentle magnetic pull when carried close to the matching basket
          const targetBx = it.kind === 'blue' ? blueBx : pinkBx;
          const distToTarget = Math.hypot(it.x - targetBx, it.y - by);
          if (distToTarget < basketW * 0.85) {
            const pull = Math.min(1, dt * 9);
            it.x += (targetBx - it.x) * pull;
            it.y += (by - it.y) * pull;
          }
        } else {
          // Gently drift inside upper arena
          it.x += it.vx * t.speed * dt;
          it.y += it.vy * t.speed * dt;
          if (it.x < w * 0.14 || it.x > w * 0.86) it.vx *= -1;
          if (it.y < h * 0.2 || it.y > h * 0.56) it.vy *= -1;

          // Instant pinch / pointer grab or quick open-hand hover grab
          let hovering = false;
          for (const g of grabbers) {
            if (Math.hypot(g.x - it.x, g.y - it.y) <= grabRadius) {
              if (g.activePinch) {
                it.grabbedBy = g.id;
                it.lostGrace = 0;
                it.hoverTime = 0;
                playSfx(() => playPop(2));
                break;
              }
              hovering = true;
              it.hoverTime += dt;
              if (it.hoverTime >= AIR_PINCH_HOVER_SECONDS) {
                it.grabbedBy = g.id;
                it.lostGrace = 0;
                it.hoverTime = 0;
                playSfx(() => playPop(3));
                break;
              }
            }
          }
          if (!hovering && !it.grabbedBy) {
            it.hoverTime = Math.max(0, it.hoverTime - dt * 0.15);
          }
        }

        // Check basket drop with generous toddler catch radius
        const inBlue = Math.hypot(it.x - blueBx, it.y - by) < basketW * 0.66;
        const inPink = Math.hypot(it.x - pinkBx, it.y - by) < basketW * 0.66;
        if ((inBlue && it.kind === 'blue') || (inPink && it.kind === 'pink')) {
          scoreRef.current++;
          playSfx(() => playSuccessChime());
          burst(particlesRef.current, it.x, it.y, 18, CONFETTI_COLORS, 220);
          itemsRef.current.splice(i, 1);
          if (scoreRef.current + itemsRef.current.length < GOAL_ITEMS) {
            itemsRef.current.push(spawnItem(nextIdRef.current++, w, h));
          }
          continue;
        }
        if ((inBlue && it.kind === 'pink') || (inPink && it.kind === 'blue')) {
          // Gentle bounce back up
          it.grabbedBy = null;
          it.lostGrace = 0;
          it.y = h * 0.34;
          playSfx(() => playPop(0));
        }

        // Draw floating halo matching target basket color
        const haloColor = it.kind === 'blue' ? '#38bdf8' : '#f472b6';
        ctx.save();
        ctx.strokeStyle = haloColor;
        ctx.fillStyle = it.kind === 'blue' ? 'rgba(56,189,248,0.22)' : 'rgba(244,114,182,0.22)';
        ctx.lineWidth = it.grabbedBy ? 6 : 3.5;
        ctx.beginPath();
        ctx.arc(it.x, it.y, itemSize * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawEmoji(ctx, it.emoji, it.x, it.y, itemSize, 0, 1, false);
        if (!it.grabbedBy && it.hoverTime > 0.02) {
          drawProgressBar(
            ctx,
            it.x - 28,
            it.y + itemSize * 0.72,
            56,
            8,
            it.hoverTime / AIR_PINCH_HOVER_SECONDS,
            '#fde047',
          );
        }
      }

      stepParticles(ctx, particlesRef.current, dt);
      drawLabel(ctx, `🦀 ${scoreRef.current} / ${GOAL_ITEMS}`, w * 0.5, 42, 24, '#fef08a');
      if (grabbers.length === 0) {
        drawLabel(ctx, tUi('airPinchHint', t.lang), w * 0.5, 76, 17, '#ffffff', 0.9);
      }

      if (scoreRef.current >= GOAL_ITEMS && !finishedRef.current) {
        finishedRef.current = true;
        setDone({ title: tUi('airPinchDoneTitle', t.lang) });
      }
    },
    [],
  );

  return (
    <TwinShell
      mode="hands"
      singlePlayer={mode === '1p'}
      hideCheck
      mascot={mascot}
      paused={paused}
      introClip="airpinch_intro"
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
