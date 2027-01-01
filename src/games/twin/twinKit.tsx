import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker, HandLandmarker } from '@mediapipe/tasks-vision';
import { RotateCcw } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Language, VoiceClipId, tUi } from '../../i18n/translations';
import { MascotId } from '../../storage/progressStore';
import { RoundCompleteOverlay } from '../../components/RoundCompleteOverlay';
import { FrameMapper } from '../../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../../components/FullCameraCanvasStage';
import { playPop } from '../../audio/sfx';
import { isAudioMuted, isVoiceAudioPlaying, playVoice } from '../../audio/audioManager';
import { createFaceLandmarker, createHandLandmarker } from '../../vision/mediapipeLoader';
import { SeatZones, computeSeatZones, useSeatFit } from '../../storage/seatFitStore';
import { SeatFitOverlay } from '../../components/SeatFitOverlay';

export type { SeatZones };

export function playSfx(fn: () => void) {
  if (!isAudioMuted()) fn();
}

export function playCue(clipId: VoiceClipId, lang: Language) {
  if (!isAudioMuted() && !isVoiceAudioPlaying()) {
    playVoice(clipId, lang);
  }
}

export type Side = 'L' | 'R';
export const SIDE_COLOR: Record<Side, string> = { L: '#38bdf8', R: '#f472b6' };

export function isHandPinching(pinchDist: number, handSpan: number): boolean {
  return handSpan > 10 && pinchDist < Math.max(46, handSpan * 0.55);
}

export interface TwinHand {
  x: number;
  y: number;
  r: number;
  side: Side;
  vx: number;
  vy: number;
  speed: number;
  pinching?: boolean;
  pinchX?: number;
  pinchY?: number;
}

export interface TwinPointer {
  id: number;
  x: number;
  y: number;
}

export interface TwinFace {
  side: Side;
  x: number;
  y: number;
  size: number;
  foreheadX: number;
  foreheadY: number;
  mouthX: number;
  mouthY: number;
  leftEyeX: number;
  leftEyeY: number;
  rightEyeX: number;
  rightEyeY: number;
  mouthOpen: number;
  smile: number;
  blink: number;
  pucker: number;
  browsUp: number;
  tilt: number;
}

export interface TwinCtx {
  hands: TwinHand[];
  faces: TwinFace[];
  pointers: TwinPointer[];
  seen: { L: boolean; R: boolean };
  motion: { L: number; R: number };
  lang: Language;
  /** Speed multiplier (0.6 gentle / 1 normal / 1.5 lively) */
  speed: number;
  zones: SeatZones;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

const EMOJI_FONT = '"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif';
const SPEED_MULT = [0.6, 1, 1.5];
const SPEED_EMOJI = ['🐌', '🐢', '🐥'];

export function burst(list: Particle[], x: number, y: number, n: number, colors: string[], speed = 170) {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
    const s = speed * (0.45 + Math.random() * 0.8);
    list.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 40,
      r: 4 + Math.random() * 5,
      color: colors[i % colors.length],
      life: 1,
    });
  }
  if (list.length > 160) list.splice(0, list.length - 160);
}

export function stepParticles(
  ctx: CanvasRenderingContext2D,
  list: Particle[],
  dt: number,
  maxAlpha = 0.85,
) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 230 * dt;
    p.life -= dt * 0.95;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * maxAlpha));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export const CONFETTI_COLORS = ['#fde047', '#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#ffffff'];

export function drawEmoji(
  ctx: CanvasRenderingContext2D,
  emoji: string,
  x: number,
  y: number,
  size: number,
  rot = 0,
  alpha = 1,
  halo = true,
) {
  const a = Math.max(0.05, Math.min(1, alpha));
  ctx.save();
  ctx.translate(x, y);
  // Subtle radial halo instead of ctx.shadowBlur; overall AR opacity is applied at the stage buffer blit.
  if (halo) {
    const haloR = size * 0.46;
    const glow = ctx.createRadialGradient(0, 0, size * 0.06, 0, 0, haloR);
    glow.addColorStop(0, `rgba(255, 255, 255, ${(0.14 * a).toFixed(3)})`);
    glow.addColorStop(0.65, `rgba(255, 255, 255, ${(0.05 * a).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (rot) ctx.rotate(rot);
  ctx.globalAlpha = a;
  ctx.font = `${Math.round(size)}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 0, 0);
  ctx.restore();
}

export function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#ffffff',
  alpha = 0.95,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${Math.round(size)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = 'rgba(15,23,42,0.72)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(h, w * Math.min(1, Math.max(0, frac))), h, h / 2);
  ctx.fill();
  ctx.restore();
}

export function handHit(hands: TwinHand[], x: number, y: number, r: number, side?: Side): TwinHand | null {
  let best: TwinHand | null = null;
  let bestD = Infinity;
  for (const h of hands) {
    if (side && h.side !== side) continue;
    const d = Math.hypot(h.x - x, h.y - y);
    if (d < h.r + r && d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

function drawZones(ctx: CanvasRenderingContext2D, w: number, h: number, zones: SeatZones) {
  ctx.fillStyle = 'rgba(56,189,248,0.06)';
  ctx.fillRect(0, 0, zones.splitX, h);
  ctx.fillStyle = 'rgba(244,114,182,0.06)';
  ctx.fillRect(zones.splitX, 0, w - zones.splitX, h);
  ctx.save();
  ctx.setLineDash([10, 12]);
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(zones.splitX, 0);
  ctx.lineTo(zones.splitX, h);
  ctx.stroke();
  ctx.restore();
}

function drawHandCursors(ctx: CanvasRenderingContext2D, hands: TwinHand[]) {
  for (const hd of hands) {
    const c = SIDE_COLOR[hd.side];
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(hd.x, hd.y, hd.r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    if (hd.pinching && hd.pinchX !== undefined && hd.pinchY !== undefined) {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(hd.pinchX, hd.pinchY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
    ctx.restore();
  }
}

export const EmojiPicker: React.FC<{
  items: { id: string; emoji: string }[];
  value: string;
  onChange: (id: string) => void;
}> = ({ items, value, onChange }) => (
  <div className="flex items-center gap-0.5 sm:gap-1 bg-white/90 rounded-2xl p-0.5 sm:p-1 border-2 border-sky-200 shadow-sm overflow-x-auto max-w-[44vw]">
    {items.map((it) => (
      <button
        key={it.id}
        type="button"
        aria-pressed={value === it.id}
        data-testid={`emoji-pick-${it.id}`}
        onClick={() => {
          playSfx(() => playPop(2));
          onChange(it.id);
        }}
        className={`kid-btn flex items-center justify-center w-7 h-7 sm:w-9 sm:h-9 rounded-xl text-base sm:text-xl cursor-pointer shrink-0 ${
          value === it.id ? 'bg-sky-500 text-white shadow scale-105' : 'bg-sky-50/80 hover:bg-sky-100'
        }`}
      >
        {it.emoji}
      </button>
    ))}
  </div>
);

interface TwinShellProps {
  mode: 'hands' | 'faces' | 'motion';
  mascot: MascotId;
  paused: boolean;
  introClip: VoiceClipId;
  options?: React.ReactNode;
  speedLevel: 1 | 2 | 3;
  onSpeedChange: (n: 1 | 2 | 3) => void;
  onRestart: () => void;
  done: { title: string; subtitle?: string } | null;
  hideCheck?: boolean;
  hideCursors?: boolean;
  singlePlayer?: boolean;
  maxFaces?: number;
  stageOverlay?: React.ReactNode;
  endlessMode?: boolean;
  onEndlessToggle?: (endless: boolean) => void;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
  onRender: (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => void;
}

export function speedMultiplier(level: 1 | 2 | 3) {
  return SPEED_MULT[level - 1];
}

export const TwinShell: React.FC<TwinShellProps> = ({
  mode,
  mascot,
  paused,
  introClip,
  options,
  speedLevel,
  onSpeedChange,
  onRestart,
  done,
  hideCheck,
  hideCursors,
  singlePlayer = false,
  maxFaces = 2,
  stageOverlay,
  endlessMode,
  onEndlessToggle,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
  onRender,
}) => {
  const { lang, speak } = useLanguage();
  const faceCount = Math.max(1, Math.min(4, maxFaces));
  const { seatFit, setSeatFit, applyPreset, resetSeatFit, isCustom } = useSeatFit();
  const [seatFitOpen, setSeatFitOpen] = useState(false);
  const [modelStatus, setModelStatus] = useState<'loading' | 'ready' | 'error'>(
    mode === 'motion' ? 'ready' : 'loading',
  );
  const [retryKey, setRetryKey] = useState(0);
  const [seen, setSeen] = useState({ L: mode === 'motion', R: mode === 'motion' });
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= window.innerHeight : true,
  );

  const handLmRef = useRef<HandLandmarker | null>(null);
  const faceLmRef = useRef<FaceLandmarker | null>(null);
  const handsRef = useRef<TwinHand[]>([]);
  const facesRef = useRef<TwinFace[]>([]);
  const pointersRef = useRef<TwinPointer[]>([]);
  const motionRef = useRef<{ L: number; R: number }>({ L: 0, R: 0 });
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameRef = useRef<Uint8Array | null>(null);
  const seenRef = useRef({ L: mode === 'motion', R: mode === 'motion' });
  const prevHandsRef = useRef<TwinHand[]>([]);
  const lastDetectRef = useRef(0);
  const sizeRef = useRef({ w: 640, h: 360 });
  const isLandscapeRef = useRef(isLandscape);
  const pausedRef = useRef(paused || !!done);
  const langRef = useRef(lang);
  const speedRef = useRef(speedLevel);
  const seatFitRef = useRef(seatFit);
  const faceCountRef = useRef(faceCount);
  faceCountRef.current = faceCount;
  const renderRef = useRef(onRender);
  const earnedRef = useRef(false);

  useEffect(() => {
    seatFitRef.current = seatFit;
  }, [seatFit]);

  useEffect(() => {
    const isPaused = paused || !!done;
    pausedRef.current = isPaused;
    if (isPaused) {
      prevFrameRef.current = null;
      motionRef.current = { L: 0, R: 0 };
      pointersRef.current = [];
    }
  }, [paused, done]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  useEffect(() => {
    speedRef.current = speedLevel;
  }, [speedLevel]);
  renderRef.current = onRender;

  useEffect(() => {
    speak(introClip, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (done && !earnedRef.current) {
      earnedRef.current = true;
      onEarnStar();
    }
    if (!done) earnedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const updateSeen = (l: boolean, r: boolean) => {
    if (seenRef.current.L !== l || seenRef.current.R !== r) {
      seenRef.current = { L: l, R: r };
      setSeen({ L: l, R: r });
    }
  };

  useEffect(() => {
    if (mode === 'motion') {
      setModelStatus('ready');
      updateSeen(true, true);
      return;
    }
    let cancelled = false;
    setModelStatus('loading');
    const p: Promise<HandLandmarker | FaceLandmarker> =
      mode === 'hands'
        ? createHandLandmarker(singlePlayer ? 2 : 4)
        : createFaceLandmarker(faceCount);
    p.then((lm) => {
      if (cancelled) {
        lm.close();
        return;
      }
      if (mode === 'hands') handLmRef.current = lm as HandLandmarker;
      else faceLmRef.current = lm as FaceLandmarker;
      setModelStatus('ready');
    }).catch(() => {
      if (!cancelled) setModelStatus('error');
    });
    return () => {
      cancelled = true;
      handLmRef.current?.close();
      faceLmRef.current?.close();
      handLmRef.current = null;
      faceLmRef.current = null;
    };
  }, [mode, retryKey, singlePlayer, faceCount]);

  const handleDetect = useCallback(
    (video: HTMLVideoElement, ts: number, mapper: FrameMapper) => {
      if (pausedRef.current) return;
      const now = performance.now();
      const dtSec = Math.max(0.03, (now - lastDetectRef.current) / 1000);
      lastDetectRef.current = now;
      try {
        const splitNorm = (seatFitRef.current.leftX + seatFitRef.current.rightX) / 2;

        if (mode === 'motion' || mode === 'hands') {
          let mc = motionCanvasRef.current;
          if (!mc) {
            mc = document.createElement('canvas');
            mc.width = 64;
            mc.height = 36;
            motionCanvasRef.current = mc;
          }
          const mg = mc.getContext('2d', { willReadFrequently: true });
          if (mg && video.videoWidth > 0 && video.videoHeight > 0) {
            mg.drawImage(video, 0, 0, 64, 36);
            const data = mg.getImageData(0, 0, 64, 36).data;
            const cur = new Uint8Array(64 * 36);
            const splitCol = Math.max(
              1,
              Math.min(63, Math.round((mapper.mirrored ? 1 - splitNorm : splitNorm) * 64)),
            );
            let diffL = 0;
            let diffR = 0;
            const prev = prevFrameRef.current;
            for (let y = 0; y < 36; y++) {
              for (let x = 0; x < 64; x++) {
                const idx = y * 64 + x;
                const p4 = idx * 4;
                const lum = (data[p4] * 3 + data[p4 + 1] * 4 + data[p4 + 2]) >> 3;
                cur[idx] = lum;
                if (prev) {
                  const d = Math.abs(lum - prev[idx]);
                  if (d > 16) {
                    const ex = d - 16;
                    const isLeft = mapper.mirrored ? x >= splitCol : x < splitCol;
                    if (isLeft) diffL += ex;
                    else diffR += ex;
                  }
                }
              }
            }
            prevFrameRef.current = cur;
            if (prev) {
              const leftCols = mapper.mirrored ? Math.max(1, 64 - splitCol) : Math.max(1, splitCol);
              const rightCols = Math.max(1, 64 - leftCols);
              const rawL = Math.min(1, diffL / (leftCols * 36) / 20);
              const rawR = Math.min(1, diffR / (rightCols * 36) / 20);
              motionRef.current = {
                L: motionRef.current.L * 0.4 + rawL * 0.6,
                R: motionRef.current.R * 0.4 + rawR * 0.6,
              };
            }
          }
        }

        if (mode === 'hands' && handLmRef.current) {
          const res = handLmRef.current.detectForVideo(video, ts);
          const prev = prevHandsRef.current;
          const out: TwinHand[] = [];
          for (const hand of res.landmarks ?? []) {
            const wrist = mapper.toCanvas(hand[0]);
            const thumbTip = mapper.toCanvas(hand[4]);
            const indexTip = mapper.toCanvas(hand[8]);
            const palm = mapper.toCanvas(hand[9]);
            const tip = mapper.toCanvas(hand[12]);
            const span = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
            const pinchDist = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
            const pinching = isHandPinching(pinchDist, span);
            const pinchX = (thumbTip.x + indexTip.x) / 2;
            const pinchY = (thumbTip.y + indexTip.y) / 2;
            // generous hit radius for toddlers at about 1 metre
            const r = Math.max(48, Math.min(100, span * 0.95));
            let vx = 0;
            let vy = 0;
            let bestD = 260;
            for (const p of prev) {
              const d = Math.hypot(p.x - palm.x, p.y - palm.y);
              if (d < bestD) {
                bestD = d;
                vx = (palm.x - p.x) / dtSec;
                vy = (palm.y - p.y) / dtSec;
              }
            }
            out.push({
              x: palm.x,
              y: palm.y,
              r,
              side: palm.x < mapper.width * splitNorm ? 'L' : 'R',
              vx,
              vy,
              speed: Math.hypot(vx, vy),
              pinching,
              pinchX,
              pinchY,
            });
          }
          prevHandsRef.current = out;
          handsRef.current = out;
          updateSeen(
            out.some((h) => h.side === 'L'),
            out.some((h) => h.side === 'R'),
          );
        } else if (mode === 'faces' && faceLmRef.current) {
          const res = faceLmRef.current.detectForVideo(video, ts);
          const raw: TwinFace[] = [];
          (res.faceLandmarks ?? []).forEach((lms, i) => {
            const cats = res.faceBlendshapes?.[i]?.categories ?? [];
            const score = (n: string) => cats.find((c) => c.categoryName === n)?.score ?? 0;
            const fh = mapper.toCanvas(lms[10]);
            const chin = mapper.toCanvas(lms[152]);
            const nose = mapper.toCanvas(lms[1]);
            const lip = mapper.toCanvas(lms[14]);
            const eyeA = mapper.toCanvas(lms[33]);
            const eyeB = mapper.toCanvas(lms[263]);
            const left = eyeA.x < eyeB.x ? eyeA : eyeB;
            const right = eyeA.x < eyeB.x ? eyeB : eyeA;
            raw.push({
              side: nose.x < mapper.width * splitNorm ? 'L' : 'R',
              x: nose.x,
              y: nose.y,
              size: Math.max(60, Math.hypot(fh.x - chin.x, fh.y - chin.y)),
              foreheadX: fh.x,
              foreheadY: fh.y,
              mouthX: lip.x,
              mouthY: lip.y,
              leftEyeX: left.x,
              leftEyeY: left.y,
              rightEyeX: right.x,
              rightEyeY: right.y,
              mouthOpen: score('jawOpen'),
              smile: (score('mouthSmileLeft') + score('mouthSmileRight')) / 2,
              blink: (score('eyeBlinkLeft') + score('eyeBlinkRight')) / 2,
              pucker: Math.max(
                score('mouthPucker'),
                score('cheekPuff'),
                score('mouthFunnel'),
              ),
              browsUp: Math.max(
                (score('browOuterUpLeft') + score('browOuterUpRight')) / 2,
                score('browInnerUp'),
              ),
              tilt: Math.atan2(right.y - left.y, right.x - left.x),
            });
          });
          raw.sort((a, b) => a.x - b.x);
          if (raw.length === 2 || (faceCountRef.current <= 2 && raw.length >= 2)) {
            raw[0].side = 'L';
            raw[1].side = 'R';
          }
          facesRef.current = raw.slice(0, faceCountRef.current);
          updateSeen(
            raw.some((f) => f.side === 'L'),
            raw.some((f) => f.side === 'R'),
          );
        }
      } catch {
        // transient frame hiccup
      }
    },
    [mode],
  );

  const handlePointerDown = useCallback(
    (x: number, y: number, _w: number, _h: number, pointerId = 0) => {
      if (pausedRef.current) return;
      const list = pointersRef.current.filter((p) => p.id !== pointerId);
      list.push({ id: pointerId, x, y });
      pointersRef.current = list;
    },
    [],
  );

  const handlePointerMove = useCallback(
    (x: number, y: number, _w: number, _h: number, pointerId: number) => {
      if (pausedRef.current) return;
      const idx = pointersRef.current.findIndex((p) => p.id === pointerId);
      if (idx >= 0) {
        pointersRef.current[idx] = { id: pointerId, x, y };
      } else {
        pointersRef.current.push({ id: pointerId, x, y });
      }
    },
    [],
  );

  const handlePointerUp = useCallback((pointerId: number) => {
    pointersRef.current = pointersRef.current.filter((p) => p.id !== pointerId);
  }, []);

  const handleRender = useCallback(
    (deltaMs: number, ctx: CanvasRenderingContext2D, w: number, h: number) => {
      sizeRef.current = { w, h };
      const isLand = w >= h;
      if (isLand !== isLandscapeRef.current) {
        isLandscapeRef.current = isLand;
        setIsLandscape(isLand);
      }
      const zones = computeSeatZones(seatFitRef.current, w, h);
      if (!singlePlayer) {
        drawZones(ctx, w, h, zones);
      }
      const t: TwinCtx = {
        hands: handsRef.current,
        faces: facesRef.current,
        pointers: pointersRef.current,
        seen: seenRef.current,
        motion: motionRef.current,
        lang: langRef.current,
        speed: SPEED_MULT[speedRef.current - 1],
        zones,
      };
      renderRef.current(Math.min(deltaMs / 1000, 0.05), ctx, w, h, t);
      if (mode === 'hands' && !hideCursors) drawHandCursors(ctx, handsRef.current);
    },
    [mode, hideCursors, singlePlayer],
  );

  const missing = !seen.L || !seen.R;
  const noneSeen = !seen.L && !seen.R;
  const banner = !singlePlayer && !isLandscape ? (
    <div className="inline-flex items-center gap-1 rounded-full bg-amber-100/95 border border-amber-300 text-amber-900 font-black text-[11px] sm:text-xs px-2.5 py-0.5 shadow">
      <span>📱 {tUi('pongRotateHint', lang)}</span>
    </div>
  ) : !hideCheck && singlePlayer && noneSeen && mode === 'hands' ? (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 backdrop-blur-sm border border-sky-300/60 text-white font-black text-xs sm:text-sm px-3 py-1 shadow">
      <span className="w-2.5 h-2.5 rounded-full bg-white/50 animate-pulse" />
      <span>👋</span>
      <span>{tUi('showHandHint', lang)}</span>
    </div>
  ) : !hideCheck && !singlePlayer && missing ? (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/80 backdrop-blur-sm border border-sky-300/60 text-white font-black text-xs sm:text-sm px-3 py-1 shadow">
      <span className={`w-2.5 h-2.5 rounded-full ${seen.L ? 'bg-sky-400' : 'bg-white/40 animate-pulse'}`} />
      <span>{mode === 'hands' ? '👋' : '😀'}</span>
      <span>{tUi('twinWaveBoth', lang)}</span>
      <span className={`w-2.5 h-2.5 rounded-full ${seen.R ? 'bg-pink-400' : 'bg-white/40 animate-pulse'}`} />
    </div>
  ) : undefined;

  const controls = (
    <div className="flex items-center gap-1 shrink-0">
      {onEndlessToggle && (
        <button
          type="button"
          data-testid="twin-endless-toggle"
          aria-pressed={Boolean(endlessMode)}
          aria-label={tUi(endlessMode ? 'careerPlayEndless' : 'careerPlayMission', lang)}
          title={tUi(endlessMode ? 'careerPlayEndless' : 'careerPlayMission', lang)}
          onClick={() => {
            playSfx(() => playPop(2));
            onEndlessToggle(!endlessMode);
          }}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-2xl border-2 text-sm sm:text-base cursor-pointer shadow-sm ${
            endlessMode
              ? 'bg-emerald-500 text-white border-emerald-600'
              : 'bg-white/90 hover:bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          {endlessMode ? '♾️' : '🎯'}
        </button>
      )}
      <div
        className="flex items-center gap-0.5 bg-white/90 rounded-2xl p-0.5 border-2 border-amber-200 shadow-sm"
        role="group"
        aria-label={tUi('pongSpeedLabel', lang)}
      >
        {[1, 2, 3].map((lv) => (
          <button
            key={lv}
            type="button"
            aria-pressed={speedLevel === lv}
            data-testid={`twin-speed-${lv}`}
            onClick={() => {
              playSfx(() => playPop(lv));
              onSpeedChange(lv as 1 | 2 | 3);
            }}
            className={`kid-btn w-7 h-7 sm:w-8 sm:h-8 rounded-xl text-sm sm:text-base cursor-pointer ${
              speedLevel === lv ? 'bg-amber-300 shadow scale-105' : 'bg-amber-50 hover:bg-amber-100'
            }`}
          >
            {SPEED_EMOJI[lv - 1]}
          </button>
        ))}
      </div>
      {!singlePlayer && (
        <button
          type="button"
          data-testid="seat-fit-btn"
          aria-pressed={seatFitOpen}
          aria-label={tUi('seatFitTitle', lang)}
          title={tUi('seatFitTitle', lang)}
          onClick={() => {
            playSfx(() => playPop(2));
            setSeatFitOpen((v) => !v);
          }}
          className={`kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-2xl border-2 cursor-pointer transition-all ${
            seatFitOpen
              ? 'bg-sky-500 text-white border-sky-600 shadow'
              : isCustom
                ? 'bg-sky-100 hover:bg-sky-200 border-sky-400 text-sky-900'
                : 'bg-white/90 hover:bg-sky-50 border-sky-200 text-slate-700'
          }`}
        >
          <span className="text-sm sm:text-base leading-none">🪑</span>
        </button>
      )}
      <button
        type="button"
        onClick={onRestart}
        aria-label={tUi('pongResetBtn', lang)}
        className="kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-2xl bg-emerald-400 hover:bg-emerald-300 border-2 border-emerald-500 text-emerald-950 cursor-pointer"
      >
        <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.6]" />
      </button>
    </div>
  );

  return (
    <div className="relative h-full w-full overflow-hidden">
      <FullCameraCanvasStage
        headerLeft={options ?? <span />}
        headerRight={controls}
        accentBorderClass="border-sky-300"
        statusBanner={banner}
        edgeGlow={mode === 'motion' || singlePlayer ? undefined : { left: seen.L, right: seen.R }}
        stageOverlay={
          stageOverlay || (!singlePlayer && seatFitOpen) ? (
            <>
              {stageOverlay}
              {!singlePlayer && seatFitOpen && (
                <SeatFitOverlay
                  seatFit={seatFit}
                  onChange={setSeatFit}
                  onApplyPreset={applyPreset}
                  onReset={resetSeatFit}
                  onClose={() => setSeatFitOpen(false)}
                />
              )}
            </>
          ) : undefined
        }
        modelStatus={modelStatus}
        onRetryModel={() => setRetryKey((k) => k + 1)}
        paused={paused || !!done}
        initialFacingMode="user"
        highRes
        onDetectFrame={handleDetect}
        onRenderFrame={handleRender}
        onCanvasPointerDown={handlePointerDown}
        onCanvasPointerMove={handlePointerMove}
        onCanvasPointerUp={handlePointerUp}
      />
      {done && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={done.title}
          subtitle={done.subtitle}
          autoReplaySeconds={7}
          onPlayAgain={onRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};

export interface TwinGameProps {
  mascot: MascotId;
  paused: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}
