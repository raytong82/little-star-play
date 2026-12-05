import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tVoice } from '../i18n/translations';
import { playPop, playSuccessChime } from '../audio/sfx';

interface MultiTouchPartyProps {
  onEarnStar: () => void;
}

interface Bubble {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  color: string;
  emoji: string;
}

interface TrailDot {
  x: number;
  y: number;
  r: number;
  color: string;
  alpha: number;
}

const PALETTE = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#ec4899'];
const EMOJIS = ['⭐', '🫧', '💖', '🌈', '🦋', '🎵', '🐠'];

export const MultiTouchParty: React.FC<MultiTouchPartyProps> = ({ onEarnStar }) => {
  const { lang, speak } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bubblesRef = useRef<Bubble[]>([]);
  const trailsRef = useRef<TrailDot[]>([]);
  const activePointersRef = useRef<Map<number, { x: number; y: number; color: string }>>(new Map());
  const poppedCountRef = useRef(0);
  const [poppedCount, setPoppedCount] = useState(0);
  const [activeFingerCount, setActiveFingerCount] = useState(0);

  useEffect(() => {
    speak('party_intro', true);
  }, [speak]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let nextBubbleId = 1;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBubble = () => {
      const r = 34 + Math.random() * 22;
      bubblesRef.current.push({
        id: nextBubbleId++,
        x: r + Math.random() * Math.max(100, canvas.width - r * 2),
        y: canvas.height + r,
        r,
        vy: -(1.1 + Math.random() * 1.4),
        vx: (Math.random() - 0.5) * 0.9,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        emoji: EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
      });
    };

    for (let i = 0; i < 8; i++) {
      spawnBubble();
      bubblesRef.current[i].y = Math.random() * canvas.height;
    }

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Keep plenty of bubbles floating
      if (bubblesRef.current.length < 10 && Math.random() < 0.08) {
        spawnBubble();
      }

      // Draw & update rainbow finger trails
      trailsRef.current = trailsRef.current.filter((dot) => dot.alpha > 0.03);
      for (const dot of trailsRef.current) {
        ctx.save();
        ctx.globalAlpha = dot.alpha;
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        dot.alpha *= 0.92;
        dot.r *= 0.98;
      }

      // Draw active multi-touch finger rings
      for (const [, p] of activePointersRef.current) {
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw & update floating bubbles
      bubblesRef.current = bubblesRef.current.filter((b) => b.y + b.r > -20);
      for (const b of bubblesRef.current) {
        b.x += b.vx;
        b.y += b.vy;
        if (b.x - b.r < 0 || b.x + b.r > canvas.width) b.vx *= -1;

        ctx.save();
        ctx.fillStyle = `${b.color}33`;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glossy bubble shine
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = `${Math.round(b.r * 0.95)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.emoji, b.x, b.y + 2);
        ctx.restore();
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const hitTestAndTrail = (x: number, y: number, color: string) => {
    trailsRef.current.push({ x, y, r: 22, color, alpha: 0.85 });

    const remaining: Bubble[] = [];
    let poppedNow = 0;

    for (const b of bubblesRef.current) {
      const dx = b.x - x;
      const dy = b.y - y;
      if (Math.hypot(dx, dy) <= b.r + 22) {
        poppedNow++;
        playPop(poppedCountRef.current % 8);
        for (let k = 0; k < 6; k++) {
          const angle = (Math.PI * 2 * k) / 6;
          trailsRef.current.push({
            x: b.x + Math.cos(angle) * 24,
            y: b.y + Math.sin(angle) * 24,
            r: 12,
            color: b.color,
            alpha: 1,
          });
        }
      } else {
        remaining.push(b);
      }
    }

    if (poppedNow > 0) {
      bubblesRef.current = remaining;
      poppedCountRef.current += poppedNow;
      setPoppedCount(poppedCountRef.current);
      if (poppedCountRef.current % 10 === 0) {
        playSuccessChime();
        onEarnStar();
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.55 } });
      }
    }
  };

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = getLocalCoords(e);
    const color = PALETTE[e.pointerId % PALETTE.length];
    activePointersRef.current.set(e.pointerId, { x, y, color });
    setActiveFingerCount(activePointersRef.current.size);
    hitTestAndTrail(x, y, color);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const existing = activePointersRef.current.get(e.pointerId);
    if (!existing) return;
    const { x, y } = getLocalCoords(e);
    existing.x = x;
    existing.y = y;
    hitTestAndTrail(x, y, existing.color);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    setActiveFingerCount(activePointersRef.current.size);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-gradient-to-b from-sky-100 via-purple-50 to-pink-100">
      {/* Top Floating HUD */}
      <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-3 bg-white/85 backdrop-blur px-5 py-2 rounded-full border-2 border-purple-300 shadow">
        <Sparkles className="w-6 h-6 text-purple-500" />
        <span className="font-black text-base sm:text-xl text-purple-900 whitespace-nowrap">
          {tVoice('party_intro', lang)}
        </span>
        <span className="rounded-full bg-amber-300 text-amber-950 font-black px-3 py-0.5 text-base">
          🫧 {poppedCount}
        </span>
        {activeFingerCount > 1 && (
          <span className="rounded-full bg-pink-500 text-white font-black px-3 py-0.5 text-sm">
            ✋ {activeFingerCount}
          </span>
        )}
      </div>

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-full block touch-none cursor-pointer"
      />
    </div>
  );
};
