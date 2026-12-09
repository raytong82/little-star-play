import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playPop, playBlowSparkle } from '../../audio/sfx';
import { getArObjectOpacity } from '../../storage/arOpacityStore';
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

const COVERS = [
  { id: 'foam', emoji: '🫧', base: '#f8fafc', dot: '#bae6fd' },
  { id: 'mud', emoji: '🟤', base: '#a16207', dot: '#78350f' },
  { id: 'snow', emoji: '❄️', base: '#e0f2fe', dot: '#ffffff' },
];
const PICTURES = ['🐘', '🦁', '🐼', '🐯', '🦒', '🐬', '🚒', '🦄'];
const COLS = 20;
const ROWS = 10;
const TARGET = 0.85;

interface St {
  cover: HTMLCanvasElement | null;
  coverId: string;
  picture: string;
  cells: boolean[];
  count: number;
  idle: number;
  sponge: { x: number; y: number };
  last: Record<string, { x: number; y: number }>;
  fade: number;
  finished: boolean;
  particles: Particle[];
  w: number;
  h: number;
}
const fresh = (): St => ({
  cover: null,
  coverId: '',
  picture: PICTURES[Math.floor(Math.random() * PICTURES.length)],
  cells: new Array(COLS * ROWS).fill(false),
  count: 0,
  idle: 0,
  sponge: { x: 0, y: 0 },
  last: {},
  fade: 1,
  finished: false,
  particles: [],
  w: 0,
  h: 0,
});

function paintCover(s: St, w: number, h: number, coverId: string) {
  const c = s.cover ?? document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return;
  const def = COVERS.find((x) => x.id === coverId) ?? COVERS[0];
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = def.base;
  g.fillRect(0, 0, w, h);
  g.fillStyle = def.dot;
  const n = Math.round((w * h) / 2600);
  for (let i = 0; i < n; i++) {
    g.globalAlpha = 0.25 + Math.random() * 0.5;
    g.beginPath();
    g.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 16, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  s.cover = c;
  s.coverId = coverId;
  s.w = w;
  s.h = h;
  s.cells.fill(false);
  s.count = 0;
}

export const BubbleWashGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [coverId, setCoverId] = useState('foam');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const coverRef = useRef(coverId);
  coverRef.current = coverId;

  const doneRef = useRef(false);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    doneRef.current = false;
    setDone(null);
  }, []);

  const wipe = (s: St, x: number, y: number, r: number, key: string, w: number, h: number) => {
    const g = s.cover?.getContext('2d');
    if (!g) return;
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineWidth = r * 2;
    const prev = s.last[key];
    g.beginPath();
    if (prev && Math.hypot(prev.x - x, prev.y - y) < w * 0.4) g.moveTo(prev.x, prev.y);
    else g.moveTo(x, y);
    g.lineTo(x, y);
    g.stroke();
    s.last[key] = { x, y };
    // progress grid
    const cw = w / COLS;
    const ch = h / ROWS;
    let added = 0;
    for (let cy = 0; cy < ROWS; cy++) {
      for (let cx = 0; cx < COLS; cx++) {
        const idx = cy * COLS + cx;
        if (s.cells[idx]) continue;
        if (Math.hypot((cx + 0.5) * cw - x, (cy + 0.5) * ch - y) < r) {
          s.cells[idx] = true;
          s.count += 1;
          added += 1;
        }
      }
    }
    return added;
  };

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    if (!s.cover || s.w !== w || s.h !== h || s.coverId !== coverRef.current) {
      paintCover(s, w, h, coverRef.current);
      s.sponge = { x: w * 0.2, y: h * 0.5 };
    }
    // Translucent hidden animal over the live camera feed (no opaque background!)
    drawEmoji(ctx, s.picture, w / 2, h / 2, u * 0.68, 0, 0.95);

    const brush = u * 0.17;
    let progressed = 0;
    if (!s.finished) {
      const sideCount: Record<string, number> = { L: 0, R: 0 };
      for (const hd of t.hands) {
        const k = `${hd.side}${sideCount[hd.side]++}`;
        progressed += wipe(s, hd.x, hd.y, Math.max(brush, hd.r * 1.2), k, w, h) ?? 0;
      }
      s.idle = progressed > 0 ? 0 : s.idle + dt;
      if (s.idle > 6) {
        // friendly sponge helps clean the next dirty spot
        const idx = s.cells.findIndex((c) => !c);
        if (idx >= 0) {
          const tx = ((idx % COLS) + 0.5) * (w / COLS);
          const ty = (Math.floor(idx / COLS) + 0.5) * (h / ROWS);
          const d = Math.hypot(tx - s.sponge.x, ty - s.sponge.y) || 1;
          const sp = w * 0.18 * t.speed * dt;
          s.sponge.x += ((tx - s.sponge.x) / d) * Math.min(sp, d);
          s.sponge.y += ((ty - s.sponge.y) / d) * Math.min(sp, d);
          wipe(s, s.sponge.x, s.sponge.y, brush, 'sponge', w, h);
        }
      }
      if (progressed > 0 && Math.random() < 0.3) playSfx(() => playBlowSparkle());
      if (s.count / (COLS * ROWS) >= TARGET && !doneRef.current) {
        s.finished = true;
        doneRef.current = true;
        burst(s.particles, w / 2, h / 2, 60, CONFETTI_COLORS, 320);
        playSfx(() => playFanfare());
        setDone({ title: tUi('twinDoneTitle', lang), subtitle: s.picture });
      }
    } else {
      s.fade = Math.max(0, s.fade - dt * 1.5);
    }

    const frac = s.count / (COLS * ROWS);
    const op = getArObjectOpacity();
    ctx.globalAlpha = (s.finished ? s.fade : 1) * 0.72 * op;
    if (s.cover) ctx.drawImage(s.cover, 0, 0);
    ctx.globalAlpha = 1;
    if (s.idle > 6 && !s.finished) {
      drawEmoji(ctx, '🧽', s.sponge.x, s.sponge.y, u * 0.28, Math.sin(performance.now() / 150) * 0.3, 0.96);
    }
    stepParticles(ctx, s.particles, dt);
    drawProgressBar(ctx, w / 2 - u * 0.4, u * 0.05, u * 0.8, u * 0.05, frac / TARGET, '#4ade80');
    drawLabel(ctx, '🫧 🧼 🫧', w / 2, u * 0.16, u * 0.07);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="bubblewash_intro"
      options={<EmojiPicker items={COVERS} value={coverId} onChange={setCoverId} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
