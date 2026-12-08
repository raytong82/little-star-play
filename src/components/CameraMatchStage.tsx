import React, { useEffect, useRef, useState } from 'react';
import { CameraOff, Lock, RefreshCw, SkipForward, SwitchCamera, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import { SimpleLandmark } from '../vision/mediapipeLoader';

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
  onSkipRound,
  onFrame,
}) => {
  const { lang } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onFrameRef = useRef(onFrame);
  const lastInferenceAtRef = useRef(0);
  const lastTimestampRef = useRef(0);

  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraRetryKey, setCameraRetryKey] = useState(0);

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
  }, [facingMode, cameraRetryKey]);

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

      onFrameRef.current(video, monotonicTs, deltaMs, ctx, mapper);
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
    <div className="flex flex-col items-center justify-between h-full w-full max-w-5xl mx-auto px-3 sm:px-6 py-2 sm:py-4 gap-2 sm:gap-3">
      {/* Progress Dots + On-device Privacy Badge */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {Array.from({ length: totalRounds }).map((_, i) => (
            <div
              key={i}
              className={`h-3.5 rounded-full transition-all ${
                i < roundIdx
                  ? 'w-8 bg-amber-400'
                  : i === roundIdx
                    ? `w-10 ${progressDotActiveClass}`
                    : `w-3.5 ${progressDotPendingClass}`
              }`}
            />
          ))}
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border-2 border-emerald-300 px-3 py-1 text-xs sm:text-sm font-extrabold text-emerald-800 shadow-sm">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{tUi('cameraPrivacyBadge', lang)}</span>
        </div>
      </div>

      {/* Main Split Stage: Character Prompt + Live Camera */}
      <div className="flex-1 min-h-0 w-full grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5 items-stretch">
        {/* Character Prompt Panel */}
        <div
          className={`flex flex-col items-center justify-between rounded-[2rem] bg-white/95 border-4 ${accentBorderClass} shadow-lg p-3 sm:p-5`}
        >
          <button
            type="button"
            onClick={() => {
              playPop(2);
              onReplayPrompt();
            }}
            className="flex items-center gap-2.5 bg-sky-50 hover:bg-sky-100 rounded-2xl px-4 py-2 border-2 border-sky-200 cursor-pointer"
          >
            <span className="text-lg sm:text-2xl font-black text-slate-800">{promptText}</span>
            <Volume2 className="w-6 h-6 text-sky-500 shrink-0" />
          </button>

          <div className="flex-1 flex items-center justify-center my-1 min-h-0">
            {characterVisual}
          </div>

          {/* Match Hold Progress Meter */}
          <div className="w-full max-w-xs flex flex-col items-center gap-1">
            <div className="w-full h-5 rounded-full bg-slate-100 border-2 border-slate-200 overflow-hidden p-0.5">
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
            <span className="text-xs sm:text-sm font-black text-emerald-700 min-h-[1.25rem]">
              {showHoldHint ? tUi('holdStillHint', lang) : helperTip || ''}
            </span>
          </div>
        </div>

        {/* Live Camera Panel */}
        <div
          className={`relative rounded-[2rem] overflow-hidden bg-slate-900 border-4 shadow-xl min-h-[220px] transition-all ${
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
            className={`w-full h-full object-cover ${
              facingMode === 'user' ? '-scale-x-100' : ''
            } ${cameraReady ? 'opacity-100' : 'opacity-0'}`}
          />

          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Top-left live detection badge */}
          {cameraReady && modelStatus === 'ready' && (
            <div className="absolute top-3 left-3 z-10 pointer-events-none">
              {detectedBadge}
            </div>
          )}

          {/* Top-right controls: Flip Camera + Skip Round */}
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playPop(2);
                setFacingMode((m) => (m === 'user' ? 'environment' : 'user'));
              }}
              className="kid-btn flex items-center justify-center rounded-2xl bg-white/90 hover:bg-white text-slate-700 border-2 border-slate-200 p-2.5 cursor-pointer"
              title={tUi('switchCamera', lang)}
              aria-label={tUi('switchCamera', lang)}
            >
              <SwitchCamera className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>

            <button
              type="button"
              onClick={() => {
                playPop(1);
                onSkipRound();
              }}
              className="kid-btn flex items-center gap-1 rounded-2xl bg-white/90 hover:bg-white text-slate-700 border-2 border-slate-200 px-3 py-2 font-black text-xs sm:text-sm cursor-pointer"
            >
              <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{tUi('skipRound', lang)}</span>
            </button>
          </div>

          {/* Model loading overlay */}
          {cameraReady && modelStatus === 'loading' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-950/60 backdrop-blur-sm text-white p-4 text-center gap-3">
              <div className="w-12 h-12 rounded-full border-4 border-sky-200 border-t-amber-400 animate-spin" />
              <p className="font-black text-base sm:text-lg">{tUi('loadingCameraAi', lang)}</p>
            </div>
          )}

          {/* Model load error overlay */}
          {cameraReady && modelStatus === 'error' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/85 text-white p-5 text-center gap-3">
              <p className="font-black text-base sm:text-lg max-w-xs">{tUi('modelLoadError', lang)}</p>
              {onRetryModel && (
                <button
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onRetryModel();
                  }}
                  className="kid-btn inline-flex items-center gap-2 rounded-2xl bg-amber-400 text-amber-950 font-black px-5 py-2.5 border-2 border-amber-500 cursor-pointer"
                >
                  <RefreshCw className="w-5 h-5" />
                  <span>{tUi('retryBtn', lang)}</span>
                </button>
              )}
            </div>
          )}

          {/* Camera unavailable overlay */}
          {cameraError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/90 text-white p-5 text-center gap-3">
              <CameraOff className="w-12 h-12 text-amber-400" />
              <p className="font-black text-lg sm:text-xl">{tUi('cameraPermissionTitle', lang)}</p>
              <p className="text-sm font-bold text-slate-200 max-w-xs">
                {tUi('cameraPermissionHint', lang)}
              </p>
              <button
                type="button"
                onClick={() => {
                  playPop(2);
                  setCameraRetryKey((k) => k + 1);
                }}
                className="kid-btn inline-flex items-center gap-2 rounded-2xl bg-sky-400 text-white font-black px-5 py-2.5 border-2 border-sky-500 cursor-pointer"
              >
                <RefreshCw className="w-5 h-5" />
                <span>{tUi('retryBtn', lang)}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
