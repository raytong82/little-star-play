import React, { useCallback, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playBalloonBoing, playFanfare, playPop, playSuccessChime } from '../../audio/sfx';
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
  playCue,
  playSfx,
  stepParticles,
} from './twinKit';

const THEMES: Record<string, string[]> = {
  '🍦': ['🍨', '🍓', '🍋', '🫐', '🍒'],
  '🎩': ['🧢', '🎩', '👑', '🎀', '🎓'],
  '🐥': ['🐥', '🐤', '🐣', '🦆', '🦢'],
};
const PICKER = [
  { id: '🍦', emoji: '🍦' },
  { id: '🎩', emoji: '🎩' },
  { id: '🐥', emoji: '🐥' },
];
const GOAL = 8;
const ENDLESS_STEP = 4;

interface FallingScoop {
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
}

interface SideSt {
  stack: string[];
  growTimer: number;
  holdTimer: number;
}

interface St {
  L: SideSt;
  R: SideSt;
  score: number;
  nextMilestone: number;
  idle: number;
  banner: number;
  falling: FallingScoop[];
  particles: Particle[];
}

const side0 = (): SideSt => ({ stack: [], growTimer: 0, holdTimer: 0 });
const fresh = (): St => ({
  L: side0(),
  R: side0(),
  score: 0,
  nextMilestone: ENDLESS_STEP,
  idle: 0,
  banner: 0,
  falling: [],
  particles: [],
});

export const SillyHatStackGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [theme, setTheme] = useState('🍦');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [endlessMode, setEndlessMode] = useState(false);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const endlessRef = useRef(endlessMode);
  endlessRef.current = endlessMode;
  const earnStarRef = useRef(props.onEarnStar);
  earnStarRef.current = props.onEarnStar;
  const doneRef = useRef(false);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    doneRef.current = false;
    setDone(null);
  }, []);

  const tipStack = (
    s: St,
    side: Side,
    fx: number,
    fy: number,
    size: number,
    tilt: number,
    cueLang: TwinCtx['lang'],
  ) => {
    const ss = s[side];
    const len = ss.stack.length;
    const dir = tilt >= 0 ? 1 : -1;
    ss.stack.forEach((emoji, idx) => {
      s.falling.push({
        emoji,
        x: fx + idx * tilt * 22,
        y: fy - (idx + 0.5) * size * 0.42,
        vx: dir * (70 + idx * 35),
        vy: -120 - idx * 30,
        rot: 0,
        vrot: dir * (4 + idx),
        size: size * 0.66,
      });
    });
    ss.stack = [];
    ss.growTimer = 0;
    ss.holdTimer = 0;
    burst(s.particles, fx, fy - size * 0.6, 18, [SIDE_COLOR[side], ...CONFETTI_COLORS], 210);
    playSfx(() => playBalloonBoing(len));
    playCue('cue_tumble', cueLang);
    if (len >= 3) {
      s.score += 1;
      s.idle = 0;
      s.banner = 1.4;
      playSfx(() => playSuccessChime());
    }
  };

  const addScoop = (s: St, side: Side, items: string[], fx: number, fy: number) => {
    const ss = s[side];
    if (ss.stack.length >= 5) return;
    ss.stack.push(items[ss.stack.length % items.length]);
    s.idle = 0;
    burst(s.particles, fx, fy - ss.stack.length * 24, 10, [SIDE_COLOR[side], '#fde047', '#ffffff'], 140);
    playSfx(() => playPop(ss.stack.length));
    if (ss.stack.length === 5) {
      s.score += 1;
      s.banner = 1.6;
      ss.holdTimer = 1.4;
      burst(s.particles, fx, fy - 110, 32, CONFETTI_COLORS, 240);
      playSfx(() => playSuccessChime());
    }
  };

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);
    const items = THEMES[themeRef.current] ?? THEMES['🍦'];
    s.idle += dt;
    s.banner = Math.max(0, s.banner - dt);

    (['L', 'R'] as Side[]).forEach((side) => {
      const ss = s[side];
      const face = t.faces.find((f) => f.side === side);
      const ax = face ? face.foreheadX : side === 'L' ? t.zones.centerL : t.zones.centerR;
      const ay = face ? face.foreheadY - face.size * 0.08 : h * 0.72;
      const fSize = face ? face.size : u * 0.3;
      const tilt = face ? face.tilt : 0;

      if (ss.holdTimer > 0) {
        ss.holdTimer -= dt;
        if (ss.holdTimer <= 0) {
          ss.stack = [];
          ss.growTimer = 0;
        }
      } else if (face) {
        if (Math.abs(face.tilt) > 0.28 && ss.stack.length >= 2) {
          tipStack(s, side, ax, ay, fSize, face.tilt, t.lang);
        } else if (Math.abs(face.tilt) < 0.22 && ss.stack.length < 5) {
          ss.growTimer += dt;
          if (ss.growTimer >= 1.5 / t.speed) {
            ss.growTimer = 0;
            addScoop(s, side, items, ax, ay);
          }
        }
      }

      // Draw stack anchored above forehead
      if (ss.stack.length === 0 && !face) {
        drawEmoji(ctx, items[0], ax, ay - u * 0.08, u * 0.24, 0, 0.62);
      } else {
        ss.stack.forEach((emoji, idx) => {
          const stepY = fSize * 0.44;
          const sway = Math.sin(tilt) * (idx + 1) * stepY * 0.7;
          drawEmoji(
            ctx,
            emoji,
            ax + sway,
            ay - (idx + 0.55) * stepY,
            fSize * 0.66,
            tilt * 0.85,
            0.96,
          );
        });
      }
    });

    // Auto-help so toddlers stay rewarded smoothly
    if (s.idle > 9 && !doneRef.current) {
      s.idle = 0;
      const side: Side = s.L.stack.length <= s.R.stack.length ? 'L' : 'R';
      const face = t.faces.find((f) => f.side === side);
      const ax = face ? face.foreheadX : side === 'L' ? t.zones.centerL : t.zones.centerR;
      const ay = face ? face.foreheadY : h * 0.72;
      if (s[side].stack.length < 5) {
        addScoop(s, side, items, ax, ay);
      } else {
        s.score += 1;
        s[side].stack = [];
      }
    }

    // Update & draw falling tipped scoops
    for (let i = s.falling.length - 1; i >= 0; i--) {
      const f = s.falling[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 420 * dt;
      f.rot += f.vrot * dt;
      drawEmoji(ctx, f.emoji, f.x, f.y, f.size, f.rot, 0.96);
      if (f.y > h + 60) s.falling.splice(i, 1);
    }

    stepParticles(ctx, s.particles, dt);

    if (s.banner > 0) {
      drawLabel(ctx, 'MEGA TOWER! ⭐', w / 2, h * 0.35, u * 0.1, '#fde047');
    } else if (t.faces.length === 0) {
      drawLabel(ctx, tUi('twinStackHint', lang), w / 2, h * 0.3, u * 0.065, '#fde047');
    }
    const scoreText = endlessRef.current ? `♾️ ${s.score} ${themeRef.current}` : `${Math.min(s.score, GOAL)} / ${GOAL} ${themeRef.current}`;
    drawLabel(ctx, scoreText, w / 2, u * 0.1, u * 0.08);

    if (endlessRef.current) {
      if (s.score >= s.nextMilestone) {
        s.nextMilestone += ENDLESS_STEP;
        earnStarRef.current();
        playSfx(() => playFanfare());
        burst(s.particles, w * 0.5, h * 0.3, 45, CONFETTI_COLORS, 290);
      }
    } else if (s.score >= GOAL && !doneRef.current) {
      doneRef.current = true;
      playSfx(() => playFanfare());
      setDone({ title: tUi('twinDoneTitle', lang), subtitle: `${themeRef.current} 🎉` });
    }
  };

  return (
    <TwinShell
      {...props}
      mode="faces"
      introClip="hatstack_intro"
      options={<EmojiPicker items={PICKER} value={theme} onChange={setTheme} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      endlessMode={endlessMode}
      onEndlessToggle={(v) => {
        setEndlessMode(v);
        if (v) {
          doneRef.current = false;
          setDone(null);
          st.current.nextMilestone = (Math.floor(st.current.score / ENDLESS_STEP) + 1) * ENDLESS_STEP;
        }
      }}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
