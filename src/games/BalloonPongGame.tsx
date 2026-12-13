import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, UiTextKey } from '../i18n/translations';
import {
  MascotId,
  ProgressState,
  loadProgress,
  updateProgress,
} from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { FrameMapper } from '../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../components/FullCameraCanvasStage';
import { SeatFitOverlay } from '../components/SeatFitOverlay';
import { playBalloonBoing, playPop, playSuccessChime } from '../audio/sfx';
import { isAudioMuted } from '../audio/audioManager';
import { createHandLandmarker } from '../vision/mediapipeLoader';
import { computeSeatZones, useSeatFit } from '../storage/seatFitStore';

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

// Slowed down 50% compared to standard paddle rally speeds for joyful AR hand hitting
const SPEED_PRESETS: Record<
  SpeedLevel,
  { emoji: string; courtLengthsPerSec: number; labelKey: UiTextKey }
> = {
  1: { emoji: '🐌', courtLengthsPerSec: 0.1, labelKey: 'pongSpeed1' },
  2: { emoji: '🐢', courtLengthsPerSec: 0.15, labelKey: 'pongSpeed2' },
  3: { emoji: '🐥', courtLengthsPerSec: 0.21, labelKey: 'pongSpeed3' },
  4: { emoji: '🐇', courtLengthsPerSec: 0.29, labelKey: 'pongSpeed4' },
  5: { emoji: '🚀', courtLengthsPerSec: 0.39, labelKey: 'pongSpeed5' },
};

const WIN_SCORE = 5;
const HAND_KEY_INDICES = [0, 4, 5, 8, 9, 12, 16, 20];

interface DetectedHand {
  palmX: number;
  palmY: number;
  radius: number;
  points: { x: number; y: number }[];
  side: 'blue' | 'pink';
  updatedAt: number;
}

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

interface HitRing {
  x: number;
  y: number;
  color: string;
  ageMs: number;
  maxAgeMs: number;
}

interface PongRuntimeState {
  longPos: number;
  crossPos: number;
  longDir: 1 | -1;
  angleRad: number;
  p1Score: number;
  p2Score: number;
  rally: number;
  bestRally: number;
  servePause: number;
  hitCooldown: number;
  squash: number;
  spinAngle: number;
  pointBanner: 'blue' | 'pink' | null;
  trail: TrailPoint[];
  particles: BurstParticle[];
  hitRings: HitRing[];
}

function createInitialRuntime(): PongRuntimeState {
  const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  const sign = Math.random() > 0.5 ? 1 : -1;
  return {
    longPos: 0.5,
    crossPos: 0.5,
    longDir: dir,
    angleRad: sign * (0.2 + Math.random() * 0.16),
    p1Score: 0,
    p2Score: 0,
    rally: 0,
    bestRally: 0,
    servePause: 0.65,
    hitCooldown: 0,
    squash: 0,
    spinAngle: 0,
    pointBanner: null,
    trail: [],
    particles: [],
    hitRings: [],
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
    const speed = 75 + Math.random() * 150;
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

  const initialPrefsRef = useRef<ProgressState | null>(null);
  if (!initialPrefsRef.current) {
    initialPrefsRef.current = loadProgress();
  }
  const initialPrefs = initialPrefsRef.current;

  const [selectedObject, setSelectedObject] = useState<PongObjectId>(initialPrefs.pongObject);
  const [speedLevel, setSpeedLevel] = useState<SpeedLevel>(initialPrefs.pongSpeedLevel);
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= window.innerHeight : true,
  );
  const [handsVisible, setHandsVisible] = useState(false);
  const [sideSeen, setSideSeen] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [modelRetryKey, setModelRetryKey] = useState(0);
  const [winner, setWinner] = useState<'blue' | 'pink' | null>(null);
  const [finalBestRally, setFinalBestRally] = useState(0);
  const [autoBounce, setAutoBounce] = useState<boolean>(initialPrefs.pongAutoBounce);
  const { seatFit, setSeatFit, applyPreset, resetSeatFit, isCustom } = useSeatFit();
  const [seatFitOpen, setSeatFitOpen] = useState(false);

  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const detectedHandsRef = useRef<DetectedHand[]>([]);
  const handsVisibleRef = useRef(false);
  const sideSeenRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const stageSizeRef = useRef<{ width: number; height: number }>({ width: 640, height: 360 });
  const isLandscapeRef = useRef<boolean>(isLandscape);
  const selectedObjectRef = useRef<PongObjectId>(selectedObject);
  const speedLevelRef = useRef<SpeedLevel>(speedLevel);
  const autoBounceRef = useRef(autoBounce);
  const seatFitRef = useRef(seatFit);
  const winnerRef = useRef<'blue' | 'pink' | null>(null);
  const langRef = useRef(lang);
  const stateRef = useRef<PongRuntimeState>(createInitialRuntime());

  useEffect(() => {
    selectedObjectRef.current = selectedObject;
  }, [selectedObject]);

  useEffect(() => {
    speedLevelRef.current = speedLevel;
  }, [speedLevel]);

  useEffect(() => {
    autoBounceRef.current = autoBounce;
  }, [autoBounce]);

  useEffect(() => {
    seatFitRef.current = seatFit;
  }, [seatFit]);

  useEffect(() => {
    winnerRef.current = winner;
  }, [winner]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    speak('balloonpong_intro', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load MediaPipe 4-hand detector (2 hands per player, 100% on-device)
  useEffect(() => {
    let cancelled = false;
    setModelStatus('loading');

    createHandLandmarker(4)
      .then((lm) => {
        if (cancelled) {
          lm.close();
          return;
        }
        handLandmarkerRef.current = lm;
        setModelStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setModelStatus('error');
      });

    return () => {
      cancelled = true;
      if (handLandmarkerRef.current) {
        handLandmarkerRef.current.close();
        handLandmarkerRef.current = null;
      }
    };
  }, [modelRetryKey]);

  const handleRestartMatch = useCallback(() => {
    playPop(2);
    stateRef.current = createInitialRuntime();
    winnerRef.current = null;
    setWinner(null);
    setFinalBestRally(0);
  }, []);

  const triggerBounceHit = useCallback(
    (
      st: PongRuntimeState,
      ballX: number,
      ballY: number,
      ballCrossPx: number,
      targetCrossPx: number,
      ballRadiusPx: number,
      hitSide: 'blue' | 'pink',
    ) => {
      st.longDir = hitSide === 'blue' ? 1 : -1;
      const hitOffset = Math.max(
        -1,
        Math.min(1, (ballCrossPx - targetCrossPx) / (ballRadiusPx * 2.2)),
      );
      let nextAngle = Math.max(
        -0.62,
        Math.min(0.62, hitOffset * 0.58 + (Math.random() - 0.5) * 0.1),
      );
      if (Math.abs(nextAngle) < 0.08) {
        nextAngle = nextAngle >= 0 ? 0.1 : -0.1;
      }
      st.angleRad = nextAngle;
      st.hitCooldown = 0.42;
      st.rally += 1;
      st.bestRally = Math.max(st.bestRally, st.rally);
      st.squash = 0.34;
      st.hitRings.push({
        x: ballX,
        y: ballY,
        color: hitSide === 'blue' ? '#38bdf8' : '#f472b6',
        ageMs: 0,
        maxAgeMs: 420,
      });
      spawnParticles(
        st.particles,
        ballX,
        ballY,
        14,
        hitSide === 'blue'
          ? ['#38bdf8', '#fde047', '#ffffff', '#60a5fa']
          : ['#f472b6', '#fde047', '#ffffff', '#fb7185'],
      );
      if (!isAudioMuted()) {
        playBalloonBoing(st.rally);
      }
    },
    [],
  );

  // ~10 FPS MediaPipe multi-hand landmark detection
  const handleDetectFrame = useCallback(
    (video: HTMLVideoElement, timestampMs: number, mapper: FrameMapper) => {
      const lm = handLandmarkerRef.current;
      if (!lm || winnerRef.current) return;

      try {
        const res = lm.detectForVideo(video, timestampMs);
        const now = performance.now();
        const isLand = mapper.width >= mapper.height;
        const splitNorm = (seatFitRef.current.leftX + seatFitRef.current.rightX) / 2;
        const mappedHands: DetectedHand[] = [];

        if (res.landmarks && res.landmarks.length > 0) {
          for (const hand of res.landmarks) {
            const wrist = mapper.toCanvas(hand[0]);
            const palm = mapper.toCanvas(hand[9]);
            const middleTip = mapper.toCanvas(hand[12]);
            const span = Math.hypot(middleTip.x - wrist.x, middleTip.y - wrist.y);
            const radius = Math.max(46, Math.min(92, span * 0.9));
            const points = HAND_KEY_INDICES.map((idx) => mapper.toCanvas(hand[idx]));
            const side: 'blue' | 'pink' = (
              isLand ? palm.x < mapper.width * splitNorm : palm.y < mapper.height * 0.5
            )
              ? 'blue'
              : 'pink';

            mappedHands.push({
              palmX: palm.x,
              palmY: palm.y,
              radius,
              points,
              side,
              updatedAt: now,
            });
          }
        }

        detectedHandsRef.current = mappedHands;
        const nextVisible = mappedHands.length > 0;
        if (nextVisible !== handsVisibleRef.current) {
          handsVisibleRef.current = nextVisible;
          setHandsVisible(nextVisible);
        }
        const nextLeft = mappedHands.some((h) => h.side === 'blue');
        const nextRight = mappedHands.some((h) => h.side === 'pink');
        if (sideSeenRef.current.left !== nextLeft || sideSeenRef.current.right !== nextRight) {
          sideSeenRef.current = { left: nextLeft, right: nextRight };
          setSideSeen({ left: nextLeft, right: nextRight });
        }
      } catch {
        // Ignore single transient video frame hiccup
      }
    },
    [],
  );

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

    ctx.shadowColor = 'rgba(255, 255, 255, 0.78)';
    ctx.shadowBlur = 11;

    if (obj === 'balloon') {
      // Wavy curly ribbon string trailing opposite velocity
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

      ctx.beginPath();
      ctx.moveTo(r * 0.84, -4.5);
      ctx.lineTo(r * 1.04, 0);
      ctx.lineTo(r * 0.84, 4.5);
      ctx.closePath();
      ctx.fillStyle = '#e11d48';
      ctx.fill();
      ctx.restore();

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

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.2, r * 0.34, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fill();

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
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
      grad.addColorStop(0.65, 'rgba(125, 211, 252, 0.42)');
      grad.addColorStop(0.88, 'rgba(244, 114, 182, 0.55)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.92)');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, -2.55, -1.55);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(r * 0.36, r * 0.36, r * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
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

      ctx.shadowBlur = 0;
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

      ctx.shadowBlur = 0;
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

      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.scale(side * wingFlap, 1);
        ctx.beginPath();
        ctx.ellipse(r * 0.55, -r * 0.26, r * 0.62, r * 0.46, -0.35, 0, Math.PI * 2);
        ctx.fillStyle = '#c084fc';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#7e22ce';
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(r * 0.44, r * 0.34, r * 0.46, r * 0.36, 0.35, 0, Math.PI * 2);
        ctx.fillStyle = '#f472b6';
        ctx.fill();
        ctx.strokeStyle = '#be185d';
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(r * 0.58, -r * 0.26, r * 0.17, 0, Math.PI * 2);
        ctx.fillStyle = '#fde047';
        ctx.fill();
        ctx.restore();
      });

      ctx.shadowBlur = 0;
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
      ctx.rotate(spinAngle);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#b45309';
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.fillStyle = '#f472b6';
      ctx.fill();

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

  // 60 FPS AR overlay render & physics update inside FullCameraCanvasStage
  const handleRenderFrame = useCallback(
    (deltaMs: number, ctx: CanvasRenderingContext2D, w: number, h: number) => {
      if (w < 20 || h < 20) return;

      stageSizeRef.current = { width: w, height: h };
      const isLand = w >= h;
      if (isLand !== isLandscapeRef.current) {
        isLandscapeRef.current = isLand;
        setIsLandscape(isLand);
      }

      const zones = computeSeatZones(seatFitRef.current, w, h);
      const courtStart = isLand ? zones.courtLeft : 0;
      const courtEnd = isLand ? zones.courtRight : h;
      const courtSpan = Math.max(120, courtEnd - courtStart);
      const mapX = (lp: number, cp: number) => (isLand ? courtStart + lp * courtSpan : cp * w);
      const mapY = (lp: number, cp: number) => (isLand ? cp * h : lp * h);

      const dt = Math.min(deltaMs / 1000, 0.05);
      const now = performance.now();
      const longPx = courtSpan;
      const crossPx = isLand ? h : w;
      const ballRadiusPx = Math.max(36, Math.min(64, Math.min(w, h) * 0.145));
      const rLong = ballRadiusPx / longPx;
      const rCross = ballRadiusPx / crossPx;

      const st = stateRef.current;

      st.squash = Math.max(0, st.squash - dt * 2.6);
      st.hitCooldown = Math.max(0, st.hitCooldown - dt);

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
        st.trail[i].life -= dt * 3.0;
        if (st.trail[i].life <= 0) st.trail.splice(i, 1);
      }

      for (let i = st.hitRings.length - 1; i >= 0; i--) {
        st.hitRings[i].ageMs += deltaMs;
        if (st.hitRings[i].ageMs >= st.hitRings[i].maxAgeMs) {
          st.hitRings.splice(i, 1);
        }
      }

      // Fresh hands (< 260ms)
      const freshHands = detectedHandsRef.current.filter((hand) => now - hand.updatedAt < 260);
      if (freshHands.length === 0 && handsVisibleRef.current) {
        handsVisibleRef.current = false;
        setHandsVisible(false);
        if (sideSeenRef.current.left || sideSeenRef.current.right) {
          sideSeenRef.current = { left: false, right: false };
          setSideSeen({ left: false, right: false });
        }
      }

      let vLongPx = 0;
      let vCrossPx = 0;

      if (!paused && !winnerRef.current) {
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
          st.longPos += (vLongPx * dt) / longPx;
          st.crossPos += (vCrossPx * dt) / crossPx;
          st.spinAngle = (st.spinAngle + dt * (1.4 + speedLevelRef.current * 0.45)) % (Math.PI * 2);

          if (
            st.trail.length === 0 ||
            Math.hypot(
              st.longPos - st.trail[st.trail.length - 1].longPos,
              st.crossPos - st.trail[st.trail.length - 1].crossPos,
            ) > 0.018
          ) {
            st.trail.push({ longPos: st.longPos, crossPos: st.crossPos, life: 1 });
            if (st.trail.length > 10) st.trail.shift();
          }

          // Cross-axis side wall bounce
          if (st.crossPos - rCross < 0) {
            st.crossPos = rCross;
            st.angleRad = Math.abs(st.angleRad);
            st.squash = Math.max(st.squash, 0.16);
            const wx = isLand ? mapX(st.longPos, st.crossPos) : ballRadiusPx;
            const wy = isLand ? ballRadiusPx : mapY(st.longPos, st.crossPos);
            spawnParticles(st.particles, wx, wy, 5, ['#38bdf8', '#fde047', '#ffffff']);
            if (!isAudioMuted()) playPop(0);
          } else if (st.crossPos + rCross > 1) {
            st.crossPos = 1 - rCross;
            st.angleRad = -Math.abs(st.angleRad);
            st.squash = Math.max(st.squash, 0.16);
            const wx = isLand ? mapX(st.longPos, st.crossPos) : w - ballRadiusPx;
            const wy = isLand ? h - ballRadiusPx : mapY(st.longPos, st.crossPos);
            spawnParticles(st.particles, wx, wy, 5, ['#38bdf8', '#fde047', '#ffffff']);
            if (!isAudioMuted()) playPop(0);
          }

          // On-camera hand hit detection (Blue hits incoming left/top, Pink hits incoming right/bottom)
          if (st.hitCooldown <= 0) {
            const ballX = mapX(st.longPos, st.crossPos);
            const ballY = mapY(st.longPos, st.crossPos);
            const ballCrossPx = isLand ? ballY : ballX;

            for (const hand of freshHands) {
              const blueCanHit = hand.side === 'blue' && st.longDir === -1 && st.longPos < 0.58;
              const pinkCanHit = hand.side === 'pink' && st.longDir === 1 && st.longPos > 0.42;
              if (!blueCanHit && !pinkCanHit) continue;

              const palmDist = Math.hypot(hand.palmX - ballX, hand.palmY - ballY);
              let hit = palmDist <= ballRadiusPx + hand.radius * 0.85;
              if (!hit) {
                for (const pt of hand.points) {
                  if (Math.hypot(pt.x - ballX, pt.y - ballY) <= ballRadiusPx + 30) {
                    hit = true;
                    break;
                  }
                }
              }

              if (hit) {
                const handPalmCrossPx = isLand ? hand.palmY : hand.palmX;
                triggerBounceHit(
                  st,
                  ballX,
                  ballY,
                  ballCrossPx,
                  handPalmCrossPx,
                  ballRadiusPx,
                  hand.side,
                );
                break;
              }
            }
          }

          // Optional Auto-Bounce assist: when enabled, a soft bumper bounces the object back
          // before it exits. When disabled, players must lift hands or the opponent scores!
          if (autoBounceRef.current && st.hitCooldown <= 0) {
            const defender: 'blue' | 'pink' | null =
              st.longDir === -1 && st.longPos < 0.06
                ? 'blue'
                : st.longDir === 1 && st.longPos > 0.94
                  ? 'pink'
                  : null;
            if (defender) {
              const bx = mapX(st.longPos, st.crossPos);
              const by = mapY(st.longPos, st.crossPos);
              triggerBounceHit(st, bx, by, isLand ? by : bx, isLand ? by : bx, ballRadiusPx, defender);
            }
          }

          // Check scoring
          if (st.longPos + rLong < 0 || st.longPos - rLong > 1) {
            const scorer: 'blue' | 'pink' = st.longPos + rLong < 0 ? 'pink' : 'blue';
            if (scorer === 'blue') {
              st.p1Score += 1;
            } else {
              st.p2Score += 1;
            }

            const sx = isLand ? courtStart + courtSpan * (scorer === 'blue' ? 0.85 : 0.15) : w * 0.5;
            const sy = isLand ? h * 0.5 : scorer === 'blue' ? h * 0.85 : h * 0.15;
            spawnParticles(
              st.particles,
              sx,
              sy,
              22,
              scorer === 'blue'
                ? ['#38bdf8', '#fde047', '#4ade80', '#ffffff']
                : ['#f472b6', '#fde047', '#fb7185', '#ffffff'],
            );
            if (!isAudioMuted()) playSuccessChime();

            if (st.p1Score >= WIN_SCORE || st.p2Score >= WIN_SCORE) {
              winnerRef.current = scorer;
              setFinalBestRally(st.bestRally);
              onEarnStar();
              setWinner(scorer);
            } else {
              st.pointBanner = scorer;
              st.servePause = 1.0;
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

      // --- Render Translucent AR Overlays over Live Camera Feed ---
      // 1. Subtle side edge vignettes (keep camera center crystal clear)
      if (isLand) {
        const leftEnd = Math.min(zones.splitX, courtStart + courtSpan * 0.35);
        const g1 = ctx.createLinearGradient(courtStart, 0, leftEnd, 0);
        g1.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        g1.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, zones.splitX, h);

        const rightStart = Math.max(zones.splitX, courtEnd - courtSpan * 0.35);
        const g2 = ctx.createLinearGradient(rightStart, 0, courtEnd, 0);
        g2.addColorStop(0, 'rgba(244, 114, 182, 0)');
        g2.addColorStop(1, 'rgba(244, 114, 182, 0.16)');
        ctx.fillStyle = g2;
        ctx.fillRect(zones.splitX, 0, w - zones.splitX, h);

        if (zones.courtLeftNorm > 0.07 || zones.courtRightNorm < 0.93) {
          ctx.save();
          ctx.setLineDash([6, 8]);
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
          ctx.beginPath();
          ctx.moveTo(courtStart, 12);
          ctx.lineTo(courtStart, h - 12);
          ctx.moveTo(courtEnd, 12);
          ctx.lineTo(courtEnd, h - 12);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        const g1 = ctx.createLinearGradient(0, 0, 0, h * 0.35);
        g1.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
        g1.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h * 0.35);

        const g2 = ctx.createLinearGradient(0, h * 0.65, 0, h);
        g2.addColorStop(0, 'rgba(244, 114, 182, 0)');
        g2.addColorStop(1, 'rgba(244, 114, 182, 0.16)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, h * 0.65, w, h * 0.35);
      }

      if (autoBounceRef.current) {
        ctx.save();
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 8]);
        if (isLand) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.beginPath();
          ctx.moveTo(courtStart + 6, 10);
          ctx.lineTo(courtStart + 6, h - 10);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
          ctx.beginPath();
          ctx.moveTo(courtEnd - 6, 10);
          ctx.lineTo(courtEnd - 6, h - 10);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.beginPath();
          ctx.moveTo(10, 6);
          ctx.lineTo(w - 10, 6);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
          ctx.beginPath();
          ctx.moveTo(10, h - 6);
          ctx.lineTo(w - 10, h - 6);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Crisp center net line + center circle with soft dark shadow
      const netX = isLand ? zones.splitX : w / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
      ctx.shadowBlur = 4;
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (isLand) {
        ctx.moveTo(netX, 12);
        ctx.lineTo(netX, h - 12);
      } else {
        ctx.moveTo(12, h / 2);
        ctx.lineTo(w - 12, h / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(netX, h / 2, Math.min(w, h) * 0.13, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.stroke();
      ctx.restore();

      // 3. High-contrast frosted scoreboard badges
      const activeLang = langRef.current;
      const blueLabel = tUi('pongBluePlayer', activeLang);
      const pinkLabel = tUi('pongPinkPlayer', activeLang);
      const rallyLabel = tUi('pongRallyLabel', activeLang);

      const drawScoreBadge = (bx: number, by: number, text: string, bg: string, fg: string) => {
        ctx.save();
        ctx.font = '900 14px Nunito, "PingFang HK", sans-serif';
        const metrics = ctx.measureText(text);
        const bw = Math.max(66, metrics.width + 18);
        const bh = 26;
        ctx.fillStyle = bg;
        drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 13);
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, bx, by + 0.5);
        ctx.restore();
      };

      if (isLand) {
        // Clear top-left/top-right floating controls on compact phone landscape screens
        const scoreY = h <= 500 ? 58 : 22;
        const scoreCenter = Math.max(145, Math.min(w - 145, zones.splitX));
        drawScoreBadge(scoreCenter - 92, scoreY, `${blueLabel} ${st.p1Score}`, 'rgba(15, 23, 42, 0.65)', '#7dd3fc');
        drawScoreBadge(scoreCenter, scoreY, `${rallyLabel} ${st.rally}`, 'rgba(15, 23, 42, 0.65)', '#fef08a');
        drawScoreBadge(scoreCenter + 92, scoreY, `${pinkLabel} ${st.p2Score}`, 'rgba(15, 23, 42, 0.65)', '#f9a8d4');
      } else {
        // Centered along the net line in portrait so top banner stays unobstructed
        drawScoreBadge(w * 0.2, h * 0.5 - 20, `${blueLabel} ${st.p1Score}`, 'rgba(15, 23, 42, 0.65)', '#7dd3fc');
        drawScoreBadge(w * 0.5, h * 0.5 - 20, `${rallyLabel} ${st.rally}`, 'rgba(15, 23, 42, 0.65)', '#fef08a');
        drawScoreBadge(w * 0.8, h * 0.5 + 20, `${pinkLabel} ${st.p2Score}`, 'rgba(15, 23, 42, 0.65)', '#f9a8d4');
      }

      // 4. AR Magic Hand Auras on camera
      freshHands.forEach((hand) => {
        const isBlue = hand.side === 'blue';
        const grad = ctx.createRadialGradient(
          hand.palmX,
          hand.palmY,
          4,
          hand.palmX,
          hand.palmY,
          hand.radius * 1.1,
        );
        grad.addColorStop(0, isBlue ? 'rgba(56, 189, 248, 0.5)' : 'rgba(244, 114, 182, 0.5)');
        grad.addColorStop(1, isBlue ? 'rgba(56, 189, 248, 0)' : 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(hand.palmX, hand.palmY, hand.radius * 1.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(hand.palmX, hand.palmY, hand.radius * 0.85, 0, Math.PI * 2);
        ctx.strokeStyle = isBlue ? 'rgba(125, 211, 252, 0.82)' : 'rgba(249, 168, 212, 0.82)';
        ctx.lineWidth = 3;
        ctx.stroke();

        hand.points.forEach((pt) => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047';
          ctx.fill();
        });
      });

      // 5. Impact shockwave rings
      st.hitRings.forEach((ring) => {
        const t = ring.ageMs / ring.maxAgeMs;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ballRadiusPx + t * 52, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      });

      // 6. Trail & particles
      const activeObj = selectedObjectRef.current;
      st.trail.forEach((tp) => {
        const tx = mapX(tp.longPos, tp.crossPos);
        const ty = mapY(tp.longPos, tp.crossPos);
        ctx.beginPath();
        ctx.arc(tx, ty, ballRadiusPx * 0.42 * tp.life, 0, Math.PI * 2);
        ctx.fillStyle =
          activeObj === 'star'
            ? `rgba(250, 204, 21, ${0.42 * tp.life})`
            : activeObj === 'bubble'
              ? `rgba(125, 211, 252, ${0.38 * tp.life})`
              : `rgba(244, 114, 182, ${0.32 * tp.life})`;
        ctx.fill();
      });

      st.particles.forEach((pt) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // 7. Visual Object
      const ballX = mapX(st.longPos, st.crossPos);
      const ballY = mapY(st.longPos, st.crossPos);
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

      // 8. Positive point toast banner
      if (st.pointBanner && !winnerRef.current) {
        const bannerText = tUi(
          st.pointBanner === 'blue' ? 'pongBluePoint' : 'pongPinkPoint',
          activeLang,
        );
        ctx.save();
        ctx.font = '900 22px Nunito, "PingFang HK", sans-serif';
        const metrics = ctx.measureText(bannerText);
        const bw = Math.min(w - 24, metrics.width + 44);
        const bh = 46;
        ctx.fillStyle =
          st.pointBanner === 'blue' ? 'rgba(219, 234, 254, 0.96)' : 'rgba(252, 231, 243, 0.96)';
        ctx.strokeStyle = st.pointBanner === 'blue' ? '#3b82f6' : '#ec4899';
        ctx.lineWidth = 3.5;
        drawRoundedRect(ctx, netX - bw / 2, h / 2 - bh / 2, bw, bh, 23);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = st.pointBanner === 'blue' ? '#1d4ed8' : '#be185d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bannerText, netX, h / 2 + 1);
        ctx.restore();
      }
    },
    [onEarnStar, paused, triggerBounceHit],
  );

  // Tactile tap fallback: tap near the floating object or on the receiving half to bounce it back
  const handleCanvasPointerDown = useCallback(
    (x: number, y: number, width: number, height: number) => {
      if (paused || winnerRef.current || width < 20 || height < 20) return;
      const st = stateRef.current;
      if (st.servePause > 0 || st.hitCooldown > 0) return;

      const isLand = width >= height;
      const zones = computeSeatZones(seatFitRef.current, width, height);
      const courtStart = isLand ? zones.courtLeft : 0;
      const courtSpan = isLand ? Math.max(120, zones.courtRight - zones.courtLeft) : width;
      const ballRadiusPx = Math.max(36, Math.min(64, Math.min(width, height) * 0.145));
      const ballX = isLand ? courtStart + st.longPos * courtSpan : st.crossPos * width;
      const ballY = isLand ? st.crossPos * height : st.longPos * height;
      const dist = Math.hypot(x - ballX, y - ballY);
      const tapSide: 'blue' | 'pink' = (isLand ? x < zones.splitX : y < height * 0.5) ? 'blue' : 'pink';

      const nearObject = dist <= ballRadiusPx * 2.5;
      const headingTowardTapSide =
        (tapSide === 'blue' && st.longDir === -1 && st.longPos < 0.65) ||
        (tapSide === 'pink' && st.longDir === 1 && st.longPos > 0.35);

      if (nearObject || headingTowardTapSide) {
        const hitSide: 'blue' | 'pink' = nearObject
          ? st.longDir === -1
            ? 'blue'
            : 'pink'
          : tapSide;
        const ballCrossPx = isLand ? ballY : ballX;
        const tapCrossPx = isLand ? y : x;
        triggerBounceHit(st, ballX, ballY, ballCrossPx, tapCrossPx, ballRadiusPx, hitSide);
      }
    },
    [paused, triggerBounceHit],
  );

  const activeSpeed = SPEED_PRESETS[speedLevel];

  const objectSelector = (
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
              updateProgress({ pongObject: obj.id });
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
  );

  const speedAndRestartControls = (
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
            const next = Math.max(1, speedLevel - 1) as SpeedLevel;
            setSpeedLevel(next);
            updateProgress({ pongSpeedLevel: next });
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
            const next = Math.min(5, speedLevel + 1) as SpeedLevel;
            setSpeedLevel(next);
            updateProgress({ pongSpeedLevel: next });
          }}
          aria-label="Faster"
          className="kid-btn flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-950 font-black text-base cursor-pointer shrink-0"
        >
          +
        </button>
      </div>

      <button
        type="button"
        aria-pressed={autoBounce}
        aria-label={tUi('pongAutoBounceTitle', lang)}
        title={tUi('pongAutoBounceTitle', lang)}
        onClick={() => {
          const next = !autoBounce;
          playPop(autoBounce ? 1 : 3);
          setAutoBounce(next);
          updateProgress({ pongAutoBounce: next });
        }}
        className={`kid-btn flex items-center justify-center gap-1 h-8 sm:h-9 px-2 sm:px-2.5 rounded-2xl border-2 font-black text-xs cursor-pointer shrink-0 transition-all ${
          autoBounce
            ? 'bg-sky-500 text-white border-sky-600 shadow'
            : 'bg-white/90 hover:bg-sky-50 text-slate-600 border-slate-300'
        }`}
      >
        <span>🛡️</span>
        <span className="hidden sm:inline">{tUi('pongAutoBounce', lang)}</span>
      </button>

      <button
        type="button"
        data-testid="seat-fit-btn"
        aria-pressed={seatFitOpen}
        aria-label={tUi('seatFitTitle', lang)}
        title={tUi('seatFitTitle', lang)}
        onClick={() => {
          playPop(2);
          setSeatFitOpen((v) => !v);
        }}
        className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-2xl border-2 cursor-pointer shrink-0 transition-all ${
          seatFitOpen
            ? 'bg-sky-500 text-white border-sky-600 shadow'
            : isCustom
              ? 'bg-sky-100 hover:bg-sky-200 border-sky-400 text-sky-900'
              : 'bg-white/90 hover:bg-sky-50 border-sky-200 text-slate-700'
        }`}
      >
        <span className="text-sm sm:text-base leading-none">🪑</span>
      </button>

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
  );

  const statusBanner = !isLandscape ? (
    <div className="inline-flex items-center gap-1 rounded-full bg-amber-100/95 border border-amber-300 text-amber-900 font-black text-[11px] sm:text-xs px-2.5 py-0.5 shadow">
      <span>📱 {tUi('pongRotateHint', lang)}</span>
    </div>
  ) : !handsVisible ? (
    <div className="inline-flex items-center gap-1 rounded-full bg-slate-900/75 backdrop-blur-sm border border-sky-300/60 text-white font-black text-xs sm:text-sm px-3 py-1 shadow">
      <span>👋 {tUi('pongWaveHandsHint', lang)}</span>
    </div>
  ) : undefined;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <FullCameraCanvasStage
        headerLeft={objectSelector}
        headerRight={speedAndRestartControls}
        accentBorderClass="border-sky-300"
        statusBanner={statusBanner}
        edgeGlow={sideSeen}
        stageOverlay={
          seatFitOpen ? (
            <SeatFitOverlay
              seatFit={seatFit}
              onChange={setSeatFit}
              onApplyPreset={applyPreset}
              onReset={resetSeatFit}
              onClose={() => setSeatFitOpen(false)}
            />
          ) : undefined
        }
        modelStatus={modelStatus}
        onRetryModel={() => setModelRetryKey((k) => k + 1)}
        paused={paused || Boolean(winner)}
        initialFacingMode="user"
        highRes
        onDetectFrame={handleDetectFrame}
        onRenderFrame={handleRenderFrame}
        onCanvasPointerDown={handleCanvasPointerDown}
      />

      {winner && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi(winner === 'blue' ? 'pongBlueWins' : 'pongPinkWins', lang)}
          subtitle={`${tUi('pongBestRally', lang)}: ${finalBestRally}`}
          autoReplaySeconds={7}
          onPlayAgain={handleRestartMatch}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
