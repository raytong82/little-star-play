import React, { useEffect, useRef, useState } from 'react';
import { CameraOff, Lock, RefreshCw, SwitchCamera } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import { SimpleLandmark } from '../vision/mediapipeLoader';
import { FrameMapper } from './CameraMatchStage';
import { useIsCompactLandscape } from '../hooks/useWakeLock';
import { useArOpacity } from '../storage/arOpacityStore';

interface FullCameraCanvasStageProps {
  headerLeft: React.ReactNode;
  headerRight?: React.ReactNode;
  accentBorderClass?: string;
  statusBanner?: React.ReactNode;
  edgeGlow?: { left?: boolean; right?: boolean };
  stageOverlay?: React.ReactNode;
  modelStatus: 'loading' | 'ready' | 'error';
  onRetryModel?: () => void;
  paused: boolean;
  initialFacingMode?: 'user' | 'environment';
  highRes?: boolean;
  onDetectFrame?: (
    video: HTMLVideoElement,
    timestampMs: number,
    mapper: FrameMapper,
  ) => void;
  onRenderFrame: (
    deltaMs: number,
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
  ) => void;
  onCanvasPointerDown?: (
    x: number,
    y: number,
    width: number,
    height: number,
    pointerId?: number,
  ) => void;
  onCanvasPointerMove?: (
    x: number,
    y: number,
    width: number,
    height: number,
    pointerId: number,
  ) => void;
  onCanvasPointerUp?: (pointerId: number) => void;
}

const DETECT_INTERVAL_MS = 95;

export const FullCameraCanvasStage: React.FC<FullCameraCanvasStageProps> = ({
  headerLeft,
  headerRight,
  accentBorderClass = 'border-sky-300',
  statusBanner,
  edgeGlow,
  stageOverlay,
  modelStatus,
  onRetryModel,
  paused,
  initialFacingMode = 'user',
  highRes = false,
  onDetectFrame,
  onRenderFrame,
  onCanvasPointerDown,
  onCanvasPointerMove,
  onCanvasPointerUp,
}) => {
  const { lang } = useLanguage();
  const compactLandscape = useIsCompactLandscape();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bufferCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const onDetectRef = useRef(onDetectFrame);
  const onRenderRef = useRef(onRenderFrame);
  const lastDetectAtRef = useRef(0);
  const lastFrameAtRef = useRef(0);
  const lastTimestampRef = useRef(0);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(initialFacingMode);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraRetryKey, setCameraRetryKey] = useState(0);
  const { arOpacityPct } = useArOpacity();
  const arOpacityRef = useRef(arOpacityPct / 100);

  useEffect(() => {
    arOpacityRef.current = arOpacityPct / 100;
  }, [arOpacityPct]);

  useEffect(() => {
    onDetectRef.current = onDetectFrame;
  }, [onDetectFrame]);

  useEffect(() => {
    onRenderRef.current = onRenderFrame;
  }, [onRenderFrame]);

  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (paused) {
      stopStream();
      setCameraReady(false);
      return;
    }

    setCameraReady(false);
    setCameraError(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(true);
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode,
          width: { ideal: highRes ? 1280 : 640 },
          height: { ideal: highRes ? 720 : 480 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          setCameraReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(true);
        }
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [facingMode, cameraRetryKey, highRes, paused]);

  // 60 FPS canvas render loop + throttled ~10 FPS on-device vision detection
  useEffect(() => {
    if (paused) {
      lastFrameAtRef.current = 0;
      return;
    }

    let rafId = 0;

    const loop = (now: number) => {
      rafId = window.requestAnimationFrame(loop);

      const canvas = canvasRef.current;
      const video = videoRef.current;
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

      let bufferCanvas = bufferCanvasRef.current;
      if (!bufferCanvas) {
        bufferCanvas = document.createElement('canvas');
        bufferCanvasRef.current = bufferCanvas;
      }
      if (bufferCanvas.width !== cw || bufferCanvas.height !== ch) {
        bufferCanvas.width = cw;
        bufferCanvas.height = ch;
      }
      const offCtx = bufferCanvas.getContext('2d');
      if (!offCtx) return;
      offCtx.clearRect(0, 0, cw, ch);

      const deltaMs =
        lastFrameAtRef.current > 0 ? Math.min(now - lastFrameAtRef.current, 60) : 16;
      lastFrameAtRef.current = now;

      if (
        cameraReady &&
        modelStatus === 'ready' &&
        onDetectRef.current &&
        video &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0 &&
        now - lastDetectAtRef.current >= DETECT_INTERVAL_MS
      ) {
        lastDetectAtRef.current = now;
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const scale = Math.max(cw / vw, ch / vh);
        const drawnW = vw * scale;
        const drawnH = vh * scale;
        const offsetX = (cw - drawnW) / 2;
        const offsetY = (ch - drawnH) / 2;
        const mirrored = facingMode === 'user';

        const mapper: FrameMapper = {
          toCanvas: (lm: SimpleLandmark) => ({
            x: (mirrored ? 1 - lm.x : lm.x) * drawnW + offsetX,
            y: lm.y * drawnH + offsetY,
          }),
          aspect: vw / vh,
          width: cw,
          height: ch,
          mirrored,
        };

        const monotonicTs = Math.max(Math.round(now), lastTimestampRef.current + 1);
        lastTimestampRef.current = monotonicTs;
        onDetectRef.current(video, monotonicTs, mapper);
      }

      onRenderRef.current(deltaMs, offCtx, cw, ch);

      ctx.save();
      ctx.globalAlpha = arOpacityRef.current;
      ctx.drawImage(bufferCanvas, 0, 0);
      ctx.restore();
    };

    lastDetectAtRef.current = 0;
    lastFrameAtRef.current = 0;
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [paused, cameraReady, modelStatus, facingMode]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(rect.width, 1)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(rect.height, 1)) * canvas.height,
      width: canvas.width,
      height: canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onCanvasPointerDown || paused) return;
    const pt = toCanvasCoords(e);
    if (!pt) return;
    if (onCanvasPointerMove) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    onCanvasPointerDown(pt.x, pt.y, pt.width, pt.height, e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onCanvasPointerMove || paused) return;
    const pt = toCanvasCoords(e);
    if (!pt) return;
    onCanvasPointerMove(pt.x, pt.y, pt.width, pt.height, e.pointerId);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onCanvasPointerUp) return;
    onCanvasPointerUp(e.pointerId);
  };

  const fullscreenAndFlipBtns = (
    <button
      type="button"
      onClick={() => {
        playPop(2);
        setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
      }}
      className="kid-btn flex items-center justify-center rounded-xl sm:rounded-2xl bg-white/90 hover:bg-white text-slate-700 border-2 border-slate-200 p-1.5 sm:p-2 cursor-pointer shrink-0"
      title={tUi('switchCamera', lang)}
      aria-label={tUi('switchCamera', lang)}
    >
      <SwitchCamera className="w-4 h-4 sm:w-5 sm:h-5" />
    </button>
  );

  return (
    <div
      className={
        compactLandscape
          ? 'flex flex-col h-full w-full p-0 gap-0 overflow-hidden'
          : 'flex flex-col items-center h-full w-full max-w-5xl mx-auto px-2 sm:px-5 py-1.5 sm:py-2.5 gap-1.5 overflow-hidden'
      }
    >
      {/* Slim Top HUD (Portrait / Desktop) */}
      {!compactLandscape && (
        <div className="w-full flex flex-wrap items-center justify-between gap-1.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">{headerLeft}</div>
          {headerRight && (
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">{headerRight}</div>
          )}
        </div>
      )}

      {/* Main Full AR Camera + Canvas Stage */}
      <div
        className={
          compactLandscape
            ? 'relative flex-1 min-h-0 w-full h-full overflow-hidden bg-slate-900'
            : `relative flex-1 min-h-0 w-full rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden bg-slate-900 border-4 shadow-xl transition-all ${accentBorderClass}`
        }
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 w-full h-full object-cover ${
            facingMode === 'user' ? '-scale-x-100' : ''
          } ${cameraReady ? 'opacity-100' : 'opacity-0'}`}
        />

        <canvas
          ref={canvasRef}
          data-ar-opacity={arOpacityPct}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`absolute inset-0 w-full h-full touch-none ${
            onCanvasPointerDown || onCanvasPointerMove ? 'cursor-pointer' : 'pointer-events-none'
          }`}
        />

        {/* Edge Detection Glow (2P Left Blue / Right Pink feedback) */}
        {edgeGlow?.left && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-2.5 z-10 bg-gradient-to-r from-sky-400/75 to-transparent"
          />
        )}
        {edgeGlow?.right && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-2.5 z-10 bg-gradient-to-l from-pink-400/75 to-transparent"
          />
        )}

        {stageOverlay}

        {/* Compact Landscape Floating Controls */}
        {compactLandscape && (
          <>
            <div className="absolute top-1.5 left-2 z-10 max-w-[40vw] flex items-center gap-1">
              {headerLeft}
            </div>
            <div className="absolute top-1.5 right-2 z-10 flex items-center gap-1">
              {headerRight}
              {fullscreenAndFlipBtns}
            </div>
          </>
        )}

        {/* Status Banner */}
        {statusBanner && (
          <div
            className={
              compactLandscape
                ? 'absolute bottom-7 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[85%]'
                : 'absolute top-2.5 left-2.5 z-10 pointer-events-none max-w-[75%]'
            }
          >
            {statusBanner}
          </div>
        )}

        {/* Non-compact Top-right Fullscreen + Flip Camera */}
        {!compactLandscape && (
          <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
            {fullscreenAndFlipBtns}
          </div>
        )}

        {/* Bottom-left Compact Privacy Badge */}
        <div className="absolute bottom-2 left-2 z-10 pointer-events-none inline-flex items-center gap-1 rounded-full bg-slate-900/70 backdrop-blur-sm border border-emerald-400/50 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-emerald-200 shadow">
          <Lock className="w-3 h-3 text-emerald-300 shrink-0" />
          <span>{tUi('cameraPrivacyBadge', lang)}</span>
        </div>

        {/* Model Loading Overlay */}
        {cameraReady && modelStatus === 'loading' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-950/60 backdrop-blur-sm text-white p-3 text-center gap-2">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-4 border-sky-200 border-t-amber-400 animate-spin" />
            <p className="font-black text-sm sm:text-lg">{tUi('loadingCameraAi', lang)}</p>
          </div>
        )}

        {/* Model Error Overlay */}
        {cameraReady && modelStatus === 'error' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/85 text-white p-3 text-center gap-2">
            <p className="font-black text-sm sm:text-lg max-w-xs">{tUi('modelLoadError', lang)}</p>
            {onRetryModel && (
              <button
                type="button"
                onClick={() => {
                  playPop(2);
                  onRetryModel();
                }}
                className="kid-btn inline-flex items-center gap-2 rounded-2xl bg-amber-400 text-amber-950 font-black px-4 py-2 text-sm border-2 border-amber-500 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{tUi('retryBtn', lang)}</span>
              </button>
            )}
          </div>
        )}

        {/* Camera Permission Fallback */}
        {cameraError && (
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
                setCameraRetryKey((k) => k + 1);
              }}
              className="kid-btn inline-flex items-center gap-2 rounded-2xl bg-sky-400 text-white font-black px-4 py-2 text-sm border-2 border-sky-500 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{tUi('retryBtn', lang)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
