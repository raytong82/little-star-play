import React, { useEffect, useState } from 'react';

interface Sparkle {
  id: number;
  x: number;
  y: number;
  color: string;
  emoji: string;
}

const COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#ec4899'];
const EMOJIS = ['✨', '⭐', '🌟', '💫', '🫧'];

let nextId = 1;

/**
 * Global multi-touch sparkle layer.
 * Tracks every simultaneous PointerEvent (multi-finger on tablets/phones)
 * without blocking clicks or drags on underlying elements.
 */
export const MultiTouchLayer: React.FC = () => {
  const [sparkles, setSparkles] = useState<Sparkle[]>([]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const id = nextId++;
      const color = COLORS[e.pointerId % COLORS.length];
      const emoji = EMOJIS[id % EMOJIS.length];
      setSparkles((prev) => [...prev.slice(-18), { id, x: e.clientX, y: e.clientY, color, emoji }]);

      window.setTimeout(() => {
        setSparkles((prev) => prev.filter((s) => s.id !== id));
      }, 550);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      {sparkles.map((s) => (
        <div
          key={s.id}
          className="animate-sparkle absolute flex items-center justify-center rounded-full"
          style={{
            left: s.x,
            top: s.y,
            width: 56,
            height: 56,
            background: `radial-gradient(circle, ${s.color}55 0%, transparent 70%)`,
          }}
        >
          <span className="text-2xl">{s.emoji}</span>
        </div>
      ))}
    </div>
  );
};
