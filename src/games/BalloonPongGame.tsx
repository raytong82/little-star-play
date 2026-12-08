import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, UiTextKey } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playBalloonBoing, playPop, playSuccessChime } from '../audio/sfx';
import { isAudioMuted } from '../audio/audioManager';

interface BalloonPongGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type PongObjectId = 'balloon' | 'bubble' | 'beachball' | 'star' | 'butterfly' | 'donut';
type SpeedLevel = 1 | 2 | 3 | 4 | 5;

const PONG_OBJECTS: { id: PongObjectId; emoji: string; labelKey: UiTextKey }[] = [
  { id: 'balloon', emoji: '🎈', labelKey: 'pongObjBalloon' },
  { id: 'bubble', emoji: '🫧', labelKey: 'pongObjBubble' },
  { id: 'beachball', emoji: '🏖️', labelKey: 'pongObjBeachball' },
  { id: 'star', emoji: '⭐', labelKey: 'pongObjStar' },
  { id: 'butterfly', emoji: '🦋', labelKey: 'pongObjButterfly' },
  { id: 'donut', emoji: '🍩', labelKey: 'pongObjDonut' },
];

const SPEED_PRESETS: Record<
  SpeedLevel,
  { emoji: string; courtLengthsPerSec: number; labelKey: UiTextKey }
> = {
  1: { emoji: '🐌', courtLengthsPerSec: 0.2, labelKey: 'pongSpeed1' },
  2: { emoji: '🐢', courtLengthsPerSec: 0.3, labelKey: 'pongSpeed2' },
  3: { emoji: '🐥', courtLengthsPerSec: 0.42, labelKey: 'pongSpeed3' },
  4: { emoji: '🐇', courtLengthsPerSec: 0.58, labelKey: 'pongSpeed4' },
  5: { emoji: '🚀', courtLengthsPerSec: 0.78, labelKey: 'pongSpeed5' },
};

const WIN_SCORE = 5;
const P1_LONG = 0.068;
const P2_LONG = 0.932;
const PADDLE_HALF_LEN = 0.145; // 29% of cross-axis for generous kid-friendly hits

interface TrailPoint {
  longPos: number;
  crossPos: number;
  life: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

interface PongRuntimeState {
  longPos: number;
  crossPos: number;
  longDir: 1 | -1;
  angleRad: number;
  p1Cross: number;
  p2Cross: number;
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  servePause: number;
  squash: number;
  spinAngle: number;
  p1HitFlash: number;
  p2HitFlash: number;
  p1HasMoved: boolean;
  p2HasMoved: boolean;
  pointBanner: 'blue' | 'pink' | null;
  trail: TrailPoint[];
  particles: BurstParticle[];
}

function createInitialRuntime(): PongRuntimeState {
  const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  const sign = Math.random() > 0.5 ? 1 : -1;
  return {
    longPos: 0.5,
    crossPos: 0.5,
    longDir: dir,
    angleRad: sign * (0.22 + Math.random() * 0.16),
    p1Cross: 0.5,
    p2Cross: 0.5,
    p1Score: 0,
    p2Score: 0,
    rally: 0,
    bestRally: 0,
    servePause: 0.55,
    squash: 0,
    spinAngle: 0,
    p1HitFlash: 0,
    p2HitFlash: 0,
    p1HasMoved: false,
    p2HasMoved: false,
    pointBanner: null,
    trail: [],
    particles: [],
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(0, -outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(Math.cos(rot) * outerRadius, Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(Math.cos(rot) * innerRadius, Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
}

function spawnParticles(
  list: BurstParticle[],
  x: number,
  y: number,
  count: number,
  colors: string[],
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 70 + Math.random() * 140;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 3.5 + Math.random() * 4.5,
      color: colors[i % colors.length],
      life: 1,
    });
  }
  if (list.length > 90) {
    list.splice(0, list.length - 90);
  }
}

export const BalloonPongGame: React.FC<BalloonPongGameProps> = ({
  mascot,
  paused,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [selectedObject, setSelectedObject] = useState<PongObjectId>('balloon');
  const [speedLevel, setSpeedLevel] = useState<SpeedLevel>(2);
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= window.innerHeight : true,
  );
  const [winner, setWinner] = useState<'blue' | 'pink' | null>(null);
  const [finalBestRally, setFinalBestRally] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageSizeRef = useRef<{ width: number; height: number }>({ width: 640, height: 360 });
  const isLandscapeRef = useRef<boolean>(isLandscape);
  const selectedObjectRef = useRef<PongObjectId>(selectedObject);
  const speedLevelRef = useRef<SpeedLevel>(speedLevel);
  const langRef = useRef(lang);
  const stateRef = useRef<PongRuntimeState>(createInitialRuntime());
  const activePointersRef = useRef<Map<number, 'p1' | 'p2'>>(new Map());
  const pressedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    selectedObjectRef.current = selectedObject;
  }, [selectedObject]);

  useEffect(() => {
    speedLevelRef.current = speedLevel;
  }, [speedLevel]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    speak('balloonpong_intro', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Measure container & auto-switch Left/Right (landscape) <-> Top/Bottom (portrait)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      stageSizeRef.current = { width, height };
      const nextLandscape = width >= height;
      if (nextLandscape !== isLandscapeRef.current) {
        isLandscapeRef.current = nextLandscape;
        setIsLandscape(nextLandscape);
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(width * dpr);
        const targetH = Math.round(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
      }
    };

    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keyboard support (W/S or A/D for P1, Arrow keys for P2)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'W', 's', 'S', 'a', 'A', 'd', 'D'].includes(
          e.key,
        )
      ) {
        pressedKeysRef.current.add(e.key);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleRestartMatch = useCallback(() => {
    playPop(2);
    stateRef.current = createInitialRuntime();
    activePointersRef.current.clear();
    setWinner(null);
    setFinalBestRally(0);
  }, []);

  // Main 60 FPS game physics & canvas renderer
  useEffect(() => {
    let rafId = 0;
    let lastNow = 0;

    const drawPaddle = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      pw: number,
      ph: number,
      fillColor: string,
      borderColor: string,
      flash: number,
      ballX: number,
      ballY: number,
      isPortraitMode: boolean,
    ) => {
      const scale = 1 + flash * 0.14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Soft shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      drawRoundedRect(ctx, -pw / 2 + 2, -ph / 2 + 4, pw, ph, Math.min(pw, ph) / 2);
      ctx.fill();

      // Main pill paddle
      ctx.fillStyle = fillColor;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, -pw / 2, -ph / 2, pw, ph, Math.min(pw, ph) / 2);
      ctx.fill();
      ctx.stroke();

      // Cute glossy highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      if (isPortraitMode) {
        drawRoundedRect(ctx, -pw * 0.34, -ph * 0.32, pw * 0.68, Math.max(4, ph * 0.24), 4);
      } else {
        drawRoundedRect(ctx, -pw * 0.32, -ph * 0.34, Math.max(4, pw * 0.24), ph * 0.68, 4);
      }
      ctx.fill();

      // Cute eyes tracking the object!
      const lookAngle = Math.atan2(ballY - cy, ballX - cx);
      const pupilDx = Math.cos(lookAngle) * 1.8;
      const pupilDy = Math.sin(lookAngle) * 1.8;
      const eyeOffset = isPortraitMode ? 9 : 11;
      const eyeCoords = isPortraitMode
        ? [
            { x: -eyeOffset, y: 0 },
            { x: eyeOffset, y: 0 },
          ]
        : [
            { x: 0, y: -eyeOffset },
            { x: 0, y: eyeOffset },
          ];
      eyeCoords.forEach((ep) => {
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ep.x + pupilDx, ep.y + pupilDy, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
      });

      ctx.restore();
    };

    const drawObject = (
      ctx: CanvasRenderingContext2D,
      obj: PongObjectId,
      x: number,
      y: number,
      r: number,
      squash: number,
      spinAngle: number,
      vx: number,
      vy: number,
      nowMs: number,
    ) => {
      const moveAngle = Math.atan2(vy, vx);
      const bobY = obj === 'balloon' ? Math.sin(nowMs * 0.0045) * 3 : 0;

      ctx.save();
      ctx.translate(x, y + bobY);

      if (squash > 0.01) {
        ctx.rotate(moveAngle);
        ctx.scale(1 - squash * 0.25, 1 + squash * 0.28);
        ctx.rotate(-moveAngle);
      }

      if (obj === 'balloon') {
        // Wavy curly ribbon string trailing behind direction of travel
        ctx.save();
        ctx.rotate(moveAngle + Math.PI);
        ctx.beginPath();
        const wave = Math.sin(nowMs * 0.01) * 5;
        ctx.moveTo(r * 0.95, 0);
        ctx.quadraticCurveTo(r * 1.45, wave, r * 1.9, -wave * 0.8);
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Balloon knot
        ctx.beginPath();
        ctx.moveTo(r * 0.84, -4.5);
        ctx.lineTo(r * 1.04, 0);
        ctx.lineTo(r * 0.84, 4.5);
        ctx.closePath();
        ctx.fillStyle = '#e11d48';
        ctx.fill();
        ctx.restore();

        // Glossy balloon oval
        const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r * 1.05);
        grad.addColorStop(0, '#fda4af');
        grad.addColorStop(0.55, '#fb7185');
        grad.addColorStop(1, '#e11d48');
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.92, r * 1.02, 0, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#be123c';
        ctx.stroke();

        // Specular shine
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.2, r * 0.34, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fill();

        // Cute smiling face
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-r * 0.24, -r * 0.06, r * 0.09, 0, Math.PI * 2);
        ctx.arc(r * 0.24, -r * 0.06, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else if (obj === 'bubble') {
        const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        grad.addColorStop(0.65, 'rgba(125, 211, 252, 0.34)');
        grad.addColorStop(0.88, 'rgba(244, 114, 182, 0.48)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0.88)');
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.stroke();

        // Iridescent top-left arc
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, -2.55, -1.55);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(r * 0.36, r * 0.36, r * 0.14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fill();
      } else if (obj === 'beachball') {
        ctx.rotate(spinAngle);
        const colors = ['#ef4444', '#ffffff', '#facc15', '#ffffff', '#38bdf8', '#22c55e'];
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r + 2, (i * Math.PI) / 3, ((i + 1) * Math.PI) / 3);
          ctx.closePath();
          ctx.fillStyle = colors[i];
          ctx.fill();
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#1e293b';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#1e293b';
        ctx.stroke();
      } else if (obj === 'star') {
        ctx.rotate(Math.sin(nowMs * 0.004) * 0.25);
        drawStarPath(ctx, 5, r * 1.12, r * 0.56);
        const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r * 1.1);
        grad.addColorStop(0, '#fef9c3');
        grad.addColorStop(0.5, '#fde047');
        grad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#d97706';
        ctx.stroke();

        // Smiling face
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-r * 0.2, -r * 0.06, r * 0.085, 0, Math.PI * 2);
        ctx.arc(r * 0.2, -r * 0.06, r * 0.085, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else if (obj === 'butterfly') {
        const wingFlap = 0.62 + 0.38 * Math.abs(Math.sin(nowMs * 0.013));
        ctx.rotate(moveAngle + Math.PI / 2);

        // Left & right wings
        [-1, 1].forEach((side) => {
          ctx.save();
          ctx.scale(side * wingFlap, 1);
          // Upper wing
          ctx.beginPath();
          ctx.ellipse(r * 0.55, -r * 0.26, r * 0.62, r * 0.46, -0.35, 0, Math.PI * 2);
          ctx.fillStyle = '#c084fc';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#7e22ce';
          ctx.stroke();
          // Lower wing
          ctx.beginPath();
          ctx.ellipse(r * 0.44, r * 0.34, r * 0.46, r * 0.36, 0.35, 0, Math.PI * 2);
          ctx.fillStyle = '#f472b6';
          ctx.fill();
          ctx.strokeStyle = '#be185d';
          ctx.stroke();
          // Cute wing dot
          ctx.beginPath();
          ctx.arc(r * 0.58, -r * 0.26, r * 0.17, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047';
          ctx.fill();
          ctx.restore();
        });

        // Body & antennae
        ctx.fillStyle = '#1e293b';
        drawRoundedRect(ctx, -r * 0.14, -r * 0.52, r * 0.28, r * 1.05, r * 0.14);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-3, -r * 0.48);
        ctx.quadraticCurveTo(-9, -r * 0.85, -13, -r * 0.82);
        ctx.moveTo(3, -r * 0.48);
        ctx.quadraticCurveTo(9, -r * 0.85, 13, -r * 0.82);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else {
        // 'donut'
        ctx.rotate(spinAngle);
        // Dough base
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#b45309';
        ctx.stroke();

        // Pink frosting ring
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
        ctx.fillStyle = '#f472b6';
        ctx.fill();

        // Sprinkles
        const sprinkleColors = ['#38bdf8', '#fde047', '#4ade80', '#ffffff', '#fb7185'];
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8 + 0.2;
          const sx = Math.cos(a) * r * 0.58;
          const sy = Math.sin(a) * r * 0.58;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(a + 0.8);
          ctx.fillStyle = sprinkleColors[i % sprinkleColors.length];
          drawRoundedRect(ctx, -4, -1.8, 8, 3.6, 1.8);
          ctx.fill();
          ctx.restore();
        }

        // Donut hole
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = '#f0f9ff';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#b45309';
        ctx.stroke();
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      rafId = window.requestAnimationFrame(loop);
      const dt = lastNow > 0 ? Math.min((now - lastNow) / 1000, 0.05) : 0.016;
      lastNow = now;

      const { width: w, height: h } = stageSizeRef.current;
      const canvas = canvasRef.current;
      if (!canvas || w < 20 || h < 20) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isLand = isLandscapeRef.current;
      const longPx = isLand ? w : h;
      const crossPx = isLand ? h : w;
      const ballRadiusPx = Math.max(22, Math.min(36, Math.min(w, h) * 0.072));
      const paddleHalfThickPx = Math.max(9, Math.min(14, Math.min(w, h) * 0.028));
      const rLong = ballRadiusPx / longPx;
      const rCross = ballRadiusPx / crossPx;

      const st = stateRef.current;
      const minClamp = PADDLE_HALF_LEN + 0.02;
      const maxClamp = 1 - PADDLE_HALF_LEN - 0.02;

      // Keyboard movement for P1 and P2
      if (!paused && !winner) {
        const keys = pressedKeysRef.current;
        const keySpeed = 0.88;
        if (keys.has('w') || keys.has('W') || (!isLand && (keys.has('a') || keys.has('A')))) {
          st.p1Cross = Math.max(minClamp, st.p1Cross - keySpeed * dt);
          st.p1HasMoved = true;
        }
        if (keys.has('s') || keys.has('S') || (!isLand && (keys.has('d') || keys.has('D')))) {
          st.p1Cross = Math.min(maxClamp, st.p1Cross + keySpeed * dt);
          st.p1HasMoved = true;
        }
        if (keys.has('ArrowUp') || (!isLand && keys.has('ArrowLeft'))) {
          st.p2Cross = Math.max(minClamp, st.p2Cross - keySpeed * dt);
          st.p2HasMoved = true;
        }
        if (keys.has('ArrowDown') || (!isLand && keys.has('ArrowRight'))) {
          st.p2Cross = Math.min(maxClamp, st.p2Cross + keySpeed * dt);
          st.p2HasMoved = true;
        }
      }

      // Decay flashes & squash
      st.squash = Math.max(0, st.squash - dt * 2.6);
      st.p1HitFlash = Math.max(0, st.p1HitFlash - dt * 4.5);
      st.p2HitFlash = Math.max(0, st.p2HitFlash - dt * 4.5);

      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.96;
        pt.vy *= 0.96;
        pt.life -= dt * 1.9;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }

      for (let i = st.trail.length - 1; i >= 0; i--) {
        st.trail[i].life -= dt * 3.2;
        if (st.trail[i].life <= 0) st.trail.splice(i, 1);
      }

      // Step ball physics
      let vLongPx = 0;
      let vCrossPx = 0;

      if (!paused && !winner) {
        const speedPreset = SPEED_PRESETS[speedLevelRef.current];
        const rallyBoost = Math.min(1.15, 1 + st.rally * 0.02);
        const speedPx = speedPreset.courtLengthsPerSec * rallyBoost * longPx;
        vLongPx = st.longDir * Math.cos(st.angleRad) * speedPx;
        vCrossPx = Math.sin(st.angleRad) * speedPx;

        if (st.servePause > 0) {
          st.servePause = Math.max(0, st.servePause - dt);
          if (st.servePause <= 0) {
            st.pointBanner = null;
          }
        } else {
          const prevLong = st.longPos;
          st.longPos += (vLongPx * dt) / longPx;
          st.crossPos += (vCrossPx * dt) / crossPx;
          st.spinAngle = (st.spinAngle + dt * (1.8 + speedLevelRef.current * 0.7)) % (Math.PI * 2);

          if (st.trail.length === 0 || Math.hypot(st.longPos - st.trail[st.trail.length - 1].longPos, st.crossPos - st.trail[st.trail.length - 1].crossPos) > 0.018) {
            st.trail.push({ longPos: st.longPos, crossPos: st.crossPos, life: 1 });
            if (st.trail.length > 10) st.trail.shift();
          }

          // Cross-axis side walls
          if (st.crossPos - rCross < 0) {
            st.crossPos = rCross;
            st.angleRad = Math.abs(st.angleRad);
            st.squash = Math.max(st.squash, 0.16);
            const wx = isLand ? st.longPos * w : ballRadiusPx;
            const wy = isLand ? ballRadiusPx : st.longPos * h;
            spawnParticles(st.particles, wx, wy, 5, ['#38bdf8', '#fde047', '#ffffff']);
            if (!isAudioMuted()) playPop(0);
          } else if (st.crossPos + rCross > 1) {
            st.crossPos = 1 - rCross;
            st.angleRad = -Math.abs(st.angleRad);
            st.squash = Math.max(st.squash, 0.16);
            const wx = isLand ? st.longPos * w : w - ballRadiusPx;
            const wy = isLand ? h - ballRadiusPx : st.longPos * h;
            spawnParticles(st.particles, wx, wy, 5, ['#38bdf8', '#fde047', '#ffffff']);
            if (!isAudioMuted()) playPop(0);
          }

          // P1 (Blue: Left / Top) collision
          const p1FaceLong = P1_LONG + paddleHalfThickPx / longPx;
          if (
            st.longDir === -1 &&
            st.longPos - rLong <= p1FaceLong &&
            prevLong - rLong >= P1_LONG - paddleHalfThickPx / longPx - rLong * 0.6 &&
            Math.abs(st.crossPos - st.p1Cross) <= PADDLE_HALF_LEN + rCross * 0.92
          ) {
            st.longPos = p1FaceLong + rLong + 0.002;
            st.longDir = 1;
            const hitOffset = Math.max(
              -1,
              Math.min(1, (st.crossPos - st.p1Cross) / (PADDLE_HALF_LEN + rCross * 0.5)),
            );
            let nextAngle = Math.max(
              -0.68,
              Math.min(0.68, hitOffset * 0.62 + (Math.random() - 0.5) * 0.08),
            );
            if (Math.abs(nextAngle) < 0.08) {
              nextAngle = nextAngle >= 0 ? 0.1 : -0.1;
            }
            st.angleRad = nextAngle;
            st.rally += 1;
            st.bestRally = Math.max(st.bestRally, st.rally);
            st.squash = 0.28;
            st.p1HitFlash = 1;
            const hx = isLand ? p1FaceLong * w : st.crossPos * w;
            const hy = isLand ? st.crossPos * h : p1FaceLong * h;
            spawnParticles(st.particles, hx, hy, 10, ['#38bdf8', '#fde047', '#ffffff', '#60a5fa']);
            if (!isAudioMuted()) playBalloonBoing(st.rally);
          }

          // P2 (Pink: Right / Bottom) collision
          const p2FaceLong = P2_LONG - paddleHalfThickPx / longPx;
          if (
            st.longDir === 1 &&
            st.longPos + rLong >= p2FaceLong &&
            prevLong + rLong <= P2_LONG + paddleHalfThickPx / longPx + rLong * 0.6 &&
            Math.abs(st.crossPos - st.p2Cross) <= PADDLE_HALF_LEN + rCross * 0.92
          ) {
            st.longPos = p2FaceLong - rLong - 0.002;
            st.longDir = -1;
            const hitOffset = Math.max(
              -1,
              Math.min(1, (st.crossPos - st.p2Cross) / (PADDLE_HALF_LEN + rCross * 0.5)),
            );
            let nextAngle = Math.max(
              -0.68,
              Math.min(0.68, hitOffset * 0.62 + (Math.random() - 0.5) * 0.08),
            );
            if (Math.abs(nextAngle) < 0.08) {
              nextAngle = nextAngle >= 0 ? 0.1 : -0.1;
            }
            st.angleRad = nextAngle;
            st.rally += 1;
            st.bestRally = Math.max(st.bestRally, st.rally);
            st.squash = 0.28;
            st.p2HitFlash = 1;
            const hx = isLand ? p2FaceLong * w : st.crossPos * w;
            const hy = isLand ? st.crossPos * h : p2FaceLong * h;
            spawnParticles(st.particles, hx, hy, 10, ['#f472b6', '#fde047', '#ffffff', '#fb7185']);
            if (!isAudioMuted()) playBalloonBoing(st.rally);
          }

          // Check scoring
          if (st.longPos + rLong < 0 || st.longPos - rLong > 1) {
            const scorer: 'blue' | 'pink' = st.longPos + rLong < 0 ? 'pink' : 'blue';
            if (scorer === 'blue') {
              st.p1Score += 1;
            } else {
              st.p2Score += 1;
            }

            const sx = isLand ? (scorer === 'blue' ? w * 0.85 : w * 0.15) : w * 0.5;
            const sy = isLand ? h * 0.5 : scorer === 'blue' ? h * 0.85 : h * 0.15;
            spawnParticles(
              st.particles,
              sx,
              sy,
              20,
              scorer === 'blue'
                ? ['#38bdf8', '#fde047', '#4ade80', '#ffffff']
                : ['#f472b6', '#fde047', '#fb7185', '#ffffff'],
            );
            if (!isAudioMuted()) playSuccessChime();

            if (st.p1Score >= WIN_SCORE || st.p2Score >= WIN_SCORE) {
              setFinalBestRally(st.bestRally);
              onEarnStar();
              setWinner(scorer);
            } else {
              st.pointBanner = scorer;
              st.servePause = 0.95;
              st.rally = 0;
              st.longPos = 0.5;
              st.crossPos = 0.5;
              st.longDir = scorer === 'blue' ? 1 : -1;
              st.angleRad = (Math.random() > 0.5 ? 1 : -1) * (0.2 + Math.random() * 0.18);
              st.trail = [];
            }
          }
        }
      }

      // --- Render Canvas ---
      ctx.save();
      ctx.scale(dpr, dpr);

      // Court soft halves (Blue P1 vs Pink P2)
      if (isLand) {
        const g1 = ctx.createLinearGradient(0, 0, w * 0.5, 0);
        g1.addColorStop(0, '#dbeafe');
        g1.addColorStop(1, '#f0f9ff');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w / 2, h);

        const g2 = ctx.createLinearGradient(w * 0.5, 0, w, 0);
        g2.addColorStop(0, '#fdf2f8');
        g2.addColorStop(1, '#fce7f3');
        ctx.fillStyle = g2;
        ctx.fillRect(w / 2, 0, w / 2, h);

        // Center dashed line
        ctx.save();
        ctx.setLineDash([10, 10]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w / 2, 12);
        ctx.lineTo(w / 2, h - 12);
        ctx.stroke();
        ctx.restore();
      } else {
        const g1 = ctx.createLinearGradient(0, 0, 0, h * 0.5);
        g1.addColorStop(0, '#dbeafe');
        g1.addColorStop(1, '#f0f9ff');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h / 2);

        const g2 = ctx.createLinearGradient(0, h * 0.5, 0, h);
        g2.addColorStop(0, '#fdf2f8');
        g2.addColorStop(1, '#fce7f3');
        ctx.fillStyle = g2;
        ctx.fillRect(0, h / 2, w, h / 2);

        // Center dashed line
        ctx.save();
        ctx.setLineDash([10, 10]);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(12, h / 2);
        ctx.lineTo(w - 12, h / 2);
        ctx.stroke();
        ctx.restore();
      }

      // Center circle
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // In-court translucent scoreboard badges
      const activeLang = langRef.current;
      const blueLabel = tUi('pongBluePlayer', activeLang);
      const pinkLabel = tUi('pongPinkPlayer', activeLang);
      const rallyLabel = tUi('pongRallyLabel', activeLang);

      const drawScoreBadge = (bx: number, by: number, text: string, bg: string, fg: string) => {
        ctx.save();
        ctx.font = '900 15px Nunito, "PingFang HK", sans-serif';
        const metrics = ctx.measureText(text);
        const bw = Math.max(70, metrics.width + 20);
        const bh = 28;
        ctx.fillStyle = bg;
        drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 14);
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx, by + 0.5);
        ctx.restore();
      };

      if (isLand) {
        drawScoreBadge(w * 0.25, 22, `${blueLabel} ${st.p1Score}`, 'rgba(219, 234, 254, 0.9)', '#1d4ed8');
        drawScoreBadge(w * 0.5, 22, `${rallyLabel} ${st.rally}`, 'rgba(255, 255, 255, 0.9)', '#475569');
        drawScoreBadge(w * 0.75, 22, `${pinkLabel} ${st.p2Score}`, 'rgba(252, 231, 243, 0.9)', '#be185d');
      } else {
        drawScoreBadge(w * 0.22, h * 0.5 - 22, `${blueLabel} ${st.p1Score}`, 'rgba(219, 234, 254, 0.92)', '#1d4ed8');
        drawScoreBadge(w * 0.5, h * 0.5, `${rallyLabel} ${st.rally}`, 'rgba(255, 255, 255, 0.92)', '#475569');
        drawScoreBadge(w * 0.78, h * 0.5 + 22, `${pinkLabel} ${st.p2Score}`, 'rgba(252, 231, 243, 0.92)', '#be185d');
      }

      // Compute pixel positions for paddles and ball
      const p1X = isLand ? P1_LONG * w : st.p1Cross * w;
      const p1Y = isLand ? st.p1Cross * h : P1_LONG * h;
      const p2X = isLand ? P2_LONG * w : st.p2Cross * w;
      const p2Y = isLand ? st.p2Cross * h : P2_LONG * h;

      const paddleLenPx = PADDLE_HALF_LEN * 2 * crossPx;
      const paddleW = isLand ? paddleHalfThickPx * 2 : paddleLenPx;
      const paddleH = isLand ? paddleLenPx : paddleHalfThickPx * 2;

      const ballX = isLand ? st.longPos * w : st.crossPos * w;
      const ballY = isLand ? st.crossPos * h : st.longPos * h;

      // Subtle drag hints before each player moves
      ctx.save();
      ctx.font = '800 13px Nunito, "PingFang HK", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!st.p1HasMoved) {
        ctx.fillStyle = 'rgba(29, 78, 216, 0.55)';
        const hint = tUi(isLand ? 'pongDragHintLeft' : 'pongDragHintTop', activeLang);
        ctx.fillText(hint, isLand ? p1X + 44 : p1X, isLand ? p1Y : p1Y + 34);
      }
      if (!st.p2HasMoved) {
        ctx.fillStyle = 'rgba(190, 24, 93, 0.55)';
        const hint = tUi(isLand ? 'pongDragHintLeft' : 'pongDragHintTop', activeLang);
        ctx.fillText(hint, isLand ? p2X - 44 : p2X, isLand ? p2Y : p2Y - 34);
      }
      ctx.restore();

      // Trail behind moving object
      const activeObj = selectedObjectRef.current;
      st.trail.forEach((tp) => {
        const tx = isLand ? tp.longPos * w : tp.crossPos * w;
        const ty = isLand ? tp.crossPos * h : tp.longPos * h;
        ctx.beginPath();
        ctx.arc(tx, ty, ballRadiusPx * 0.42 * tp.life, 0, Math.PI * 2);
        ctx.fillStyle =
          activeObj === 'star'
            ? `rgba(250, 204, 21, ${0.32 * tp.life})`
            : activeObj === 'bubble'
              ? `rgba(125, 211, 252, ${0.28 * tp.life})`
              : `rgba(244, 114, 182, ${0.22 * tp.life})`;
        ctx.fill();
      });

      // Draw Paddles
      drawPaddle(
        ctx,
        p1X,
        p1Y,
        paddleW,
        paddleH,
        '#38bdf8',
        '#0284c7',
        st.p1HitFlash,
        ballX,
        ballY,
        !isLand,
      );
      drawPaddle(
        ctx,
        p2X,
        p2Y,
        paddleW,
        paddleH,
        '#f472b6',
        '#db2777',
        st.p2HitFlash,
        ballX,
        ballY,
        !isLand,
      );

      // Draw Burst Particles
      st.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Draw Active Bouncing Object
      drawObject(
        ctx,
        activeObj,
        ballX,
        ballY,
        ballRadiusPx,
        st.squash,
        st.spinAngle,
        isLand ? vLongPx : vCrossPx,
        isLand ? vCrossPx : vLongPx,
        now,
      );

      // Positive point scored banner
      if (st.pointBanner && !winner) {
        const bannerText = tUi(
          st.pointBanner === 'blue' ? 'pongBluePoint' : 'pongPinkPoint',
          activeLang,
        );
        ctx.save();
        ctx.font = '900 22px Nunito, "PingFang HK", sans-serif';
        const metrics = ctx.measureText(bannerText);
        const bw = Math.min(w - 24, metrics.width + 44);
        const bh = 46;
        ctx.fillStyle = st.pointBanner === 'blue' ? 'rgba(219, 234, 254, 0.96)' : 'rgba(252, 231, 243, 0.96)';
        ctx.strokeStyle = st.pointBanner === 'blue' ? '#3b82f6' : '#ec4899';
        ctx.lineWidth = 3.5;
        drawRoundedRect(ctx, w / 2 - bw / 2, h / 2 - bh / 2, bw, bh, 23);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = st.pointBanner === 'blue' ? '#1d4ed8' : '#be185d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bannerText, w / 2, h / 2 + 1);
        ctx.restore();
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onEarnStar, paused, winner]);

  // Multi-touch independent paddle handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const isLand = isLandscapeRef.current;
    const player: 'p1' | 'p2' = (isLand ? relX : relY) < 0.5 ? 'p1' : 'p2';
    activePointersRef.current.set(e.pointerId, player);

    const cross = isLand ? relY : relX;
    const clamped = Math.max(PADDLE_HALF_LEN + 0.02, Math.min(1 - PADDLE_HALF_LEN - 0.02, cross));
    if (player === 'p1') {
      stateRef.current.p1Cross = clamped;
      stateRef.current.p1HasMoved = true;
    } else {
      stateRef.current.p2Cross = clamped;
      stateRef.current.p2HasMoved = true;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const player = activePointersRef.current.get(e.pointerId);
    if (!player) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const isLand = isLandscapeRef.current;
    const relCross = isLand
      ? (e.clientY - rect.top) / rect.height
      : (e.clientX - rect.left) / rect.width;
    const clamped = Math.max(PADDLE_HALF_LEN + 0.02, Math.min(1 - PADDLE_HALF_LEN - 0.02, relCross));

    if (player === 'p1') {
      stateRef.current.p1Cross = clamped;
      stateRef.current.p1HasMoved = true;
    } else {
      stateRef.current.p2Cross = clamped;
      stateRef.current.p2HasMoved = true;
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
  };

  const activeSpeed = SPEED_PRESETS[speedLevel];

  return (
    <div className="flex flex-col h-full w-full px-1.5 sm:px-3 py-1 sm:py-1.5 gap-1 overflow-hidden">
      {/* Compact Single-Line Toolbar: Object Selector + Speed Stepper + Reset */}
      <div className="shrink-0 w-full flex items-center justify-between gap-1 sm:gap-2">
        {/* Object Selector */}
        <div
          className="flex items-center gap-0.5 sm:gap-1 bg-white/90 rounded-2xl p-0.5 sm:p-1 border-2 border-sky-200 shadow-sm shrink-0"
          role="group"
          aria-label="Object selector"
        >
          {PONG_OBJECTS.map((obj) => {
            const active = selectedObject === obj.id;
            return (
              <button
                key={obj.id}
                type="button"
                onClick={() => {
                  playPop(2);
                  setSelectedObject(obj.id);
                }}
                aria-label={tUi(obj.labelKey, lang)}
                title={tUi(obj.labelKey, lang)}
                className={`kid-btn flex items-center justify-center w-7 h-7 sm:w-9 sm:h-9 rounded-xl text-base sm:text-xl cursor-pointer transition-all shrink-0 ${
                  active
                    ? 'bg-sky-500 text-white shadow scale-105'
                    : 'bg-sky-50/80 hover:bg-sky-100'
                }`}
              >
                <span className="leading-none">{obj.emoji}</span>
              </button>
            );
          })}
        </div>

        {/* Speed Stepper & Restart */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div
            className="flex items-center gap-0.5 sm:gap-1 bg-white/90 rounded-2xl p-0.5 sm:p-1 border-2 border-amber-200 shadow-sm shrink-0"
            role="group"
            aria-label={tUi('pongSpeedLabel', lang)}
          >
            <button
              type="button"
              disabled={speedLevel <= 1}
              onClick={() => {
                playPop(1);
                setSpeedLevel((prev) => Math.max(1, prev - 1) as SpeedLevel);
              }}
              aria-label="Slower"
              className="kid-btn flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-950 font-black text-base cursor-pointer shrink-0"
            >
              −
            </button>
            <span
              className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 font-black text-xs sm:text-sm text-amber-950 whitespace-nowrap"
              title={tUi(activeSpeed.labelKey, lang)}
            >
              <span>{activeSpeed.emoji}</span>
              <span>{speedLevel}</span>
            </span>
            <button
              type="button"
              disabled={speedLevel >= 5}
              onClick={() => {
                playPop(3);
                setSpeedLevel((prev) => Math.min(5, prev + 1) as SpeedLevel);
              }}
              aria-label="Faster"
              className="kid-btn flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-950 font-black text-base cursor-pointer shrink-0"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={handleRestartMatch}
            aria-label={tUi('pongResetBtn', lang)}
            title={tUi('pongResetBtn', lang)}
            className="kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-400 hover:bg-emerald-300 border-2 border-emerald-500 text-emerald-950 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.6]" />
          </button>
        </div>
      </div>

      {/* Gentle Rotate Hint in Portrait Mode */}
      {!isLandscape && (
        <div className="shrink-0 flex justify-center">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/95 border border-amber-300 text-amber-900 font-black text-[11px] sm:text-xs px-2.5 py-0.5 shadow-sm">
            📱 {tUi('pongRotateHint', lang)}
          </span>
        </div>
      )}

      {/* Full-Viewport Multi-Touch Playfield */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 w-full relative rounded-2xl sm:rounded-3xl overflow-hidden border-4 border-sky-300 shadow-lg bg-sky-50"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onLostPointerCapture={handlePointerUpOrCancel}
          className="block w-full h-full touch-none select-none"
          style={{ touchAction: 'none' }}
        />
      </div>

      {winner && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi(winner === 'blue' ? 'pongBlueWins' : 'pongPinkWins', lang)}
          subtitle={`${tUi('pongBestRally', lang)}: ${finalBestRally}`}
          onPlayAgain={handleRestartMatch}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
