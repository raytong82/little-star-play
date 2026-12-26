import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Language, VoiceClipId, tUi } from '../../i18n/translations';
import {
  isAudioMuted,
  playAudioFile,
  playVoice,
  stopAnimalAudio,
  stopVoice,
} from '../../audio/audioManager';
import { assetUrl } from '../../utils/assetUrl';
import {
  BubbleRevealObjectId,
  playBlowSparkle,
  playBubbleRevealJingle,
  playFanfare,
  playPop,
} from '../../audio/sfx';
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

interface RevealItem {
  id: BubbleRevealObjectId;
  emoji: string;
  name: Record<Language, string>;
  voiceClip: VoiceClipId;
  animalAudioUrl?: string;
}

const REVEAL_ITEMS: RevealItem[] = [
  {
    id: 'elephant',
    emoji: '🐘',
    name: { yue: '大象', en: 'Elephant' },
    voiceClip: 'bubblewash_reveal_elephant',
    animalAudioUrl: assetUrl('audio/animals/elephant.mp3'),
  },
  {
    id: 'lion',
    emoji: '🦁',
    name: { yue: '獅子', en: 'Lion' },
    voiceClip: 'bubblewash_reveal_lion',
    animalAudioUrl: assetUrl('audio/animals/lion.mp3'),
  },
  {
    id: 'panda',
    emoji: '🐼',
    name: { yue: '熊貓', en: 'Panda' },
    voiceClip: 'bubblewash_reveal_panda',
  },
  {
    id: 'tiger',
    emoji: '🐯',
    name: { yue: '老虎', en: 'Tiger' },
    voiceClip: 'bubblewash_reveal_tiger',
  },
  {
    id: 'giraffe',
    emoji: '🦒',
    name: { yue: '長頸鹿', en: 'Giraffe' },
    voiceClip: 'bubblewash_reveal_giraffe',
  },
  {
    id: 'dolphin',
    emoji: '🐬',
    name: { yue: '海豚', en: 'Dolphin' },
    voiceClip: 'bubblewash_reveal_dolphin',
  },
  {
    id: 'firetruck',
    emoji: '🚒',
    name: { yue: '消防車', en: 'Fire Truck' },
    voiceClip: 'bubblewash_reveal_firetruck',
  },
  {
    id: 'unicorn',
    emoji: '🦄',
    name: { yue: '獨角獸', en: 'Unicorn' },
    voiceClip: 'bubblewash_reveal_unicorn',
  },
];

const COLS = 20;
const ROWS = 10;
const TARGET = 0.85;
const REVEAL_DURATION = 3.4;

interface St {
  cover: HTMLCanvasElement | null;
  coverId: string;
  item: RevealItem;
  cells: boolean[];
  count: number;
  idle: number;
  sponge: { x: number; y: number };
  last: Record<string, { x: number; y: number }>;
  fade: number;
  revealing: boolean;
  revealAge: number;
  midBurstDone: boolean;
  finished: boolean;
  particles: Particle[];
  w: number;
  h: number;
}

function pickRevealItem(prevId?: BubbleRevealObjectId): RevealItem {
  const pool = prevId ? REVEAL_ITEMS.filter((it) => it.id !== prevId) : REVEAL_ITEMS;
  return pool[Math.floor(Math.random() * pool.length)];
}

const fresh = (prevId?: BubbleRevealObjectId): St => ({
  cover: null,
  coverId: '',
  item: pickRevealItem(prevId),
  cells: new Array(COLS * ROWS).fill(false),
  count: 0,
  idle: 0,
  sponge: { x: 0, y: 0 },
  last: {},
  fade: 1,
  revealing: false,
  revealAge: 0,
  midBurstDone: false,
  finished: false,
  particles: [],
  w: 0,
  h: 0,
});

export function computeBubbleRevealOpacity(
  washedCount: number,
  totalCells: number,
  targetFraction = TARGET,
): number {
  if (washedCount <= 0 || totalCells <= 0 || targetFraction <= 0) return 0;
  return Math.min(1, Math.max(0, washedCount / (totalCells * targetFraction)));
}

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
  const mountedRef = useRef(true);
  const revealVoiceTimerRef = useRef<number | null>(null);

  const clearRevealAudio = useCallback(() => {
    if (revealVoiceTimerRef.current !== null) {
      window.clearTimeout(revealVoiceTimerRef.current);
      revealVoiceTimerRef.current = null;
    }
    stopAnimalAudio();
    stopVoice();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearRevealAudio();
    };
  }, [clearRevealAudio]);

  const restart = useCallback(() => {
    clearRevealAudio();
    playSfx(() => playPop(2));
    st.current = fresh(st.current.item.id);
    doneRef.current = false;
    setDone(null);
  }, [clearRevealAudio]);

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

    const brush = u * 0.17;
    let progressed = 0;

    if (!s.revealing && !s.finished) {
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

      if (s.count / (COLS * ROWS) >= TARGET) {
        s.revealing = true;
        s.revealAge = 0;
        s.midBurstDone = false;
        burst(s.particles, w / 2, h / 2, 70, CONFETTI_COLORS, 340);

        if (!isAudioMuted()) {
          if (s.item.animalAudioUrl) {
            playAudioFile(s.item.animalAudioUrl, 1600);
          } else {
            playBubbleRevealJingle(s.item.id);
          }
          if (revealVoiceTimerRef.current !== null) {
            window.clearTimeout(revealVoiceTimerRef.current);
          }
          const delayMs = s.item.animalAudioUrl ? 650 : 500;
          const targetClip = s.item.voiceClip;
          const targetLang = t.lang;
          revealVoiceTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current && st.current === s) {
              playVoice(targetClip, targetLang);
            }
          }, delayMs);
        }
      }
    } else if (s.revealing && !s.finished) {
      s.revealAge += dt;
      s.fade = Math.max(0, s.fade - dt * 2.8);

      if (s.revealAge >= 1.4 && !s.midBurstDone) {
        s.midBurstDone = true;
        burst(s.particles, w / 2, h * 0.45, 45, CONFETTI_COLORS, 260);
      }

      if (s.revealAge >= REVEAL_DURATION && !doneRef.current) {
        s.finished = true;
        doneRef.current = true;
        playSfx(() => playFanfare());
        setDone({
          title: tUi('twinDoneTitle', t.lang),
          subtitle: `${s.item.emoji} ${s.item.name[t.lang]}`,
        });
      }
    }

    // Draw hidden or revealed object (starts at 0 opacity and becomes clearer as bubbles are washed away)
    const frac = s.count / (COLS * ROWS);
    if (s.revealing || s.finished) {
      const pulse = 1 + 0.08 * Math.sin(s.revealAge * 5);
      const ringR = u * 0.36 * pulse;

      // Glowing sparkle ring behind revealed object
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(4, u * 0.015);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Orbiting sparkles & stars
      const orbitCount = 6;
      for (let i = 0; i < orbitCount; i++) {
        const angle = s.revealAge * 1.8 + (i * Math.PI * 2) / orbitCount;
        const ox = w / 2 + Math.cos(angle) * ringR;
        const oy = h / 2 + Math.sin(angle) * ringR;
        drawEmoji(ctx, i % 2 === 0 ? '✨' : '⭐', ox, oy, u * 0.11, angle, 0.92, false);
      }

      const popScale = 1 + 0.15 * Math.min(1, s.revealAge * 3);
      const yOffset = -Math.abs(Math.sin(s.revealAge * 5.2)) * u * 0.06;
      const rot = Math.sin(s.revealAge * 4.5) * 0.14;
      drawEmoji(ctx, s.item.emoji, w / 2, h / 2 + yOffset, u * 0.68 * popScale, rot, 0.98);
    } else {
      const revealAlpha = computeBubbleRevealOpacity(s.count, COLS * ROWS, TARGET);
      if (revealAlpha > 0.005) {
        drawEmoji(ctx, s.item.emoji, w / 2, h / 2, u * 0.68, 0, revealAlpha);
      }
    }

    ctx.globalAlpha = (s.revealing || s.finished ? s.fade : 1) * 0.72;
    if (s.cover && ctx.globalAlpha > 0.01) ctx.drawImage(s.cover, 0, 0);
    ctx.globalAlpha = 1;

    if (s.idle > 6 && !s.revealing && !s.finished) {
      drawEmoji(
        ctx,
        '🧽',
        s.sponge.x,
        s.sponge.y,
        u * 0.28,
        Math.sin(performance.now() / 150) * 0.3,
        0.96,
      );
    }

    stepParticles(ctx, s.particles, dt);

    if (s.revealing || s.finished) {
      drawLabel(ctx, '🎉 ✨ 🎉', w / 2, u * 0.14, u * 0.08);
      drawLabel(
        ctx,
        `${s.item.emoji} ${s.item.name[t.lang]}!`,
        w / 2,
        h * 0.84,
        u * 0.1,
        '#fef08a',
      );
    } else {
      drawProgressBar(ctx, w / 2 - u * 0.4, u * 0.05, u * 0.8, u * 0.05, frac / TARGET, '#4ade80');
      drawLabel(ctx, '🫧 🧼 🫧', w / 2, u * 0.16, u * 0.07);
    }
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
