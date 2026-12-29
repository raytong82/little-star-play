import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playPop, playSuccessChime } from '../../audio/sfx';
import {
  CONFETTI_COLORS,
  EmojiPicker,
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

type ThemeId = 'forest' | 'ocean' | 'space';

const THEMES: { id: ThemeId; emoji: string; veil: string; animals: string[] }[] = [
  { id: 'forest', emoji: '🌲', veil: 'rgba(10, 22, 18, 0.86)', animals: ['🦊', '🦉', '🐰', '🐿️', '🦋', '🐸'] },
  { id: 'ocean', emoji: '🌊', veil: 'rgba(7, 25, 48, 0.86)', animals: ['🐬', '🐙', '🐢', '🐠', '🦀', '🐳'] },
  { id: 'space', emoji: '🌌', veil: 'rgba(15, 10, 38, 0.88)', animals: ['👽', '🚀', '🪐', '🌟', '☄️', '🛸'] },
];

interface HiddenFriend {
  nx: number;
  ny: number;
  emoji: string;
  dwell: number;
  found: boolean;
  foundAt: number;
}

function makeFriends(themeId: ThemeId): HiddenFriend[] {
  const th = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const slots = [
    { nx: 0.2, ny: 0.34 },
    { nx: 0.5, ny: 0.3 },
    { nx: 0.8, ny: 0.36 },
    { nx: 0.24, ny: 0.68 },
    { nx: 0.52, ny: 0.7 },
    { nx: 0.78, ny: 0.66 },
  ];
  return slots.map((s, i) => ({
    nx: s.nx + (Math.random() - 0.5) * 0.08,
    ny: s.ny + (Math.random() - 0.5) * 0.08,
    emoji: th.animals[i % th.animals.length],
    dwell: 0,
    found: false,
    foundAt: 0,
  }));
}

export const FlashlightHuntGame: React.FC<Props> = ({
  mascot,
  paused,
  mode = '1p',
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang } = useLanguage();
  const [theme, setTheme] = useState<ThemeId>('forest');
  const [speedLevel, setSpeedLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string } | null>(null);

  const themeRef = useRef<ThemeId>(theme);
  themeRef.current = theme;
  const friendsRef = useRef<HiddenFriend[]>(makeFriends('forest'));
  const particlesRef = useRef<Particle[]>([]);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clockRef = useRef(0);
  const finishedRef = useRef(false);

  const resetWithTheme = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    themeRef.current = nextTheme;
    friendsRef.current = makeFriends(nextTheme);
    particlesRef.current = [];
    finishedRef.current = false;
    setDone(null);
  };

  const handleRender = useCallback(
    (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
      clockRef.current += dt;
      const th = THEMES.find((x) => x.id === themeRef.current) ?? THEMES[0];
      const beamRadius = Math.max(76, Math.min(w, h) * 0.22);

      // Gather flashlight beam points from hands and touch pointers
      const beams: { x: number; y: number }[] = [];
      for (const hd of t.hands) beams.push({ x: hd.x, y: hd.y });
      for (const pt of t.pointers) beams.push({ x: pt.x, y: pt.y });

      // Update hidden friends dwell
      const friends = friendsRef.current;
      let foundCount = 0;
      for (const fr of friends) {
        const fx = fr.nx * w;
        const fy = fr.ny * h;
        if (fr.found) {
          foundCount++;
          continue;
        }
        const lit = beams.some((b) => Math.hypot(b.x - fx, b.y - fy) < beamRadius * 0.9);
        if (lit) {
          fr.dwell += dt * (1.2 + t.speed * 0.65);
          if (fr.dwell >= 0.55) {
            fr.found = true;
            fr.foundAt = clockRef.current;
            foundCount++;
            playSfx(() => playSuccessChime());
            burst(particlesRef.current, fx, fy, 18, CONFETTI_COLORS, 210);
          }
        } else {
          fr.dwell = Math.max(0, fr.dwell - dt * 0.35);
        }
      }

      // Draw animals under the darkness mask
      const size = Math.max(54, Math.min(w, h) * 0.14);
      for (const fr of friends) {
        const fx = fr.nx * w;
        const fy = fr.ny * h;
        const bounce = fr.found ? Math.sin((clockRef.current - fr.foundAt) * 5) * 6 : 0;
        drawEmoji(ctx, fr.emoji, fx, fy + bounce, fr.found ? size * 1.15 : size, 0, fr.found ? 1 : 0.95);
      }

      // Build cozy darkness mask on reusable offscreen canvas
      let mask = maskCanvasRef.current;
      if (!mask) {
        mask = document.createElement('canvas');
        maskCanvasRef.current = mask;
      }
      if (mask.width !== w || mask.height !== h) {
        mask.width = w;
        mask.height = h;
      }
      const mctx = mask.getContext('2d');
      if (mctx) {
        mctx.globalCompositeOperation = 'source-over';
        mctx.clearRect(0, 0, w, h);
        mctx.fillStyle = th.veil;
        mctx.fillRect(0, 0, w, h);

        mctx.globalCompositeOperation = 'destination-out';
        for (const b of beams) {
          const g = mctx.createRadialGradient(b.x, b.y, beamRadius * 0.25, b.x, b.y, beamRadius);
          g.addColorStop(0, 'rgba(0,0,0,1)');
          g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(b.x, b.y, beamRadius, 0, Math.PI * 2);
          mctx.fill();
        }
        // Keep found friends warmly lit too
        for (const fr of friends) {
          if (!fr.found) continue;
          const fx = fr.nx * w;
          const fy = fr.ny * h;
          const r = size * 1.05;
          const g = mctx.createRadialGradient(fx, fy, r * 0.25, fx, fy, r);
          g.addColorStop(0, 'rgba(0,0,0,0.92)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(fx, fy, r, 0, Math.PI * 2);
          mctx.fill();
        }
        ctx.drawImage(mask, 0, 0);
      }

      // Soft warm beam rims + blinking peek eyes for unfound friends
      for (const b of beams) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253,224,71,0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, beamRadius * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const fr of friends) {
        const fx = fr.nx * w;
        const fy = fr.ny * h;
        if (!fr.found) {
          const blink = Math.sin(clockRef.current * 2.8 + fr.nx * 10) > -0.82;
          if (blink) {
            ctx.fillStyle = 'rgba(254,240,138,0.6)';
            ctx.beginPath();
            ctx.arc(fx - 9, fy, 3.2, 0, Math.PI * 2);
            ctx.arc(fx + 9, fy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          if (fr.dwell > 0.04) {
            drawProgressBar(ctx, fx - 32, fy + size * 0.55, 64, 9, fr.dwell / 0.55, '#fde047');
          }
        }
      }

      stepParticles(ctx, particlesRef.current, dt);
      drawLabel(ctx, `🔦 ${foundCount} / ${friends.length}`, w * 0.5, 42, 24, '#fef08a');
      if (beams.length === 0) {
        drawLabel(ctx, tUi('flashlightHint', t.lang), w * 0.5, h - 38, 18, '#fef9c3', 0.9);
      }

      if (foundCount >= friends.length && !finishedRef.current) {
        finishedRef.current = true;
        playSfx(() => playPop(5));
        setDone({ title: tUi('flashlightDoneTitle', t.lang) });
      }
    },
    [],
  );

  return (
    <TwinShell
      mode="hands"
      singlePlayer={mode === '1p'}
      hideCheck
      hideCursors
      mascot={mascot}
      paused={paused}
      introClip="flashlight_intro"
      options={
        <EmojiPicker
          items={THEMES.map((th) => ({ id: th.id, emoji: th.emoji }))}
          value={theme}
          onChange={(id) => resetWithTheme(id as ThemeId)}
        />
      }
      speedLevel={speedLevel}
      onSpeedChange={setSpeedLevel}
      onRestart={() => resetWithTheme(themeRef.current)}
      done={done}
      onEarnStar={onEarnStar}
      onOpenPhotoBooth={onOpenPhotoBooth}
      onGoHome={onGoHome}
      onRender={handleRender}
    />
  );
};
