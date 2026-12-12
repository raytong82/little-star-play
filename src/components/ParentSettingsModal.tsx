import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  Eye,
  Hammer,
  ImagePlus,
  LayoutGrid,
  Mic,
  Minus,
  Music,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import {
  MAX_BUBBLE_DURATION_SECONDS,
  MAX_MEMORY_PAIRS,
  MAX_MEMORY_PREVIEW_SECONDS,
  MAX_SPOT_DIFF_SECONDS,
  MAX_WHACK_SHOW_SECONDS,
  MIN_BUBBLE_DURATION_SECONDS,
  MIN_MEMORY_PAIRS,
  MIN_MEMORY_PREVIEW_SECONDS,
  MIN_SPOT_DIFF_SECONDS,
  MIN_WHACK_SHOW_SECONDS,
} from '../storage/progressStore';
import {
  AR_OPACITY_PRESETS,
  MAX_AR_OPACITY_PCT,
  MIN_AR_OPACITY_PCT,
} from '../storage/arOpacityStore';
import { SessionSoundCard } from '../storage/sessionSoundCards';
import { ConfirmDialog } from './ConfirmDialog';
import { playPop, playShutter } from '../audio/sfx';

interface ParentSettingsModalProps {
  open: boolean;
  arOpacityPct: number;
  bubbleDurationSeconds: number;
  memoryPairs: number;
  memoryPreviewSeconds: number;
  whackShowSeconds: number;
  spotDiffSeconds: number;
  soundCards: SessionSoundCard[];
  onChangeArOpacityPct: (pct: number) => void;
  onChangeBubbleDuration: (seconds: number) => void;
  onChangeMemoryPairs: (pairs: number) => void;
  onChangeMemoryPreviewSeconds: (seconds: number) => void;
  onChangeWhackShowSeconds: (seconds: number) => void;
  onChangeSpotDiffSeconds: (seconds: number) => void;
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onDeleteSoundCard: (id: string) => void;
  onOpenVoiceStudio: () => void;
  onOpenSingVoiceStudio?: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const BUBBLE_DURATION_PRESETS = [10, 20, 30, 45, 60];
const MEMORY_PAIR_PRESETS = [2, 3, 4, 5, 6];
const MEMORY_PREVIEW_PRESETS = [0, 3, 5, 8, 10];
const WHACK_SHOW_PRESETS = [1.5, 2, 3, 4, 5];
const SPOT_DIFF_PRESETS = [15, 30, 45, 60, 90];

export const ParentSettingsModal: React.FC<ParentSettingsModalProps> = ({
  open,
  arOpacityPct,
  bubbleDurationSeconds,
  memoryPairs,
  memoryPreviewSeconds,
  whackShowSeconds,
  spotDiffSeconds,
  soundCards,
  onChangeArOpacityPct,
  onChangeBubbleDuration,
  onChangeMemoryPairs,
  onChangeMemoryPreviewSeconds,
  onChangeWhackShowSeconds,
  onChangeSpotDiffSeconds,
  onAddSoundCard,
  onDeleteSoundCard,
  onOpenVoiceStudio,
  onOpenSingVoiceStudio,
  onResetProgress,
  onClose,
}) => {
  const { lang } = useLanguage();
  const [resetMessage, setResetMessage] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [pendingDeleteCardId, setPendingDeleteCardId] = useState<string | null>(null);

  // Sound card upload form state
  const [cardLabel, setCardLabel] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'saving' | 'added' | 'error'>('idle');
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);

  // Inline camera state for capturing a sound card photo
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState(false);
  const [cameraFlash, setCameraFlash] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const deviceCameraInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPreviewPlayingId(null);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [imageFile]);

  useEffect(() => {
    if (!open) {
      stopPreviewAudio();
      stopCamera();
      setCameraOpen(false);
      setUploadStatus('idle');
      setConfirmResetOpen(false);
      setPendingDeleteCardId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !cameraOpen) {
      stopCamera();
      return;
    }

    setCameraError(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(true);
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: cameraFacing },
          width: { ideal: 640 },
          height: { ideal: 640 },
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
        }
      })
      .catch(() => {
        if (!cancelled) setCameraError(true);
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, cameraOpen, cameraFacing]);

  useEffect(() => {
    return () => {
      stopPreviewAudio();
      stopCamera();
    };
  }, []);

  if (!open) return null;

  const handleSnapCameraPhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    playShutter();
    setCameraFlash(true);
    window.setTimeout(() => setCameraFlash(false), 180);

    const size = 640;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;

    if (cameraFacing === 'user') {
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, size, size);

    const finishWithFile = (file: File) => {
      setImageFile(file);
      if (imageInputRef.current) imageInputRef.current.value = '';
      if (deviceCameraInputRef.current) deviceCameraInputRef.current.value = '';
      stopCamera();
      setCameraOpen(false);
      setUploadStatus('idle');
    };

    const fileName = `camera_${Date.now()}.jpg`;
    canvas.toBlob(
      (blob) => {
        if (blob) {
          finishWithFile(new File([blob], fileName, { type: 'image/jpeg' }));
          return;
        }
        // Fallback if toBlob returns null
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const commaIdx = dataUrl.indexOf(',');
        const binary = window.atob(dataUrl.slice(commaIdx + 1));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        finishWithFile(new File([bytes], fileName, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.85,
    );
  };

  const handleUploadSubmit = async () => {
    if (!imageFile || !audioFile) {
      setUploadStatus('error');
      return;
    }
    setUploadStatus('saving');
    try {
      await onAddSoundCard(imageFile, audioFile, cardLabel);
      playPop(3);
      setCardLabel('');
      setImageFile(null);
      setAudioFile(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      if (deviceCameraInputRef.current) deviceCameraInputRef.current.value = '';
      if (audioInputRef.current) audioInputRef.current.value = '';
      setUploadStatus('added');
      window.setTimeout(() => {
        setUploadStatus((curr) => (curr === 'added' ? 'idle' : curr));
      }, 2000);
    } catch {
      setUploadStatus('error');
    }
  };

  const handleTogglePreview = (card: SessionSoundCard) => {
    if (previewPlayingId === card.id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    const audio = new Audio(card.audioUrl);
    previewAudioRef.current = audio;
    setPreviewPlayingId(card.id);
    const done = () => {
      if (previewAudioRef.current === audio) {
        previewAudioRef.current = null;
      }
      setPreviewPlayingId((curr) => (curr === card.id ? null : curr));
    };
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
  };

  const handleDeleteCard = (id: string) => {
    if (previewPlayingId === id) {
      stopPreviewAudio();
    }
    playPop(0);
    onDeleteSoundCard(id);
  };

  const buildDate = new Date(__APP_BUILD_TIME__);
  const formattedBuildTime = Number.isNaN(buildDate.getTime())
    ? __APP_BUILD_TIME__
    : buildDate.toLocaleString(lang === 'yue' ? 'zh-HK' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-md max-h-[90dvh] overflow-y-auto touch-pan-y rounded-3xl bg-white border-4 border-slate-200 shadow-2xl p-5 sm:p-6 text-center">
        <h3 className="text-xl font-black text-slate-800 mb-1.5">
          {tUi('parentSettings', lang)}
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 mb-2">{tUi('privacyNote', lang)}</p>

        <div
          data-testid="build-deploy-time"
          className="mb-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-[11px] sm:text-xs font-bold text-slate-600"
        >
          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            {tUi('buildDeployLabel', lang)}: {formattedBuildTime}
            {__APP_BUILD_COMMIT__ ? ` (${__APP_BUILD_COMMIT__})` : ''}
          </span>
        </div>

        {/* 1. AR Object Visibility / Opacity Setting */}
        <div
          data-testid="ar-opacity-setting"
          className="mb-4 rounded-2xl bg-sky-50 border-2 border-sky-200 p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-sky-900 font-black text-sm sm:text-base">
              <Sparkles className="w-5 h-5 text-sky-500 shrink-0" />
              <span>{tUi('arOpacitySetting', lang)}</span>
            </div>
            <div
              className="flex items-center gap-1 rounded-xl bg-slate-800/80 px-2.5 py-1 border border-sky-300"
              aria-hidden="true"
            >
              <span
                data-testid="ar-opacity-preview"
                className="text-base sm:text-lg leading-none"
                style={{ opacity: arOpacityPct / 100 }}
              >
                🦋 🎈 ⭐
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {AR_OPACITY_PRESETS.map((pct) => {
              const active = arOpacityPct === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  data-testid={`ar-opacity-preset-${pct}`}
                  onClick={() => {
                    playPop(2);
                    onChangeArOpacityPct(pct);
                  }}
                  className={`rounded-xl py-2 font-black text-xs sm:text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white border-sky-600 shadow'
                      : 'bg-white text-sky-800 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  {pct}%
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-sky-200 px-3 py-2">
            <button
              type="button"
              data-testid="ar-opacity-minus"
              disabled={arOpacityPct <= MIN_AR_OPACITY_PCT}
              onClick={() => {
                playPop(1);
                onChangeArOpacityPct(arOpacityPct - 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease AR object opacity by 5%"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span
              data-testid="ar-opacity-value"
              className="font-black text-lg text-sky-950"
            >
              {arOpacityPct}%
            </span>

            <button
              type="button"
              data-testid="ar-opacity-plus"
              disabled={arOpacityPct >= MAX_AR_OPACITY_PCT}
              onClick={() => {
                playPop(3);
                onChangeArOpacityPct(arOpacityPct + 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase AR object opacity by 5%"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-sky-800/80 font-semibold mt-2">
            {tUi('arOpacityNote', lang)}
          </p>
        </div>

        {/* 2. Per-session Bubble Game Countdown Setting */}
        <div className="mb-4 rounded-2xl bg-purple-50 border-2 border-purple-200 p-4 text-left">
          <div className="flex items-center gap-2 text-purple-900 font-black text-sm sm:text-base mb-2.5">
            <Timer className="w-5 h-5 text-purple-500 shrink-0" />
            <span>{tUi('bubbleTimerSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {BUBBLE_DURATION_PRESETS.map((sec) => {
              const active = bubbleDurationSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeBubbleDuration(sec);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-purple-500 text-white border-purple-600 shadow'
                      : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-100'
                  }`}
                >
                  {sec}
                  {tUi('secondsShort', lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-purple-200 px-3 py-2">
            <button
              type="button"
              disabled={bubbleDurationSeconds <= MIN_BUBBLE_DURATION_SECONDS}
              onClick={() => {
                playPop(1);
                onChangeBubbleDuration(bubbleDurationSeconds - 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-purple-100 hover:bg-purple-200 disabled:opacity-40 text-purple-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease countdown by 5 seconds"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-lg text-purple-950">
              {bubbleDurationSeconds}
              {tUi('secondsShort', lang)}
            </span>

            <button
              type="button"
              disabled={bubbleDurationSeconds >= MAX_BUBBLE_DURATION_SECONDS}
              onClick={() => {
                playPop(3);
                onChangeBubbleDuration(bubbleDurationSeconds + 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-purple-100 hover:bg-purple-200 disabled:opacity-40 text-purple-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase countdown by 5 seconds"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-purple-700/80 font-semibold mt-2">
            {tUi('bubbleTimerNote', lang)}
          </p>
        </div>

        {/* 2. Memory Match Pairs Setting */}
        <div className="mb-4 rounded-2xl bg-indigo-50 border-2 border-indigo-200 p-4 text-left">
          <div className="flex items-center gap-2 text-indigo-900 font-black text-sm sm:text-base mb-2.5">
            <LayoutGrid className="w-5 h-5 text-indigo-500 shrink-0" />
            <span>{tUi('memoryPairsSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {MEMORY_PAIR_PRESETS.map((pairs) => {
              const active = memoryPairs === pairs;
              return (
                <button
                  key={pairs}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeMemoryPairs(pairs);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-500 text-white border-indigo-600 shadow'
                      : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  {pairs}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-indigo-200 px-3 py-2">
            <button
              type="button"
              disabled={memoryPairs <= MIN_MEMORY_PAIRS}
              onClick={() => {
                playPop(1);
                onChangeMemoryPairs(memoryPairs - 1);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease memory pairs"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-base sm:text-lg text-indigo-950">
              {memoryPairs} {tUi('pairsUnit', lang)} ({memoryPairs * 2} {tUi('cardsUnit', lang)})
            </span>

            <button
              type="button"
              disabled={memoryPairs >= MAX_MEMORY_PAIRS}
              onClick={() => {
                playPop(3);
                onChangeMemoryPairs(memoryPairs + 1);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase memory pairs"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-indigo-700/80 font-semibold mt-2">
            {tUi('memoryPairsNote', lang)}
          </p>

          {/* Initial Card Preview Time */}
          <div className="mt-4 pt-4 border-t border-indigo-200">
            <div className="flex items-center gap-2 text-indigo-900 font-black text-sm sm:text-base mb-2.5">
              <Eye className="w-5 h-5 text-indigo-500 shrink-0" />
              <span>{tUi('memoryPreviewSetting', lang)}</span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 mb-3">
              {MEMORY_PREVIEW_PRESETS.map((sec) => {
                const active = memoryPreviewSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      playPop(2);
                      onChangeMemoryPreviewSeconds(sec);
                    }}
                    className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-indigo-500 text-white border-indigo-600 shadow'
                        : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    {sec}
                    {tUi('secondsShort', lang)}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-indigo-200 px-3 py-2">
              <button
                type="button"
                disabled={memoryPreviewSeconds <= MIN_MEMORY_PREVIEW_SECONDS}
                onClick={() => {
                  playPop(1);
                  onChangeMemoryPreviewSeconds(memoryPreviewSeconds - 1);
                }}
                className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
                aria-label="Decrease initial card preview seconds"
              >
                <Minus className="w-5 h-5" />
              </button>

              <span className="font-black text-base sm:text-lg text-indigo-950">
                {memoryPreviewSeconds === 0
                  ? `0${tUi('secondsShort', lang)} (${tUi('previewOff', lang)})`
                  : `${memoryPreviewSeconds}${tUi('secondsShort', lang)}`}
              </span>

              <button
                type="button"
                disabled={memoryPreviewSeconds >= MAX_MEMORY_PREVIEW_SECONDS}
                onClick={() => {
                  playPop(3);
                  onChangeMemoryPreviewSeconds(memoryPreviewSeconds + 1);
                }}
                className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
                aria-label="Increase initial card preview seconds"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-indigo-700/80 font-semibold mt-2">
              {tUi('memoryPreviewNote', lang)}
            </p>
          </div>
        </div>

        {/* 3. Whack-a-Mole Show Duration Setting */}
        <div className="mb-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 text-left">
          <div className="flex items-center gap-2 text-emerald-900 font-black text-sm sm:text-base mb-2.5">
            <Hammer className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{tUi('whackShowTimeSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {WHACK_SHOW_PRESETS.map((sec) => {
              const active = whackShowSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeWhackShowSeconds(sec);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow'
                      : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  {sec}
                  {tUi('secondsShort', lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-emerald-200 px-3 py-2">
            <button
              type="button"
              disabled={whackShowSeconds <= MIN_WHACK_SHOW_SECONDS}
              onClick={() => {
                playPop(1);
                onChangeWhackShowSeconds(whackShowSeconds - 0.5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease mole show time by 0.5 seconds"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-base sm:text-lg text-emerald-950">
              {whackShowSeconds}
              {tUi('secondsShort', lang)}
            </span>

            <button
              type="button"
              disabled={whackShowSeconds >= MAX_WHACK_SHOW_SECONDS}
              onClick={() => {
                playPop(3);
                onChangeWhackShowSeconds(whackShowSeconds + 0.5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase mole show time by 0.5 seconds"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-emerald-800/80 font-semibold mt-2">
            {tUi('whackShowTimeNote', lang)}
          </p>
        </div>

        {/* 4. Spot the Difference Countdown Setting */}
        <div className="mb-4 rounded-2xl bg-amber-50 border-2 border-amber-200 p-4 text-left">
          <div className="flex items-center gap-2 text-amber-900 font-black text-sm sm:text-base mb-2.5">
            <Search className="w-5 h-5 text-amber-600 shrink-0" />
            <span>{tUi('spotDiffTimerSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {SPOT_DIFF_PRESETS.map((sec) => {
              const active = spotDiffSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeSpotDiffSeconds(sec);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-white border-amber-600 shadow'
                      : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  {sec}
                  {tUi('secondsShort', lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-amber-200 px-3 py-2">
            <button
              type="button"
              disabled={spotDiffSeconds <= MIN_SPOT_DIFF_SECONDS}
              onClick={() => {
                playPop(1);
                onChangeSpotDiffSeconds(spotDiffSeconds - 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease spot diff countdown by 5 seconds"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-base sm:text-lg text-amber-950">
              {spotDiffSeconds}
              {tUi('secondsShort', lang)}
            </span>

            <button
              type="button"
              disabled={spotDiffSeconds >= MAX_SPOT_DIFF_SECONDS}
              onClick={() => {
                playPop(3);
                onChangeSpotDiffSeconds(spotDiffSeconds + 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase spot diff countdown by 5 seconds"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-amber-800/80 font-semibold mt-2">
            {tUi('spotDiffTimerNote', lang)}
          </p>
        </div>

        {/* 5. Speech Game Custom Voice Studio */}
        <div
          data-testid="voice-studio-settings-card"
          className="mb-4 rounded-2xl bg-teal-50 border-2 border-teal-200 p-4 text-left"
        >
          <div className="flex items-center gap-2 text-teal-900 font-black text-sm sm:text-base mb-1.5">
            <Mic className="w-5 h-5 text-teal-600 shrink-0" />
            <span>{tUi('voiceStudioSettingsTitle', lang)}</span>
          </div>
          <p className="text-xs text-teal-800/90 font-semibold mb-3">
            {tUi('voiceStudioSettingsDesc', lang)}
          </p>
          <button
            type="button"
            data-testid="open-voice-studio-btn"
            onClick={() => {
              playPop(2);
              onOpenVoiceStudio();
            }}
            className="kid-btn w-full flex items-center justify-center gap-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-sm py-2.5 border-2 border-teal-600 cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            <span>{tUi('voiceStudioOpenBtn', lang)}</span>
          </button>
        </div>

        {/* 5b. Sing-Along Custom Voice Studio */}
        {onOpenSingVoiceStudio && (
          <div
            data-testid="sing-voice-studio-settings-card"
            className="mb-4 rounded-2xl bg-pink-50 border-2 border-pink-200 p-4 text-left"
          >
            <div className="flex items-center gap-2 text-pink-900 font-black text-sm sm:text-base mb-1.5">
              <Music className="w-5 h-5 text-pink-600 shrink-0" />
              <span>{tUi('singVoiceStudioSettingsTitle', lang)}</span>
            </div>
            <p className="text-xs text-pink-800/90 font-semibold mb-3">
              {tUi('singVoiceStudioSettingsDesc', lang)}
            </p>
            <button
              type="button"
              data-testid="open-sing-voice-studio-btn"
              onClick={() => {
                playPop(2);
                onOpenSingVoiceStudio();
              }}
              className="kid-btn w-full flex items-center justify-center gap-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm py-2.5 border-2 border-pink-600 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>{tUi('singVoiceStudioOpenBtn', lang)}</span>
            </button>
          </div>
        )}

        {/* 6. Custom Sound Cards (Session Only, Private) */}
        <div className="mb-5 rounded-2xl bg-rose-50 border-2 border-rose-200 p-4 text-left">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 text-rose-900 font-black text-sm sm:text-base">
              <Music className="w-5 h-5 text-rose-500 shrink-0" />
              <span>{tUi('soundCardsSetting', lang)}</span>
            </div>
          </div>
          <p className="text-xs text-rose-700/90 font-semibold mb-3">
            🔒 {tUi('soundCardsPrivacyNote', lang)}
          </p>

          <input
            type="text"
            value={cardLabel}
            onChange={(e) => setCardLabel(e.target.value)}
            placeholder={tUi('soundCardNamePlaceholder', lang)}
            maxLength={32}
            className="w-full rounded-xl bg-white border-2 border-rose-200 px-3 py-2 text-sm font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-rose-400 mb-2.5"
          />

          {/* Camera capture mode OR Photo + Sound pickers */}
          {cameraOpen ? (
            <div className="mb-2.5 rounded-2xl bg-white border-2 border-rose-300 p-3 text-center">
              {!cameraError ? (
                <>
                  <div className="relative mx-auto w-full max-w-[240px] aspect-square rounded-2xl overflow-hidden bg-slate-900 border-4 border-rose-200 mb-3">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${
                        cameraFacing === 'user' ? 'scale-x-[-1]' : ''
                      }`}
                    />
                    {cameraFlash && <div className="absolute inset-0 bg-white/90" />}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playPop(1);
                        setCameraFacing((curr) =>
                          curr === 'environment' ? 'user' : 'environment',
                        );
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs py-2.5 px-2 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tUi('switchCamera', lang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSnapCameraPhoto}
                      className="kid-btn flex items-center justify-center gap-1 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-black text-xs sm:text-sm py-2.5 px-2 border-2 border-pink-600 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>{tUi('takePhoto', lang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playPop(0);
                        stopCamera();
                        setCameraOpen(false);
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs py-2.5 px-2 cursor-pointer"
                    >
                      <X className="w-4 h-4 shrink-0" />
                      <span>{tUi('cancel', lang)}</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2.5 py-2">
                  <p className="text-xs font-bold text-slate-600">
                    {tUi('cameraCardFallback', lang)}
                  </p>
                  <div className="flex items-center gap-2 w-full">
                    <label className="kid-btn flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-black text-xs py-2.5 px-3 border-2 border-pink-600 cursor-pointer">
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>{tUi('useDeviceCamera', lang)}</span>
                      <input
                        ref={deviceCameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          if (file) {
                            setImageFile(file);
                            setCameraOpen(false);
                            setUploadStatus('idle');
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        playPop(0);
                        setCameraOpen(false);
                      }}
                      className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs py-2.5 px-3 cursor-pointer"
                    >
                      {tUi('cancel', lang)}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {imagePreviewUrl && (
                <div className="flex items-center justify-between gap-2 bg-white rounded-xl border-2 border-rose-200 p-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={imagePreviewUrl}
                      alt="Selected card preview"
                      className="w-12 h-12 rounded-lg object-cover border border-rose-200 shrink-0"
                    />
                    <span className="text-xs font-black text-rose-950 truncate">
                      {imageFile?.name.startsWith('camera_')
                        ? tUi('cameraPhotoCaptured', lang)
                        : imageFile?.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playPop(0);
                      setImageFile(null);
                      if (imageInputRef.current) imageInputRef.current.value = '';
                      if (deviceCameraInputRef.current) deviceCameraInputRef.current.value = '';
                    }}
                    className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
                    aria-label="Clear selected photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 mb-2">
                {/* Choose Photo from files */}
                <label className="flex items-center justify-center gap-1.5 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2.5 py-2.5 text-center cursor-pointer">
                  <ImagePlus className="w-5 h-5 text-rose-500 shrink-0" />
                  <span className="text-xs font-black text-rose-900 truncate">
                    {tUi('uploadPhoto', lang)}
                  </span>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setImageFile(file);
                      setUploadStatus('idle');
                    }}
                  />
                </label>

                {/* Take Photo with Camera */}
                <button
                  type="button"
                  onClick={() => {
                    playPop(2);
                    setCameraOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2.5 py-2.5 text-center cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-rose-500 shrink-0" />
                  <span className="text-xs font-black text-rose-900 truncate">
                    {tUi('takeCardPhoto', lang)}
                  </span>
                </button>
              </div>
            </>
          )}

          {/* Sound picker */}
          <label className="flex items-center justify-center gap-2 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-3 py-2.5 text-center cursor-pointer mb-2.5">
            <Music className="w-5 h-5 text-rose-500 shrink-0" />
            <span className="text-xs font-black text-rose-900 truncate">
              {audioFile ? audioFile.name : tUi('uploadSound', lang)}
            </span>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setAudioFile(file);
                setUploadStatus('idle');
              }}
            />
          </label>

          {uploadStatus === 'added' && (
            <div className="mb-2.5 rounded-xl bg-emerald-100 text-emerald-800 font-bold py-1.5 px-3 text-xs text-center">
              {tUi('soundCardAdded', lang)}
            </div>
          )}
          {uploadStatus === 'error' && (
            <div className="mb-2.5 rounded-xl bg-amber-100 text-amber-900 font-bold py-1.5 px-3 text-xs text-center">
              {tUi('soundCardUploadError', lang)}
            </div>
          )}

          <button
            type="button"
            disabled={uploadStatus === 'saving'}
            onClick={handleUploadSubmit}
            className="kid-btn w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-black text-sm py-2.5 border-2 border-rose-600 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{tUi('addSoundCard', lang)}</span>
          </button>

          {soundCards.length > 0 && (
            <div className="mt-3 pt-3 border-t border-rose-200">
              <div className="text-xs font-black text-rose-800 mb-2">
                {tUi('uploadedCardsCount', lang)} ({soundCards.length})
              </div>
              <div className="flex flex-col gap-2 max-h-40 overflow-y-auto touch-pan-y">
                {soundCards.map((card) => {
                  const isPreviewing = previewPlayingId === card.id;
                  return (
                    <div
                      key={card.id}
                      className="flex items-center justify-between gap-2 bg-white rounded-xl border border-rose-200 p-1.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={card.imageUrl}
                          alt={card.label || 'Card thumbnail'}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-rose-100"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-800 truncate">
                            {card.label || card.audioFileName}
                          </div>
                          {card.label && card.audioFileName && (
                            <div className="text-[11px] font-semibold text-slate-400 truncate">
                              {card.audioFileName}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePreview(card)}
                          className={`flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer ${
                            isPreviewing
                              ? 'bg-amber-400 text-amber-950'
                              : 'bg-rose-100 text-rose-600 hover:bg-rose-200'
                          }`}
                          aria-label={isPreviewing ? 'Stop preview' : 'Play preview'}
                        >
                          {isPreviewing ? (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playPop(0);
                            setPendingDeleteCardId(card.id);
                          }}
                          className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 cursor-pointer"
                          aria-label="Delete sound card"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {resetMessage && (
          <div className="mb-3 rounded-xl bg-emerald-100 text-emerald-800 font-bold py-2 text-sm">
            {tUi('resetDone', lang)}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            playPop(0);
            setConfirmResetOpen(true);
          }}
          className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-rose-500 text-white font-black py-3.5 border-2 border-rose-600 mb-3 cursor-pointer"
        >
          <Trash2 className="w-5 h-5" />
          <span>{tUi('resetProgress', lang)}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            stopPreviewAudio();
            stopCamera();
            setCameraOpen(false);
            onClose();
          }}
          className="w-full rounded-2xl bg-slate-100 text-slate-700 font-bold py-3 cursor-pointer"
        >
          {tUi('close', lang)}
        </button>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title={tUi('confirmResetTitle', lang)}
        message={tUi('confirmResetMessage', lang)}
        confirmLabel={tUi('confirmResetBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          stopPreviewAudio();
          stopCamera();
          setCameraOpen(false);
          onResetProgress();
          setResetMessage(true);
          window.setTimeout(() => setResetMessage(false), 2500);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <ConfirmDialog
        open={pendingDeleteCardId !== null}
        title={tUi('confirmDeleteCardTitle', lang)}
        message={tUi('confirmDeleteCardMessage', lang)}
        confirmLabel={tUi('confirmDeleteBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={() => {
          if (pendingDeleteCardId) {
            handleDeleteCard(pendingDeleteCardId);
          }
          setPendingDeleteCardId(null);
        }}
        onCancel={() => setPendingDeleteCardId(null)}
      />
    </div>
  );
};
