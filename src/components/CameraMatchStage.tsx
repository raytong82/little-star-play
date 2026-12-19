import React, { useEffect, useRef, useState } from 'react';
import { CameraOff, Lock, RefreshCw, SkipForward, SwitchCamera, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import { SimpleLandmark } from '../vision/mediapipeLoader';
import { useArOpacity } from '../storage/arOpacityStore';

export interface FrameMapper {
  toCanvas: (lm: SimpleLandmark) => { x: number; y: number };
  aspect: number;
  width: number;
  height: number;
  mirrored: boolean;
}

interface CameraMatchStageProps {
  totalRounds: number;
  roundIdx: number;
  accentBorderClass: string;
  progressDotActiveClass: string;
  progressDotPendingClass: string;
  promptText: string;
  onReplayPrompt: () => void;
  characterVisual: React.ReactNode;
  modelStatus: 'loading' | 'ready' | 'error';
  onRetryModel?: () => void;
  paused: boolean;
  isMatched: boolean;
  matchProgress: number; // 0 to 1
  detectedBadge: React.ReactNode;
  helperTip?: string | null;
  initialFacingMode?: 'user' | 'environment';
  centerOverlay?: React.ReactNode;
  onSkipRound: () => void;
  onFrame: (
    video: HTMLVideoElement,
    timestampMs: number,
    deltaMs: number,
    ctx: CanvasRenderingContext2D,
    mapper: FrameMapper,
  ) => void;
}

const INFERENCE_INTERVAL_MS = 95;

export const CameraMatchStage: React.FC<CameraMatchStageProps> = ({
  totalRounds,
  roundIdx,
  accentBorderClass,
  progressDotActiveClass,
  progressDotPendingClass,
  promptText,
  onReplayPrompt,
  characterVisual,
  modelStatus,
  onRetryModel,
  paused,
  isMatched,
  matchProgress,
  detectedBadge,
  helperTip,
  initialFacingMode = 'user',
  centerOverlay,
  onSkipRound,
  onFrame,
}) => {
  const { lang } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bufferCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onFrameRef = useRef(onFrame);
  const lastInferenceAtRef = useRef(0);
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
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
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
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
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
  }, [facingMode, cameraRetryKey, paused]);

  // Clear canvas overlay when paused or switching rounds
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (paused) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, [paused, roundIdx]);

  // Throttled ~10 FPS on-device inference loop
  useEffect(() => {
    if (paused || isMatched || !cameraReady || modelStatus !== 'ready') {
      return;
    }

    let rafId = 0;

    const loop = (now: number) => {
      rafId = window.requestAnimationFrame(loop);

      if (now - lastInferenceAtRef.current < INFERENCE_INTERVAL_MS) {
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      const deltaMs =
        lastInferenceAtRef.current > 0
          ? Math.min(now - lastInferenceAtRef.current, 250)
          : INFERENCE_INTERVAL_MS;
      lastInferenceAtRef.current = now;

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

      onFrameRef.current(video, monotonicTs, deltaMs, offCtx, mapper);

      ctx.save();
      ctx.globalAlpha = arOpacityRef.current;
      ctx.drawImage(bufferCanvas, 0, 0);
      ctx.restore();
    };

    lastInferenceAtRef.current = 0;
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [paused, isMatched, cameraReady, modelStatus, facingMode]);

  const pct = Math.round(Math.min(1, Math.max(0, matchProgress)) * 100);
  const showHoldHint = pct > 15 && !isMatched;

  return (
    <div className="flex flex-col items-center h-full w-full max-w-5xl mx-auto px-2.5 sm:px-5 py-1.5 sm:py-3 gap-1.5 sm:gap-2.5 overflow-hidden">
      {/* Compact Single-Row Progress Dots */}
      <div className="w-full flex items-center justify-center gap-1.5 sm:gap-2 shrink-0">
        {Array.from({ length: totalRounds }).map((_, i) => (
          <div
            key={i}
            className={`h-3 sm:h-3.5 rounded-full transition-all ${
              i < roundIdx
                ? 'w-7 sm:w-8 bg-amber-400'
                : i === roundIdx
                  ? `w-9 sm:w-10 ${progressDotActiveClass}`
                  : `w-3 sm:w-3.5 ${progressDotPendingClass}`
            }`}
          />
        ))}
      </div>

      {/* Main Split Stage: Character Prompt + Live Camera */}
      <div className="flex-1 min-h-0 w-full grid grid-cols-1 grid-rows-[minmax(0,0.82fr)_minmax(0,1.18fr)] sm:grid-cols-2 sm:grid-rows-[minmax(0,1fr)] gap-2 sm:gap-4 items-stretch">
        {/* Character Prompt Panel */}
        <div
          className={`flex flex-col items-center justify-between min-h-0 min-w-0 h-full overflow-hidden rounded-[1.5rem] sm:rounded-[2rem] bg-white/95 border-4 ${accentBorderClass} shadow-lg p-2 sm:p-4 gap-1 sm:gap-2`}
        >
          <button
            type="button"
            onClick={() => {
              playPop(2);
              onReplayPrompt();
            }}
            className="shrink-0 max-w-full flex items-center gap-2 bg-sky-50 hover:bg-sky-100 rounded-xl sm:rounded-2xl px-3 py-1 sm:px-4 sm:py-1.5 border-2 border-sky-200 cursor-pointer"
          >
            <span className="text-sm sm:text-xl font-black text-slate-800 leading-tight truncate">
              {promptText}
            </span>
            <Volume2 className="w-4 h-4 sm:w-6 sm:h-6 text-sky-500 shrink-0" />
          </button>

          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            {characterVisual}
          </div>

          {/* Match Hold Progress Meter */}
          <div className="shrink-0 w-full max-w-xs flex flex-col items-center gap-0.5">
            <div className="w-full h-3.5 sm:h-4 rounded-full bg-slate-100 border-2 border-slate-200 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  isMatched
                    ? 'bg-emerald-500'
                    : pct > 0
                      ? 'bg-gradient-to-r from-amber-400 to-emerald-400'
                      : 'bg-transparent'
                }`}
                style={{ width: `${isMatched ? 100 : pct}%` }}
              />
            </div>
            <span className="text-[11px] sm:text-xs font-black text-emerald-700 leading-tight truncate max-w-full min-h-[1rem]">
              {showHoldHint ? tUi('holdStillHint', lang) : helperTip || ''}
            </span>
          </div>
        </div>

        {/* Live Camera Panel */}
        <div
          className={`relative min-h-0 min-w-0 h-full w-full rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden bg-slate-900 border-4 shadow-xl transition-all ${
            isMatched
              ? 'border-emerald-400 ring-4 ring-emerald-300'
              : pct > 15
                ? 'border-amber-400 ring-4 ring-amber-300/70'
                : 'border-sky-300'
          }`}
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
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {centerOverlay && (
            <div
              data-ar-opacity={arOpacityPct}
              style={{ opacity: arOpacityPct / 100 }}
              className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none"
            >
              {centerOverlay}
            </div>
          )}

          {/* Top-left live detection badge */}
          {cameraReady && modelStatus === 'ready' && (
            <div className="absolute top-2 left-2 z-10 pointer-events-none max-w-[58%]">
              {detectedBadge}
            </div>
          )}

          {/* Top-right controls: Flip Camera + Skip Round */}
          <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                playPop(2);
                setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
              }}
              className="kid-btn flex items-center justify-center rounded-xl sm:rounded-2xl bg-white/90 hover:bg-white text-slate-700 border-2 border-slate-200 p-2 cursor-pointer"
              title={tUi('switchCamera', lang)}
              aria-label={tUi('switchCamera', lang)}
            >
              <SwitchCamera className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                playPop(1);
                onSkipRound();
              }}
              className="kid-btn flex items-center gap-1 rounded-xl sm:rounded-2xl bg-white/90 hover:bg-white text-slate-700 border-2 border-slate-200 px-2.5 py-1.5 font-black text-xs sm:text-sm cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{tUi('skipRound', lang)}</span>
            </button>
          </div>

          {/* Bottom-left compact privacy badge */}
          <div className="absolute bottom-2 left-2 z-10 pointer-events-none inline-flex items-center gap-1 rounded-full bg-slate-900/70 backdrop-blur-sm border border-emerald-400/50 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold text-emerald-200 shadow">
            <Lock className="w-3 h-3 text-emerald-300 shrink-0" />
            <span>{tUi('cameraPrivacyBadge', lang)}</span>
          </div>

          {/* Model loading overlay */}
          {cameraReady && modelStatus === 'loading' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-950/60 backdrop-blur-sm text-white p-3 text-center gap-2">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-4 border-sky-200 border-t-amber-400 animate-spin" />
              <p className="font-black text-sm sm:text-lg">{tUi('loadingCameraAi', lang)}</p>
            </div>
          )}

          {/* Model load error overlay */}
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

          {/* Camera unavailable overlay */}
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
    </div>
  );
};
