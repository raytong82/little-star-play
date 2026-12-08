import React, { useEffect, useRef, useState } from 'react';
import { CameraOff, Lock, RefreshCw, SwitchCamera } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import { SimpleLandmark } from '../vision/mediapipeLoader';
import { FrameMapper } from './CameraMatchStage';

interface FullCameraCanvasStageProps {
  headerLeft: React.ReactNode;
  headerRight?: React.ReactNode;
  accentBorderClass?: string;
  statusBanner?: React.ReactNode;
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
  onCanvasPointerDown?: (x: number, y: number, width: number, height: number) => void;
}

const DETECT_INTERVAL_MS = 95;

export const FullCameraCanvasStage: React.FC<FullCameraCanvasStageProps> = ({
  headerLeft,
  headerRight,
  accentBorderClass = 'border-sky-300',
  statusBanner,
  modelStatus,
  onRetryModel,
  paused,
  initialFacingMode = 'user',
  highRes = false,
  onDetectFrame,
  onRenderFrame,
  onCanvasPointerDown,
}) => {
  const { lang } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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
    };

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
  }, [facingMode, cameraRetryKey, highRes]);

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

      onRenderRef.current(deltaMs, ctx, cw, ch);
    };

    lastDetectAtRef.current = 0;
    lastFrameAtRef.current = 0;
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [paused, cameraReady, modelStatus, facingMode]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onCanvasPointerDown || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * canvas.width;
    const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * canvas.height;
    onCanvasPointerDown(x, y, canvas.width, canvas.height);
  };

  return (
    <div className="flex flex-col items-center h-full w-full max-w-5xl mx-auto px-2 sm:px-5 py-1.5 sm:py-2.5 gap-1.5 overflow-hidden">
      {/* Slim Top HUD */}
      <div className="w-full flex flex-wrap items-center justify-between gap-1.5 sm:gap-3 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">{headerLeft}</div>
        {headerRight && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">{headerRight}</div>
        )}
      </div>

      {/* Main Full AR Camera + Canvas Stage */}
      <div
        className={`relative flex-1 min-h-0 w-full rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden bg-slate-900 border-4 shadow-xl transition-all ${accentBorderClass}`}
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
          onPointerDown={handlePointerDown}
          className={`absolute inset-0 w-full h-full touch-none ${
            onCanvasPointerDown ? 'cursor-pointer' : 'pointer-events-none'
          }`}
        />

        {/* Top-left Status Banner */}
        {statusBanner && (
          <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none max-w-[75%]">
            {statusBanner}
          </div>
        )}

        {/* Top-right Flip Camera Button */}
        <button
          type="button"
          onClick={() => {
            playPop(2);
            setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
          }}
          className="kid-btn absolute top-2.5 right-2.5 z-10 flex items-center justify-center rounded-xl sm:rounded-2xl bg-white/90 hover:bg-white text-slate-700 border-2 border-slate-200 p-2 cursor-pointer"
          title={tUi('switchCamera', lang)}
          aria-label={tUi('switchCamera', lang)}
        >
          <SwitchCamera className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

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
