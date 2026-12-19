import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import confetti from 'canvas-confetti';
import {
  CameraOff,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { useArOpacity } from '../storage/arOpacityStore';
import { MASCOT_META, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import {
  playBrushScrub,
  playPop,
  playRinseSplash,
  playSuccessChime,
} from '../audio/sfx';
import { SimpleLandmark, createFaceLandmarker } from '../vision/mediapipeLoader';
import { BlendshapeCategory, getMouthMetrics } from '../vision/faceMatcher';

interface BrushTeethGameProps {
  mascot: MascotId;
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type BrushStep = 'paste' | 'brush' | 'rinse';
type BrushMode = 'play' | 'mirror';

const MIRROR_PRESETS = [30, 60, 120] as const;
const ZONE_KEYS = [
  'brushMirrorTop',
  'brushMirrorBottom',
  'brushMirrorFront',
  'brushMirrorRinse',
] as const;

interface ToothDef {
  id: number;
  cx: number;
  cy: number;
  isUpper: boolean;
}

interface FoamBubble {
  id: number;
  xPct: number;
  yPct: number;
  size: number;
}

interface MirrorBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  color: string;
}

const TEETH: ToothDef[] = [
  // Upper 5 teeth
  { id: 0, cx: 100, cy: 122, isUpper: true },
  { id: 1, cx: 150, cy: 122, isUpper: true },
  { id: 2, cx: 200, cy: 122, isUpper: true },
  { id: 3, cx: 250, cy: 122, isUpper: true },
  { id: 4, cx: 300, cy: 122, isUpper: true },
  // Lower 5 teeth
  { id: 5, cx: 100, cy: 200, isUpper: false },
  { id: 6, cx: 150, cy: 200, isUpper: false },
  { id: 7, cx: 200, cy: 200, isUpper: false },
  { id: 8, cx: 250, cy: 200, isUpper: false },
  { id: 9, cx: 300, cy: 200, isUpper: false },
];

const BUDDY_THEMES: Record<
  MascotId,
  { emoji: string; faceFill: string; faceStroke: string; accent: string }
> = {
  finny: {
    emoji: '🦈',
    faceFill: '#bae6fd',
    faceStroke: '#0284c7',
    accent: '#38bdf8',
  },
  mimi: {
    emoji: '🐰',
    faceFill: '#f3e8ff',
    faceStroke: '#7e22ce',
    accent: '#c084fc',
  },
  pip: {
    emoji: '🦊',
    faceFill: '#ffe4e6',
    faceStroke: '#be123c',
    accent: '#fb7185',
  },
};

export const BrushTeethGame: React.FC<BrushTeethGameProps> = ({
  mascot,
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const { arOpacityPct } = useArOpacity();
  const arOpacityRef = useRef(arOpacityPct / 100);
  const mirrorBufferCanvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    arOpacityRef.current = arOpacityPct / 100;
  }, [arOpacityPct]);
  const [mode, setMode] = useState<BrushMode>('play');
  const [buddy, setBuddy] = useState<MascotId>(mascot);
  const [step, setStep] = useState<BrushStep>('paste');
  const [cleanliness, setCleanliness] = useState<number[]>(() => Array(TEETH.length).fill(0));
  const [brushPos, setBrushPos] = useState<{ xPct: number; yPct: number } | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [foamBubbles, setFoamBubbles] = useState<FoamBubble[]>([]);
  const [rinsing, setRinsing] = useState(false);
  const [completed, setCompleted] = useState(false);

  // Mirror Timer Mode state
  const [mirrorDuration, setMirrorDuration] = useState<number>(60);
  const [mirrorLeft, setMirrorLeft] = useState<number>(60);
  const [mirrorRunning, setMirrorRunning] = useState(false);
  const [mirrorCameraReady, setMirrorCameraReady] = useState(false);
  const [mirrorCameraError, setMirrorCameraError] = useState(false);
  const [mirrorRetryKey, setMirrorRetryKey] = useState(0);

  const cleanlinessRef = useRef<number[]>(Array(TEETH.length).fill(0));
  const lastBrushPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastToothTimeRef = useRef<number[]>(Array(TEETH.length).fill(0));
  const nextBubbleIdRef = useRef(1);
  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  const mirrorVideoRef = useRef<HTMLVideoElement | null>(null);
  const mirrorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mirrorStreamRef = useRef<MediaStream | null>(null);
  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const crownAnchorRef = useRef<{ x: number; y: number; width: number; updatedAt: number } | null>(
    null,
  );
  const mirrorBubblesRef = useRef<MirrorBubble[]>([]);
  const lastMirrorZoneRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    speak('brush_step_paste', true);
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [speak, clearTimers]);

  // Optional FaceLandmarker AR crown setup (kept loaded across pause/resume while in mirror mode)
  useEffect(() => {
    if (mode !== 'mirror') {
      if (faceLandmarkerRef.current) {
        faceLandmarkerRef.current.close();
        faceLandmarkerRef.current = null;
      }
      crownAnchorRef.current = null;
      return;
    }

    let cancelled = false;
    createFaceLandmarker()
      .then((lm) => {
        if (cancelled) {
          lm.close();
          return;
        }
        faceLandmarkerRef.current = lm;
      })
      .catch(() => {
        // Mirror timer still works gracefully with floating bubbles even if AR model cannot load
      });

    return () => {
      cancelled = true;
      if (faceLandmarkerRef.current) {
        faceLandmarkerRef.current.close();
        faceLandmarkerRef.current = null;
      }
      crownAnchorRef.current = null;
    };
  }, [mode]);

  // Mirror camera stream lifecycle (released when paused or completed so Selfie Booth can open camera)
  useEffect(() => {
    const stopMirrorStream = () => {
      if (mirrorStreamRef.current) {
        mirrorStreamRef.current.getTracks().forEach((t) => t.stop());
        mirrorStreamRef.current = null;
      }
      if (mirrorVideoRef.current) {
        mirrorVideoRef.current.srcObject = null;
      }
    };

    if (mode !== 'mirror' || paused || completed) {
      stopMirrorStream();
      setMirrorCameraReady(false);
      return;
    }

    let cancelled = false;
    setMirrorCameraReady(false);
    setMirrorCameraError(false);

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        })
        .then((stream) => {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          mirrorStreamRef.current = stream;
          if (mirrorVideoRef.current) {
            mirrorVideoRef.current.srcObject = stream;
            mirrorVideoRef.current.play().catch(() => {});
            setMirrorCameraReady(true);
          }
        })
        .catch(() => {
          if (!cancelled) setMirrorCameraError(true);
        });
    } else {
      setMirrorCameraError(true);
    }

    return () => {
      cancelled = true;
      stopMirrorStream();
    };
  }, [mode, mirrorRetryKey, paused, completed]);

  // Mirror countdown timer
  useEffect(() => {
    if (mode !== 'mirror' || !mirrorRunning || paused || completed) return;

    const timer = window.setInterval(() => {
      setMirrorLeft((prev) => {
        const next = Math.max(0, prev - 1);
        const elapsed = mirrorDuration - next;
        const zoneIdx = Math.min(3, Math.floor((elapsed / Math.max(mirrorDuration, 1)) * 4));
        if (zoneIdx !== lastMirrorZoneRef.current && next > 0) {
          lastMirrorZoneRef.current = zoneIdx;
          playPop(3);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [mode, mirrorRunning, paused, completed, mirrorDuration]);

  // Trigger reward cleanly when mirrorLeft reaches 0
  useEffect(() => {
    if (mode === 'mirror' && mirrorRunning && mirrorLeft === 0 && !completed) {
      setMirrorRunning(false);
      playSuccessChime();
      onEarnStar();
      onEarnStar();
      onEarnStar();
      confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });
      speak('brush_done', false);
      setCompleted(true);
    }
  }, [mode, mirrorRunning, mirrorLeft, completed, onEarnStar, speak]);

  // Mirror AR bubbles + crown overlay render loop
  useEffect(() => {
    if (mode !== 'mirror' || paused) return;

    let rafId = 0;
    let lastNow = 0;
    let lastDetectAt = 0;
    let lastTs = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const canvas = mirrorCanvasRef.current;
      const video = mirrorVideoRef.current;
      if (!canvas) return;

      const cw = canvas.clientWidth || 320;
      const ch = canvas.clientHeight || 240;
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, cw, ch);

      let bufferCanvas = mirrorBufferCanvasRef.current;
      if (!bufferCanvas) {
        bufferCanvas = document.createElement('canvas');
        mirrorBufferCanvasRef.current = bufferCanvas;
      }
      if (bufferCanvas.width !== cw || bufferCanvas.height !== ch) {
        bufferCanvas.width = cw;
        bufferCanvas.height = ch;
      }
      const offCtx = bufferCanvas.getContext('2d');
      if (!offCtx) return;
      offCtx.clearRect(0, 0, cw, ch);

      const dt = lastNow > 0 ? Math.min(now - lastNow, 60) / 1000 : 0.016;
      lastNow = now;

      // Lazy face crown tracking at ~10 FPS
      const landmarker = faceLandmarkerRef.current;
      if (
        landmarker &&
        mirrorCameraReady &&
        video &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        now - lastDetectAt >= 100
      ) {
        lastDetectAt = now;
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const scale = Math.max(cw / vw, ch / vh);
        const drawnW = vw * scale;
        const drawnH = vh * scale;
        const offsetX = (cw - drawnW) / 2;
        const offsetY = (ch - drawnH) / 2;
        const ts = Math.max(Math.round(now), lastTs + 1);
        lastTs = ts;

        try {
          const res = landmarker.detectForVideo(video, ts);
          const lms = res.faceLandmarks?.[0] as SimpleLandmark[] | undefined;
          const cats = res.faceBlendshapes?.[0]?.categories as BlendshapeCategory[] | undefined;
          const metrics = getMouthMetrics(lms, cats, vw / vh);
          if (metrics.faceVisible) {
            crownAnchorRef.current = {
              x: (1 - metrics.foreheadCenter.x) * drawnW + offsetX,
              y: metrics.foreheadCenter.y * drawnH + offsetY,
              width: Math.max(54, metrics.faceWidth * drawnW * 0.55),
              updatedAt: now,
            };
          }
        } catch {
          // Ignore single-frame detection errors
        }
      }

      // Draw & float mint toothpaste bubbles
      if (mirrorBubblesRef.current.length < 10 && Math.random() < 0.08) {
        const r = 10 + Math.random() * 14;
        mirrorBubblesRef.current.push({
          x: r + Math.random() * Math.max(40, cw - r * 2),
          y: ch + r,
          r,
          vy: 42 + Math.random() * 35,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.5 ? '#a5f3fc' : '#99f6e4',
        });
      }

      const nextBubbles: MirrorBubble[] = [];
      for (const b of mirrorBubblesRef.current) {
        b.y -= b.vy * dt;
        b.phase += dt * 2.5;
        if (b.y < -b.r - 10) continue;
        nextBubbles.push(b);
        const bx = b.x + Math.sin(b.phase) * 10;
        offCtx.save();
        offCtx.globalAlpha = 0.7;
        offCtx.fillStyle = b.color;
        offCtx.strokeStyle = '#ffffff';
        offCtx.lineWidth = 2.5;
        offCtx.beginPath();
        offCtx.arc(bx, b.y, b.r, 0, Math.PI * 2);
        offCtx.fill();
        offCtx.stroke();
        offCtx.restore();
      }
      mirrorBubblesRef.current = nextBubbles;

      // Draw golden sparkly crown anchored above forehead
      const crown = crownAnchorRef.current;
      if (crown && now - crown.updatedAt < 450) {
        const w = crown.width;
        const h = w * 0.56;
        const cx = crown.x;
        const cy = crown.y - h * 0.72;
        offCtx.save();
        offCtx.fillStyle = '#facc15';
        offCtx.strokeStyle = '#ca8a04';
        offCtx.lineWidth = 3.5;
        offCtx.lineJoin = 'round';
        offCtx.beginPath();
        offCtx.moveTo(cx - w * 0.48, cy + h * 0.45);
        offCtx.lineTo(cx - w * 0.55, cy - h * 0.25);
        offCtx.lineTo(cx - w * 0.22, cy + h * 0.08);
        offCtx.lineTo(cx, cy - h * 0.45);
        offCtx.lineTo(cx + w * 0.22, cy + h * 0.08);
        offCtx.lineTo(cx + w * 0.55, cy - h * 0.25);
        offCtx.lineTo(cx + w * 0.48, cy + h * 0.45);
        offCtx.closePath();
        offCtx.fill();
        offCtx.stroke();

        offCtx.font = '20px sans-serif';
        offCtx.textAlign = 'center';
        offCtx.fillText('✨', cx - w * 0.6, cy - 8);
        offCtx.fillText('✨', cx + w * 0.6, cy - 8);
        offCtx.restore();
      }

      ctx.save();
      ctx.globalAlpha = arOpacityRef.current;
      ctx.drawImage(bufferCanvas, 0, 0);
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, mirrorCameraReady, paused]);

  const activeStepClip: VoiceClipId =
    step === 'paste'
      ? 'brush_step_paste'
      : step === 'brush'
        ? 'brush_step_scrub'
        : 'brush_step_rinse';

  const handleApplyPaste = () => {
    if (step !== 'paste') return;
    playPop(3);
    setStep('brush');
    setBrushPos({ xPct: 50, yPct: 55 });
    speak('brush_step_scrub', true);
  };

  const spawnFoam = (xPct: number, yPct: number) => {
    const id = nextBubbleIdRef.current++;
    const size = 16 + Math.random() * 14;
    setFoamBubbles((prev) => [...prev.slice(-17), { id, xPct, yPct, size }]);
    timersRef.current.push(
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setFoamBubbles((prev) => prev.filter((b) => b.id !== id));
      }, 850),
    );
  };

  const scrubAtEvent = (e: React.PointerEvent<SVGSVGElement>, isInitialTap: boolean) => {
    if (step !== 'brush') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * 400;
    const svgY = ((e.clientY - rect.top) / rect.height) * 300;
    const xPct = Math.max(5, Math.min(95, (svgX / 400) * 100));
    const yPct = Math.max(8, Math.min(92, (svgY / 300) * 100));

    setBrushPos({ xPct, yPct });

    const prevPt = lastBrushPointRef.current;
    if (!isInitialTap && prevPt && Math.hypot(svgX - prevPt.x, svgY - prevPt.y) < 10) {
      return;
    }
    lastBrushPointRef.current = { x: svgX, y: svgY };

    const now = Date.now();
    const nextClean = [...cleanlinessRef.current];
    let scrubbedAny = false;
    let newlyCleanedToothIdx: number | null = null;

    for (let i = 0; i < TEETH.length; i++) {
      if (nextClean[i] >= 100) continue;
      const tooth = TEETH[i];
      if (Math.hypot(svgX - tooth.cx, svgY - tooth.cy) <= 44) {
        if (now - lastToothTimeRef.current[i] >= 110) {
          lastToothTimeRef.current[i] = now;
          const updated = Math.min(100, nextClean[i] + 25);
          if (nextClean[i] < 100 && updated >= 100) {
            newlyCleanedToothIdx = i;
          }
          nextClean[i] = updated;
          scrubbedAny = true;
        }
      }
    }

    if (scrubbedAny) {
      cleanlinessRef.current = nextClean;
      setCleanliness(nextClean);
      playBrushScrub();
      spawnFoam(xPct, yPct);

      if (newlyCleanedToothIdx !== null) {
        playPop(2 + (newlyCleanedToothIdx % 5));
      }

      if (nextClean.every((val) => val >= 100)) {
        onEarnStar();
        playSuccessChime();
        setIsScrubbing(false);
        setStep('rinse');
        speak('brush_step_rinse', true);
      }
    }
  };

  const handleRinse = () => {
    if (step !== 'rinse' || rinsing) return;
    setRinsing(true);
    setFoamBubbles([]);
    playRinseSplash();
    speak('brush_done', false);
    onEarnStar();
    onEarnStar();
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });

    timersRef.current.push(
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setRinsing(false);
        setCompleted(true);
      }, 1400),
    );
  };

  const switchMode = (nextMode: BrushMode) => {
    if (nextMode === mode) return;
    playPop(2);
    clearTimers();
    setCompleted(false);
    setMirrorRunning(false);
    setMode(nextMode);
    if (nextMode === 'mirror') {
      setMirrorLeft(mirrorDuration);
      lastMirrorZoneRef.current = 0;
      speak('brush_mirror_start', true);
    } else {
      speak(activeStepClip, true);
    }
  };

  const handleSelectPreset = (seconds: number) => {
    playPop(2);
    setMirrorDuration(seconds);
    setMirrorLeft(seconds);
    setMirrorRunning(false);
    lastMirrorZoneRef.current = 0;
  };

  const handleResetMirror = () => {
    playPop(1);
    setMirrorRunning(false);
    setMirrorLeft(mirrorDuration);
    lastMirrorZoneRef.current = 0;
  };

  const handlePlayAgain = () => {
    clearTimers();
    if (mode === 'mirror') {
      setMirrorLeft(mirrorDuration);
      setMirrorRunning(true);
      lastMirrorZoneRef.current = 0;
      setCompleted(false);
      speak('brush_mirror_start', true);
      return;
    }
    const fresh = Array(TEETH.length).fill(0);
    cleanlinessRef.current = fresh;
    lastToothTimeRef.current = Array(TEETH.length).fill(0);
    lastBrushPointRef.current = null;
    setCleanliness(fresh);
    setStep('paste');
    setBrushPos(null);
    setIsScrubbing(false);
    setFoamBubbles([]);
    setRinsing(false);
    setCompleted(false);
    speak('brush_step_paste', true);
  };

  const formatTimer = (sec: number) => {
    if (sec < 60) return `${sec}${tUi('secondsShort', lang)}`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const cleanCount = cleanliness.filter((v) => v >= 100).length;
  const theme = BUDDY_THEMES[buddy];

  const mirrorElapsed = Math.max(0, mirrorDuration - mirrorLeft);
  const mirrorZoneIdx = Math.min(3, Math.floor((mirrorElapsed / Math.max(mirrorDuration, 1)) * 4));
  const mirrorZoneKey = ZONE_KEYS[mirrorZoneIdx];
  const mirrorPct =
    mirrorDuration > 0 ? Math.min(100, Math.round((mirrorElapsed / mirrorDuration) * 100)) : 0;

  // Determine helpful kid-friendly guidance tip during brushing
  const upperDirty = TEETH.slice(0, 5).some((t) => cleanliness[t.id] < 100);
  const lowerDirty = TEETH.slice(5, 10).some((t) => cleanliness[t.id] < 100);
  const brushTipKey =
    cleanCount >= 8
      ? 'brushTipAlmost'
      : upperDirty
        ? 'brushTipTop'
        : lowerDirty
          ? 'brushTipBottom'
          : 'brushTipAlmost';

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-3 gap-1.5 overflow-hidden bg-gradient-to-b from-cyan-50 via-sky-50 to-teal-100">
      {/* Top Row: Play vs Mirror Switcher + Context Controls + Replay Voice */}
      <div className="w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 shrink-0">
        {/* Mode Switcher */}
        <div className="flex items-center gap-1 bg-white/95 rounded-2xl p-1 border-2 border-cyan-300 shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => switchMode('play')}
            className={`px-2.5 sm:px-3 py-1 rounded-xl font-black text-xs sm:text-sm cursor-pointer transition-all ${
              mode === 'play' ? 'bg-cyan-500 text-white shadow' : 'text-cyan-900'
            }`}
          >
            🦷 {tUi('brushPlayTab', lang)}
          </button>
          <button
            type="button"
            onClick={() => switchMode('mirror')}
            className={`px-2.5 sm:px-3 py-1 rounded-xl font-black text-xs sm:text-sm cursor-pointer transition-all ${
              mode === 'mirror' ? 'bg-teal-500 text-white shadow' : 'text-teal-900'
            }`}
          >
            🪞 {tUi('brushMirrorTab', lang)}
          </button>
        </div>

        {mode === 'play' ? (
          <div className="flex items-center gap-1 bg-white/90 rounded-2xl p-1 border-2 border-cyan-200 shadow-sm shrink-0">
            {(['finny', 'mimi', 'pip'] as MascotId[]).map((id) => {
              const active = buddy === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    setBuddy(id);
                  }}
                  className={`kid-btn flex items-center gap-1 rounded-xl px-2 py-1 sm:px-3 font-black text-xs sm:text-sm border-2 cursor-pointer transition-all ${
                    active
                      ? 'bg-cyan-500 text-white border-cyan-600 scale-105'
                      : 'bg-cyan-50 text-cyan-900 border-cyan-200 hover:bg-cyan-100'
                  }`}
                >
                  <span className="text-base sm:text-lg leading-none">{BUDDY_THEMES[id].emoji}</span>
                  <span className="hidden md:inline">{MASCOT_META[id].name[lang]}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-1 bg-white/90 rounded-2xl p-1 border-2 border-teal-200 shadow-sm shrink-0">
            {MIRROR_PRESETS.map((sec) => {
              const active = mirrorDuration === sec;
              const label = sec === 120 ? '2m' : `${sec}s`;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSelectPreset(sec)}
                  className={`px-2.5 py-1 rounded-xl font-black text-xs sm:text-sm cursor-pointer transition-all ${
                    active ? 'bg-amber-400 text-amber-950 shadow' : 'text-slate-700 hover:bg-teal-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => speak(mode === 'mirror' ? 'brush_mirror_start' : activeStepClip, true)}
          className="kid-btn flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer shrink-0"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>

      {mode === 'play' ? (
        <>
          {/* Step Progress Bar + Clean Teeth Counter */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 my-1 shrink-0">
        {(['paste', 'brush', 'rinse'] as BrushStep[]).map((s, idx) => {
          const stepIdx = step === 'paste' ? 0 : step === 'brush' ? 1 : 2;
          const done = idx < stepIdx || completed;
          const active = idx === stepIdx && !completed;
          const labelKey =
            s === 'paste'
              ? 'brushStep1Label'
              : s === 'brush'
                ? 'brushStep2Label'
                : 'brushStep3Label';
          return (
            <span
              key={s}
              className={`rounded-full px-2.5 sm:px-3 py-0.5 sm:py-1 font-black text-xs sm:text-sm border-2 transition-all ${
                done
                  ? 'bg-emerald-400 text-emerald-950 border-emerald-500'
                  : active
                    ? 'bg-cyan-500 text-white border-cyan-600 shadow'
                    : 'bg-white/80 text-slate-500 border-slate-200'
              }`}
            >
              {tUi(labelKey, lang)}
            </span>
          );
        })}

        <span className="rounded-full bg-white/95 border-2 border-cyan-300 px-2.5 sm:px-3 py-0.5 sm:py-1 font-black text-xs sm:text-sm text-cyan-900 shadow-sm">
          🦷 {cleanCount} / {TEETH.length}
        </span>
      </div>

      {/* Main Interactive Mouth & Teeth Stage */}
      <div
        className="relative flex-1 flex items-center justify-center w-full min-h-0 my-1"
        style={{ containerType: 'size' }}
      >
        <div
          style={{
            width: 'min(100cqw, calc(100cqh * 4 / 3), 540px)',
            height: 'min(100cqh, calc(100cqw * 3 / 4), 405px)',
          }}
          className="relative rounded-[2rem] sm:rounded-[2.5rem] bg-white/90 border-4 border-cyan-300 shadow-xl overflow-hidden"
        >
          <svg
            viewBox="0 0 400 300"
            className="w-full h-full block touch-none select-none"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (step === 'brush') {
                setIsScrubbing(true);
                scrubAtEvent(e, true);
              }
            }}
            onPointerMove={(e) => {
              if (step === 'brush' && isScrubbing) {
                scrubAtEvent(e, false);
              }
            }}
            onPointerUp={() => setIsScrubbing(false)}
            onPointerCancel={() => setIsScrubbing(false)}
          >
            {/* Mascot Head Backdrop */}
            {buddy === 'finny' && (
              <path d="M165 36 Q200 2 235 38 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" />
            )}
            {buddy === 'mimi' && (
              <>
                <path d="M115 68 Q90 6 135 12 Q160 18 156 64 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" />
                <path d="M285 68 Q310 6 265 12 Q240 18 244 64 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" />
              </>
            )}
            {buddy === 'pip' && (
              <>
                <path d="M76 92 L58 18 L140 58 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" strokeLinejoin="round" />
                <path d="M324 92 L342 18 L260 58 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" strokeLinejoin="round" />
              </>
            )}

            <ellipse cx="200" cy="158" rx="176" ry="124" fill={theme.faceFill} stroke={theme.faceStroke} strokeWidth="5" />

            {/* Happy Eyes & Rosy Cheeks */}
            <path d="M108 66 Q126 50 144 66" fill="none" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
            <path d="M256 66 Q274 50 292 66" fill="none" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
            <ellipse cx="64" cy="136" rx="18" ry="10" fill="#fb7185" opacity="0.55" />
            <ellipse cx="336" cy="136" rx="18" ry="10" fill="#fb7185" opacity="0.55" />

            {/* Big Open Smiling Mouth Cavity */}
            <rect x="64" y="88" width="272" height="148" rx="70" fill="#881337" stroke="#be123c" strokeWidth="7" />
            {/* Cute Pink Tongue */}
            <ellipse cx="200" cy="214" rx="74" ry="20" fill="#fb7185" />

            {/* 10 Large Brushed Teeth */}
            {TEETH.map((tooth) => {
              const cleanVal = cleanliness[tooth.id];
              const isClean = cleanVal >= 100;
              const dirtyRatio = Math.max(0, (100 - cleanVal) / 100);
              const toothFill =
                cleanVal >= 100
                  ? '#ffffff'
                  : cleanVal >= 50
                    ? '#fefce8'
                    : '#fef08a';

              return (
                <g key={tooth.id}>
                  <rect
                    x={tooth.cx - 21}
                    y={tooth.cy - 26}
                    width="42"
                    height="52"
                    rx="14"
                    fill={toothFill}
                    stroke={isClean ? '#38bdf8' : '#eab308'}
                    strokeWidth="3.5"
                  />

                  {/* Cartoon Sugar Bugs / Plaque Specks fading as brushed */}
                  {dirtyRatio > 0 && (
                    <g opacity={dirtyRatio}>
                      <circle cx={tooth.cx - 6} cy={tooth.cy - 6} r={5 * dirtyRatio + 2} fill="#84cc16" stroke="#3f6212" strokeWidth="1.5" />
                      <circle cx={tooth.cx + 8} cy={tooth.cy + 7} r={4 * dirtyRatio + 1.5} fill="#a3e635" stroke="#3f6212" strokeWidth="1.5" />
                    </g>
                  )}

                  {/* Gleaming Twinkle Sparkle when Tooth is 100% Clean */}
                  {isClean && (
                    <polygon
                      points={`${tooth.cx + 12},${tooth.cy - 18} ${tooth.cx + 14},${tooth.cy - 12} ${tooth.cx + 20},${tooth.cy - 10} ${tooth.cx + 14},${tooth.cy - 8} ${tooth.cx + 12},${tooth.cy - 2} ${tooth.cx + 10},${tooth.cy - 8} ${tooth.cx + 4},${tooth.cy - 10} ${tooth.cx + 10},${tooth.cy - 12}`}
                      fill="#38bdf8"
                      className="animate-tooth-sparkle"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Floating Foam Bubbles during Brushing */}
          {foamBubbles.map((b) => (
            <div
              key={b.id}
              className="animate-foam-bubble pointer-events-none absolute rounded-full bg-white/90 border-2 border-cyan-200 shadow-sm"
              style={{
                left: `${b.xPct}%`,
                top: `${b.yPct}%`,
                width: b.size,
                height: b.size,
              }}
            />
          ))}

          {/* Floating Toothbrush following finger during Step 2 */}
          {step === 'brush' && brushPos && (
            <div
              className="pointer-events-none absolute z-20 -translate-x-1/4 -translate-y-1/2 transition-transform duration-75"
              style={{ left: `${brushPos.xPct}%`, top: `${brushPos.yPct}%` }}
            >
              <svg width="118" height="46" viewBox="0 0 118 46" className="drop-shadow-lg">
                {/* Brush Handle */}
                <rect x="34" y="20" width="80" height="14" rx="7" fill="#06b6d4" stroke="#0e7490" strokeWidth="3" />
                <rect x="5" y="16" width="38" height="18" rx="6" fill="#ffffff" stroke="#0e7490" strokeWidth="3" />
                {/* Bristles */}
                <rect x="8" y="8" width="28" height="10" rx="3" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="2" />
                {/* Mint Toothpaste Swirl on Bristles */}
                <path d="M10 10 Q18 1 26 7 Q33 3 34 10 Z" fill="#34d399" stroke="#059669" strokeWidth="2" />
              </svg>
            </div>
          )}

          {/* Animated Water Splash Wave during Rinse */}
          {rinsing && (
            <div className="animate-rinse-wave pointer-events-none absolute inset-0 z-30 bg-gradient-to-t from-sky-400/75 via-cyan-300/65 to-transparent flex items-center justify-center">
              <span className="text-6xl drop-shadow">💦✨</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Step-Specific Guidance & Action Control */}
      <div className="w-full max-w-lg pb-1 shrink-0 text-center">
        {step === 'paste' && (
          <button
            type="button"
            onClick={handleApplyPaste}
            className="kid-btn w-full flex items-center justify-center gap-3 rounded-3xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 text-emerald-950 font-black text-lg sm:text-2xl py-3 sm:py-4 px-6 border-4 border-teal-500 cursor-pointer"
          >
            <span className="text-2xl sm:text-3xl">🧴</span>
            <span>{tUi('brushPasteBtn', lang)}</span>
          </button>
        )}

        {step === 'brush' && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white/95 border-4 border-cyan-300 px-4 sm:px-5 py-2.5 sm:py-3 shadow-md font-black text-sm sm:text-xl text-cyan-900">
            <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-500 shrink-0" />
            <span>{tUi(brushTipKey, lang)}</span>
          </div>
        )}

        {step === 'rinse' && (
          <button
            type="button"
            disabled={rinsing}
            onClick={handleRinse}
            className="kid-btn w-full flex items-center justify-center gap-3 rounded-3xl bg-gradient-to-r from-sky-400 to-cyan-500 hover:brightness-105 disabled:opacity-70 text-white font-black text-lg sm:text-2xl py-3 sm:py-4 px-6 border-4 border-sky-600 cursor-pointer"
          >
            <span className="text-2xl sm:text-3xl">🥤</span>
            <span>{tUi('brushRinseBtn', lang)}</span>
          </button>
        )}
      </div>
        </>
      ) : (
        <>
          {/* Rotating Mascot Brushing Zone Prompt + Live Timer */}
          <div className="w-full max-w-2xl flex items-center justify-between gap-2 bg-white/95 rounded-2xl px-3 py-1.5 border-2 border-teal-300 shadow-sm shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <MascotSvg
                id={buddy}
                mood={mirrorRunning ? 'cheer' : 'happy'}
                size={42}
                className="w-9 h-9 sm:w-11 sm:h-11 shrink-0"
              />
              <span className="font-black text-sm sm:text-lg text-teal-950 truncate">
                {tUi(mirrorZoneKey, lang)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 rounded-full bg-teal-500 text-white px-3 py-1 font-black text-sm sm:text-base shrink-0">
              <Timer className="w-4 h-4" />
              <span>{formatTimer(mirrorLeft)}</span>
            </div>
          </div>

          {/* Live Mirror Camera + Sparkle Bubbles / Crown Overlay */}
          <div className="relative flex-1 min-h-0 w-full max-w-2xl rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden bg-slate-900 border-4 border-teal-400 shadow-xl">
            <video
              ref={mirrorVideoRef}
              playsInline
              muted
              autoPlay
              className={`absolute inset-0 w-full h-full object-cover -scale-x-100 ${
                mirrorCameraReady ? 'opacity-100' : 'opacity-0'
              }`}
            />

            <canvas
              ref={mirrorCanvasRef}
              data-ar-opacity={arOpacityPct}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Progress ribbon inside mirror top */}
            <div className="pointer-events-none absolute top-0 left-0 right-0 h-2 bg-teal-950/30 z-10">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
                style={{ width: `${mirrorPct}%` }}
              />
            </div>

            {/* Bottom-left privacy pill */}
            <div className="absolute bottom-2 left-2 z-10 pointer-events-none inline-flex items-center gap-1 rounded-full bg-slate-900/70 backdrop-blur-sm border border-emerald-400/50 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-emerald-200 shadow">
              <Lock className="w-3 h-3 text-emerald-300 shrink-0" />
              <span>{tUi('cameraPrivacyBadge', lang)}</span>
            </div>

            {mirrorCameraError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/90 text-white p-3 text-center gap-2">
                <CameraOff className="w-10 h-10 text-amber-400" />
                <p className="font-black text-base sm:text-xl">{tUi('cameraPermissionTitle', lang)}</p>
                <p className="text-xs sm:text-sm font-bold text-slate-200 max-w-xs">
                  {tUi('cameraPermissionHint', lang)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playPop(2);
                    setMirrorRetryKey((k) => k + 1);
                  }}
                  className="kid-btn inline-flex items-center gap-2 rounded-2xl bg-sky-400 text-white font-black px-4 py-2 text-sm border-2 border-sky-500 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{tUi('retryBtn', lang)}</span>
                </button>
              </div>
            )}
          </div>

          {/* Mirror Start / Pause / Reset Controls */}
          <div className="w-full max-w-md flex items-center gap-2 shrink-0 pb-1">
            <button
              type="button"
              onClick={() => {
                playPop(3);
                if (!mirrorRunning && mirrorLeft === mirrorDuration) {
                  speak('brush_mirror_start', false);
                }
                setMirrorRunning((r) => !r);
              }}
              className={`kid-btn flex-1 flex items-center justify-center gap-2 rounded-2xl font-black text-base sm:text-xl py-3 px-4 border-4 cursor-pointer ${
                mirrorRunning
                  ? 'bg-amber-400 border-amber-500 text-amber-950'
                  : 'bg-gradient-to-r from-emerald-400 to-teal-400 border-teal-500 text-emerald-950'
              }`}
            >
              {mirrorRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{tUi(mirrorRunning ? 'pauseTimerBtn' : 'startTimerBtn', lang)}</span>
            </button>

            <button
              type="button"
              onClick={handleResetMirror}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-white border-4 border-slate-300 text-slate-700 font-black text-sm sm:text-base py-3 px-4 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>{tUi('resetTimerBtn', lang)}</span>
            </button>
          </div>
        </>
      )}

      {completed && (
        <RoundCompleteOverlay
          mascot={buddy}
          starsEarned={3}
          title={tUi('brushCompleteTitle', lang)}
          subtitle={tVoice('brush_done', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
