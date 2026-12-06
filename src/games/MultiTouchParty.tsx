import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Timer } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, tVoice } from '../i18n/translations';
import { DEFAULT_BUBBLE_DURATION_SECONDS, MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playPop, playSuccessChime } from '../audio/sfx';

interface MultiTouchPartyProps {
  mascot: MascotId;
  durationSeconds?: number;
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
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

export const MultiTouchParty: React.FC<MultiTouchPartyProps> = ({
  mascot,
  durationSeconds = DEFAULT_BUBBLE_DURATION_SECONDS,
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bubblesRef = useRef<Bubble[]>([]);
  const trailsRef = useRef<TrailDot[]>([]);
  const activePointersRef = useRef<Map<number, { x: number; y: number; color: string }>>(new Map());
  const poppedCountRef = useRef(0);
  const starsEarnedRef = useRef(0);
  const completedRef = useRef(false);
  const pausedRef = useRef(paused);

  const [poppedCount, setPoppedCount] = useState(0);
  const [starsEarned, setStarsEarned] = useState(0);
  const [activeFingerCount, setActiveFingerCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [completed, setCompleted] = useState(false);
  const [sessionId, setSessionId] = useState(0);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    speak('party_intro', true);
  }, [speak, sessionId]);

  // Countdown timer
  useEffect(() => {
    if (completed || paused) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [completed, paused, sessionId]);

  // Finish the session cleanly when countdown hits 0
  useEffect(() => {
    if (timeLeft === 0 && !completedRef.current) {
      completedRef.current = true;
      activePointersRef.current.clear();
      setActiveFingerCount(0);
      if (starsEarnedRef.current === 0) {
        starsEarnedRef.current = 1;
        setStarsEarned(1);
        onEarnStar();
      }
      setCompleted(true);
    }
  }, [timeLeft, onEarnStar]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let nextBubbleId = 1;
    bubblesRef.current = [];
    trailsRef.current = [];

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

      const isActive = !completedRef.current && !pausedRef.current;

      // Keep plenty of bubbles floating while active
      if (isActive && bubblesRef.current.length < 10 && Math.random() < 0.08) {
        spawnBubble();
      }

      // Draw & update rainbow finger trails
      if (isActive) {
        trailsRef.current = trailsRef.current.filter((dot) => dot.alpha > 0.03);
      }
      for (const dot of trailsRef.current) {
        ctx.save();
        ctx.globalAlpha = dot.alpha;
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (isActive) {
          dot.alpha *= 0.92;
          dot.r *= 0.98;
        }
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
      if (isActive) {
        bubblesRef.current = bubblesRef.current.filter((b) => b.y + b.r > -20);
      }
      for (const b of bubblesRef.current) {
        if (isActive) {
          b.x += b.vx;
          b.y += b.vy;
          if (b.x - b.r < 0 || b.x + b.r > canvas.width) b.vx *= -1;
        }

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
  }, [sessionId]);

  const hitTestAndTrail = (x: number, y: number, color: string) => {
    if (completedRef.current || pausedRef.current) return;

    trailsRef.current.push({ x, y, r: 22, color, alpha: 0.85 });

    const remaining: Bubble[] = [];
    let poppedNow = 0;

    for (const b of bubblesRef.current) {
      const dx = b.x - x;
      const dy = b.y - y;
      if (Math.hypot(dx, dy) <= b.r + 22) {
        poppedNow++;
        playPop((poppedCountRef.current + poppedNow) % 8);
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
      const prevMilestones = Math.floor(poppedCountRef.current / 10);
      poppedCountRef.current += poppedNow;
      const nextMilestones = Math.floor(poppedCountRef.current / 10);
      setPoppedCount(poppedCountRef.current);
      if (nextMilestones > prevMilestones) {
        const newlyEarned = nextMilestones - prevMilestones;
        playSuccessChime();
        for (let i = 0; i < newlyEarned; i++) {
          starsEarnedRef.current += 1;
          onEarnStar();
        }
        setStarsEarned(starsEarnedRef.current);
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.55 } });
      }
    }
  };

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (completedRef.current || pausedRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = getLocalCoords(e);
    const color = PALETTE[e.pointerId % PALETTE.length];
    activePointersRef.current.set(e.pointerId, { x, y, color });
    setActiveFingerCount(activePointersRef.current.size);
    hitTestAndTrail(x, y, color);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (completedRef.current || pausedRef.current) return;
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

  const handlePlayAgain = () => {
    completedRef.current = false;
    poppedCountRef.current = 0;
    starsEarnedRef.current = 0;
    activePointersRef.current.clear();
    setPoppedCount(0);
    setStarsEarned(0);
    setActiveFingerCount(0);
    setTimeLeft(durationSeconds);
    setCompleted(false);
    setSessionId((s) => s + 1);
  };

  const progressPct = durationSeconds > 0 ? Math.max(0, Math.min(100, (timeLeft / durationSeconds) * 100)) : 0;
  const isUrgent = timeLeft <= 5 && timeLeft > 0;
  const poppedSummary =
    lang === 'yue' ? `🫧 篤爆咗 ${poppedCount} 個泡泡！` : `🫧 Popped ${poppedCount} bubbles!`;

  return (
    <div className="relative w-full h-full overflow-hidden bg-gradient-to-b from-sky-100 via-purple-50 to-pink-100">
      {/* Slim Countdown Progress Bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 h-2 bg-purple-200/70">
        <div
          className={`h-full transition-all duration-1000 linear ${
            isUrgent
              ? 'bg-gradient-to-r from-rose-500 to-amber-500'
              : 'bg-gradient-to-r from-sky-400 via-purple-400 to-pink-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Top Floating HUD */}
      <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 sm:gap-3 bg-white/90 backdrop-blur px-3.5 sm:px-5 py-2 rounded-full border-2 border-purple-300 shadow max-w-[95vw]">
        <span
          className={`inline-flex items-center gap-1 rounded-full font-black px-3 py-0.5 text-base sm:text-lg transition-all shrink-0 ${
            isUrgent
              ? 'bg-rose-500 text-white animate-pulse scale-105'
              : timeLeft === 0
                ? 'bg-emerald-500 text-white'
                : 'bg-sky-500 text-white'
          }`}
          aria-live="polite"
        >
          <Timer className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>
            {timeLeft}
            {tUi('secondsShort', lang)}
          </span>
        </span>

        <Sparkles className="hidden sm:block w-5 h-5 text-purple-500 shrink-0" />
        <span className="hidden sm:inline font-black text-base md:text-xl text-purple-900 whitespace-nowrap">
          {tVoice('party_intro', lang)}
        </span>

        <span className="rounded-full bg-amber-300 text-amber-950 font-black px-3 py-0.5 text-base shrink-0">
          🫧 {poppedCount}
        </span>

        {activeFingerCount > 1 && (
          <span className="rounded-full bg-pink-500 text-white font-black px-2.5 py-0.5 text-sm shrink-0">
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

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={starsEarned}
          title={tUi('timeUpTitle', lang)}
          subtitle={poppedSummary}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
