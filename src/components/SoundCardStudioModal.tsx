import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Download,
  ImagePlus,
  Mic,
  Music,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { SessionSoundCard, exportSoundCardsBundle } from '../storage/sessionSoundCards';
import { ConfirmDialog } from './ConfirmDialog';
import { playPop, playShutter } from '../audio/sfx';

const MAX_RECORD_MS = 15000;
const DRAFT_PREVIEW_ID = '__draft__';

function pickBestAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

function audioExtForMime(mime: string): string {
  if (mime.includes('mp4')) return '.m4a';
  if (mime.includes('ogg')) return '.ogg';
  return '.webm';
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|heic|heif|avif|svg)$/i.test(file.name);
}

function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  return /\.(mp3|wav|m4a|aac|ogg|opus|webm|flac)$/i.test(file.name);
}

export interface SoundCardManagerPanelProps {
  active: boolean;
  soundCards: SessionSoundCard[];
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onImportSoundCards?: (file: File) => Promise<{ addedCount: number; skippedCount: number }>;
  onDeleteSoundCard: (id: string) => void;
  embedded?: boolean;
}

export const SoundCardManagerPanel: React.FC<SoundCardManagerPanelProps> = ({
  active,
  soundCards,
  onAddSoundCard,
  onImportSoundCards,
  onDeleteSoundCard,
  embedded = true,
}) => {
  const { lang } = useLanguage();

  // Draft form state
  const [cardLabel, setCardLabel] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [draftAudioPreviewUrl, setDraftAudioPreviewUrl] = useState<string | null>(null);
  const [recordedDurationSec, setRecordedDurationSec] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<
    'idle' | 'saving' | 'added' | 'error' | 'invalidFile'
  >('idle');
  const [transferStatus, setTransferStatus] = useState<{
    kind: 'idle' | 'working' | 'exported' | 'imported' | 'allDupes' | 'error';
    count?: number;
    hasWebm?: boolean;
  }>({ kind: 'idle' });
  const [pendingDeleteCardId, setPendingDeleteCardId] = useState<string | null>(null);

  // Single shared audio preview state (draft audio OR saved card audio)
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);

  // Photo camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState(false);
  const [cameraFlash, setCameraFlash] = useState(false);

  // Audio microphone recording state
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordElapsedMs, setRecordElapsedMs] = useState(0);
  const [micError, setMicError] = useState(false);
  const [recordTooShort, setRecordTooShort] = useState(false);

  // Refs
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const deviceCameraInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordMaxTimerRef = useRef<number | null>(null);
  const recordTickTimerRef = useRef<number | null>(null);
  const cancelRecordRef = useRef(false);
  const recordStartedAtRef = useRef(0);
  const mountedRef = useRef(true);
  const wasActiveRef = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPreviewPlayingId(null);
  }, []);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopAudioRecording = useCallback((discard = false) => {
    if (recordMaxTimerRef.current !== null) {
      window.clearTimeout(recordMaxTimerRef.current);
      recordMaxTimerRef.current = null;
    }
    if (recordTickTimerRef.current !== null) {
      window.clearInterval(recordTickTimerRef.current);
      recordTickTimerRef.current = null;
    }
    if (discard) {
      cancelRecordRef.current = true;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    setIsRecordingAudio(false);
    setRecordElapsedMs(0);
  }, []);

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
    if (!audioFile) {
      setDraftAudioPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(audioFile);
    setDraftAudioPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [audioFile]);

  // Stop card audio preview if that card was removed externally (e.g., Reset All)
  useEffect(() => {
    if (
      previewPlayingId &&
      previewPlayingId !== DRAFT_PREVIEW_ID &&
      !soundCards.some((card) => card.id === previewPlayingId)
    ) {
      stopPreviewAudio();
    }
  }, [previewPlayingId, soundCards, stopPreviewAudio]);

  // Lifecycle cleanup guarded by wasActiveRef so inactive instances never touch unrelated audio
  useEffect(() => {
    if (active) {
      wasActiveRef.current = true;
    } else if (wasActiveRef.current) {
      wasActiveRef.current = false;
      stopPreviewAudio();
      stopCamera();
      stopAudioRecording(true);
      setCameraOpen(false);
      setUploadStatus('idle');
      setPendingDeleteCardId(null);
      setMicError(false);
      setRecordTooShort(false);
    } else {
      setPendingDeleteCardId(null);
    }
  }, [active, stopAudioRecording, stopCamera, stopPreviewAudio]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (wasActiveRef.current) {
        wasActiveRef.current = false;
        stopPreviewAudio();
        stopCamera();
        stopAudioRecording(true);
      }
    };
  }, [stopAudioRecording, stopCamera, stopPreviewAudio]);

  // Manage live camera stream while camera view is open
  useEffect(() => {
    if (!active || !cameraOpen) {
      stopCamera();
      return;
    }

    setCameraError(false);

    if (
      (typeof window !== 'undefined' && !window.isSecureContext) ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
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
        if (cancelled || !mountedRef.current || !activeRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) {
          setCameraError(true);
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [active, cameraOpen, cameraFacing, stopCamera]);

  const handleOpenCamera = () => {
    playPop(2);
    stopAudioRecording(true);
    stopPreviewAudio();
    setMicError(false);
    setRecordTooShort(false);
    setCameraOpen(true);
  };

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

  const handleStartAudioRecording = async () => {
    stopCamera();
    setCameraOpen(false);
    stopPreviewAudio();
    setMicError(false);
    setRecordTooShort(false);
    setUploadStatus('idle');

    if (
      (typeof window !== 'undefined' && !window.isSecureContext) ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (!mountedRef.current || !activeRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }

      micStreamRef.current = stream;
      chunksRef.current = [];
      cancelRecordRef.current = false;

      const mimeType = pickBestAudioMimeType();
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = rec;

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (micStreamRef.current === stream) {
          micStreamRef.current = null;
        }
        const elapsedMs = Math.max(0, Date.now() - recordStartedAtRef.current);
        const shouldSave = !cancelRecordRef.current;
        const blobType = rec.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];

        if (!mountedRef.current) return;

        if (shouldSave) {
          if (blob.size <= 120) {
            setRecordTooShort(true);
          } else {
            const fileName = `recording_${Date.now()}${audioExtForMime(blobType)}`;
            const recordedFile = new File([blob], fileName, { type: blobType });
            setAudioFile(recordedFile);
            setRecordedDurationSec(Math.max(0.1, Number((elapsedMs / 1000).toFixed(1))));
            if (audioInputRef.current) audioInputRef.current.value = '';
            setUploadStatus('idle');
            playPop(3);
          }
        }
      };

      recordStartedAtRef.current = Date.now();
      setIsRecordingAudio(true);
      setRecordElapsedMs(0);
      rec.start(100);

      recordTickTimerRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        setRecordElapsedMs(Math.min(MAX_RECORD_MS, Date.now() - recordStartedAtRef.current));
      }, 100);

      recordMaxTimerRef.current = window.setTimeout(() => {
        stopAudioRecording(false);
      }, MAX_RECORD_MS);
    } catch {
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((tr) => tr.stop());
        micStreamRef.current = null;
      }
      if (mountedRef.current) {
        setIsRecordingAudio(false);
        setRecordElapsedMs(0);
        setMicError(true);
      }
    }
  };

  const handleToggleAudioUrlPreview = (id: string, url: string) => {
    if (previewPlayingId === id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    const audio = new Audio(url);
    previewAudioRef.current = audio;
    setPreviewPlayingId(id);
    const done = () => {
      if (previewAudioRef.current === audio) {
        previewAudioRef.current = null;
      }
      setPreviewPlayingId((curr) => (curr === id ? null : curr));
    };
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
  };

  const handleUploadSubmit = async () => {
    if (!imageFile || !audioFile) {
      setUploadStatus('error');
      return;
    }
    stopPreviewAudio();
    setUploadStatus('saving');
    try {
      await onAddSoundCard(imageFile, audioFile, cardLabel);
      playPop(3);
      setCardLabel('');
      setImageFile(null);
      setAudioFile(null);
      setRecordedDurationSec(null);
      setMicError(false);
      setRecordTooShort(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
      if (deviceCameraInputRef.current) deviceCameraInputRef.current.value = '';
      if (audioInputRef.current) audioInputRef.current.value = '';
      setUploadStatus('added');
      window.setTimeout(() => {
        if (mountedRef.current) {
          setUploadStatus((curr) => (curr === 'added' ? 'idle' : curr));
        }
      }, 2000);
    } catch {
      setUploadStatus('error');
    }
  };

  const handleDeleteCard = (id: string) => {
    if (previewPlayingId === id) {
      stopPreviewAudio();
    }
    playPop(0);
    onDeleteSoundCard(id);
  };

  const isDraftPreviewPlaying = previewPlayingId === DRAFT_PREVIEW_ID;

  return (
    <div
      data-testid={embedded ? 'soundcard-manager-embedded' : 'soundcard-manager-panel'}
      className={
        embedded
          ? 'mb-5 rounded-2xl bg-rose-50 border-2 border-rose-200 p-4 text-left'
          : 'rounded-2xl bg-rose-50 border-2 border-rose-200 p-4 text-left'
      }
    >
      {embedded && (
        <div className="flex items-center gap-2 text-rose-900 font-black text-sm sm:text-base mb-1.5">
          <Music className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{tUi('soundCardsSetting', lang)}</span>
        </div>
      )}

      <p className="text-xs text-rose-700/90 font-semibold mb-3">
        🔒 {tUi('soundCardsPrivacyNote', lang)}
      </p>

      {/* Card Label */}
      <input
        type="text"
        data-testid="soundcard-name-input"
        value={cardLabel}
        onChange={(e) => setCardLabel(e.target.value)}
        placeholder={tUi('soundCardNamePlaceholder', lang)}
        maxLength={32}
        className="w-full rounded-xl bg-white border-2 border-rose-200 px-3 py-2 text-sm font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-rose-400 mb-3"
      />

      {/* Section 1: Photo (Upload OR Take Photo) */}
      <div className="mb-3">
        <div className="text-xs font-black text-rose-900 mb-1.5">
          {tUi('soundCardPhotoSection', lang)}
        </div>

        {cameraOpen ? (
          <div
            data-testid="soundcard-camera-view"
            className="rounded-2xl bg-white border-2 border-rose-300 p-3 text-center"
          >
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
                    data-testid="soundcard-camera-cancel-btn"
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
                          if (!isSupportedImageFile(file)) {
                            setUploadStatus('invalidFile');
                            e.target.value = '';
                            return;
                          }
                          setImageFile(file);
                          setCameraOpen(false);
                          setUploadStatus('idle');
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    data-testid="soundcard-camera-cancel-btn"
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
              <div
                data-testid="soundcard-photo-preview"
                className="flex items-center justify-between gap-2 bg-white rounded-xl border-2 border-rose-200 p-2 mb-2"
              >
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
                  data-testid="soundcard-photo-clear-btn"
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

            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-1.5 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2.5 py-2.5 text-center cursor-pointer">
                <ImagePlus className="w-5 h-5 text-rose-500 shrink-0" />
                <span className="text-xs font-black text-rose-900 truncate">
                  {tUi('uploadPhoto', lang)}
                </span>
                <input
                  ref={imageInputRef}
                  data-testid="soundcard-photo-upload-input"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (!file) {
                      setImageFile(null);
                      return;
                    }
                    if (!isSupportedImageFile(file)) {
                      setUploadStatus('invalidFile');
                      e.target.value = '';
                      return;
                    }
                    setImageFile(file);
                    setUploadStatus('idle');
                  }}
                />
              </label>

              <button
                type="button"
                data-testid="soundcard-photo-camera-btn"
                onClick={handleOpenCamera}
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
      </div>

      {/* Section 2: Audio (Upload OR Record) */}
      <div className="mb-3">
        <div className="text-xs font-black text-rose-900 mb-1.5">
          {tUi('soundCardAudioSection', lang)}
        </div>

        {isRecordingAudio ? (
          <div
            data-testid="soundcard-audio-recording-bar"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-100 border-2 border-rose-300 px-3 py-2.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse shrink-0" />
              <span className="text-xs font-black text-rose-900">
                {tUi('recordingSoundStatus', lang)} {(recordElapsedMs / 1000).toFixed(1)}s / 15s
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="soundcard-audio-stop-btn"
                onClick={() => {
                  playPop(1);
                  stopAudioRecording(false);
                }}
                className="kid-btn flex items-center gap-1 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs py-1.5 px-3 border-2 border-rose-600 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{tUi('stopCardRecording', lang)}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playPop(0);
                  stopAudioRecording(true);
                }}
                className="rounded-xl bg-white hover:bg-slate-100 text-slate-600 font-black text-xs py-1.5 px-2.5 border border-slate-200 cursor-pointer"
              >
                {tUi('cancel', lang)}
              </button>
            </div>
          </div>
        ) : (
          <>
            {micError && (
              <div
                data-testid="soundcard-audio-mic-error"
                className="mb-2 flex items-start justify-between gap-2 rounded-xl bg-amber-100 border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900"
              >
                <span>{tUi('soundCardMicFallback', lang)}</span>
                <button
                  type="button"
                  onClick={() => setMicError(false)}
                  className="text-amber-700 hover:text-amber-950 shrink-0 cursor-pointer"
                  aria-label={tUi('close', lang)}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {recordTooShort && (
              <div className="mb-2 rounded-xl bg-amber-100 border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900">
                {tUi('soundCardRecordTooShort', lang)}
              </div>
            )}

            {audioFile && draftAudioPreviewUrl && (
              <div
                data-testid="soundcard-draft-audio-bar"
                className="flex items-center justify-between gap-2 bg-white rounded-xl border-2 border-rose-200 p-2 mb-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {audioFile.name.startsWith('recording_') ? (
                    <Mic className="w-4 h-4 text-rose-500 shrink-0" />
                  ) : (
                    <Music className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                  <span className="text-xs font-black text-rose-950 truncate">
                    {audioFile.name.startsWith('recording_')
                      ? `${tUi('recordedAudioLabel', lang)}${
                          recordedDurationSec !== null ? ` (${recordedDurationSec.toFixed(1)}s)` : ''
                        }`
                      : audioFile.name}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-testid="soundcard-draft-audio-preview"
                    onClick={() => handleToggleAudioUrlPreview(DRAFT_PREVIEW_ID, draftAudioPreviewUrl)}
                    className={`flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer ${
                      isDraftPreviewPlaying
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-rose-100 text-rose-600 hover:bg-rose-200'
                    }`}
                    aria-label={isDraftPreviewPlaying ? 'Stop preview' : 'Play preview'}
                  >
                    {isDraftPreviewPlaying ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  <button
                    type="button"
                    data-testid="soundcard-draft-audio-clear"
                    onClick={() => {
                      playPop(0);
                      if (previewPlayingId === DRAFT_PREVIEW_ID) {
                        stopPreviewAudio();
                      }
                      setAudioFile(null);
                      setRecordedDurationSec(null);
                      if (audioInputRef.current) audioInputRef.current.value = '';
                    }}
                    className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 cursor-pointer"
                    aria-label="Clear selected audio"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-1.5 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2.5 py-2.5 text-center cursor-pointer">
                <Upload className="w-5 h-5 text-rose-500 shrink-0" />
                <span className="text-xs font-black text-rose-900 truncate">
                  {tUi('uploadSound', lang)}
                </span>
                <input
                  ref={audioInputRef}
                  data-testid="soundcard-audio-upload-input"
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (previewPlayingId === DRAFT_PREVIEW_ID) {
                      stopPreviewAudio();
                    }
                    if (!file) {
                      setAudioFile(null);
                      setRecordedDurationSec(null);
                      return;
                    }
                    if (!isSupportedAudioFile(file)) {
                      setUploadStatus('invalidFile');
                      e.target.value = '';
                      return;
                    }
                    setAudioFile(file);
                    setRecordedDurationSec(null);
                    setMicError(false);
                    setRecordTooShort(false);
                    setUploadStatus('idle');
                  }}
                />
              </label>

              <button
                type="button"
                data-testid="soundcard-audio-record-btn"
                onClick={() => {
                  playPop(2);
                  handleStartAudioRecording();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2.5 py-2.5 text-center cursor-pointer"
              >
                <Mic className="w-5 h-5 text-rose-500 shrink-0" />
                <span className="text-xs font-black text-rose-900 truncate">
                  {tUi('recordCardSound', lang)}
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      {uploadStatus === 'added' && (
        <div
          data-testid="soundcard-added-banner"
          className="mb-2.5 rounded-xl bg-emerald-100 text-emerald-800 font-bold py-1.5 px-3 text-xs text-center"
        >
          {tUi('soundCardAdded', lang)}
        </div>
      )}
      {uploadStatus === 'error' && (
        <div className="mb-2.5 rounded-xl bg-amber-100 text-amber-900 font-bold py-1.5 px-3 text-xs text-center">
          {tUi('soundCardUploadError', lang)}
        </div>
      )}
      {uploadStatus === 'invalidFile' && (
        <div className="mb-2.5 rounded-xl bg-amber-100 text-amber-900 font-bold py-1.5 px-3 text-xs text-center">
          {tUi('soundCardInvalidFile', lang)}
        </div>
      )}

      <button
        type="button"
        data-testid="soundcard-add-btn"
        disabled={uploadStatus === 'saving' || cameraOpen || isRecordingAudio}
        onClick={handleUploadSubmit}
        className="kid-btn w-full flex items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-black text-sm py-2.5 border-2 border-rose-600 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>{tUi('addSoundCard', lang)}</span>
      </button>

      {/* Single-file Export / Import for transferring cards across devices */}
      <div
        data-testid="soundcard-transfer-section"
        className="mt-3 pt-3 border-t border-rose-200"
      >
        <div className="text-xs font-black text-rose-900 mb-2">
          {tUi('soundCardTransferTitle', lang)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="soundcard-export-btn"
            disabled={soundCards.length === 0 || transferStatus.kind === 'working'}
            onClick={async () => {
              playPop(2);
              setTransferStatus({ kind: 'working' });
              try {
                const bundle = await exportSoundCardsBundle(soundCards);
                if (bundle.cards.length === 0) {
                  setTransferStatus({ kind: 'error' });
                  return;
                }
                const hasWebm = bundle.cards.some((c) => c.audioMimeType.includes('webm'));
                const json = JSON.stringify(bundle);
                const blob = new Blob([json], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const day = new Date().toISOString().slice(0, 10);
                const a = document.createElement('a');
                a.href = url;
                a.download = `little-star-sound-cards-${day}.json`;
                a.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                setTransferStatus({ kind: 'exported', count: bundle.cards.length, hasWebm });
              } catch {
                setTransferStatus({ kind: 'error' });
              }
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-sky-50 disabled:opacity-45 text-sky-900 font-black text-xs py-2 px-2 border-2 border-sky-300 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4 shrink-0 text-sky-600" />
            <span className="truncate">{tUi('soundCardExportBtn', lang)}</span>
          </button>

          <button
            type="button"
            data-testid="soundcard-import-btn"
            disabled={!onImportSoundCards || transferStatus.kind === 'working'}
            onClick={() => {
              playPop(2);
              importInputRef.current?.click();
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-emerald-50 disabled:opacity-45 text-emerald-900 font-black text-xs py-2 px-2 border-2 border-emerald-300 cursor-pointer disabled:cursor-not-allowed"
          >
            <Upload className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="truncate">{tUi('soundCardImportBtn', lang)}</span>
          </button>
        </div>

        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          data-testid="soundcard-import-input"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file || !onImportSoundCards) return;
            setTransferStatus({ kind: 'working' });
            try {
              const { addedCount, skippedCount } = await onImportSoundCards(file);
              if (addedCount > 0) {
                playPop(3);
                setTransferStatus({ kind: 'imported', count: addedCount });
              } else if (skippedCount > 0) {
                setTransferStatus({ kind: 'allDupes' });
              } else {
                setTransferStatus({ kind: 'error' });
              }
            } catch {
              setTransferStatus({ kind: 'error' });
            }
          }}
        />

        {transferStatus.kind !== 'idle' && transferStatus.kind !== 'working' && (
          <div
            data-testid="soundcard-transfer-status"
            className={`mt-2 rounded-xl py-1.5 px-2.5 text-[11px] font-bold leading-snug ${
              transferStatus.kind === 'error'
                ? 'bg-amber-100 text-amber-900'
                : transferStatus.kind === 'allDupes'
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-emerald-100 text-emerald-900'
            }`}
          >
            {transferStatus.kind === 'exported' && (
              <>
                <div>
                  {tUi('soundCardExported', lang)} ({transferStatus.count})
                </div>
                {transferStatus.hasWebm && (
                  <div className="mt-1 text-amber-900 font-semibold">
                    {tUi('soundCardExportWebmTip', lang)}
                  </div>
                )}
              </>
            )}
            {transferStatus.kind === 'imported' && (
              <div>
                {tUi('soundCardImported', lang)} (+{transferStatus.count})
              </div>
            )}
            {transferStatus.kind === 'allDupes' && <div>{tUi('soundCardImportAllDupes', lang)}</div>}
            {transferStatus.kind === 'error' && <div>{tUi('soundCardImportError', lang)}</div>}
          </div>
        )}

        <p className="text-[11px] text-rose-800/80 font-semibold mt-1.5 leading-snug">
          {tUi('soundCardTransferNote', lang)}
        </p>
      </div>

      {soundCards.length > 0 && (
        <div className="mt-3 pt-3 border-t border-rose-200">
          <div className="text-xs font-black text-rose-800 mb-2">
            {tUi('uploadedCardsCount', lang)} ({soundCards.length})
          </div>
          <div
            data-testid="soundcard-list"
            className="flex flex-col gap-2 max-h-48 overflow-y-auto touch-pan-y"
          >
            {soundCards.map((card) => {
              const isPreviewing = previewPlayingId === card.id;
              const isRecordedCard = card.audioFileName.startsWith('recording_');
              const primaryName =
                card.label ||
                (isRecordedCard ? tUi('recordedAudioLabel', lang) : card.audioFileName);
              const secondaryName = card.label
                ? isRecordedCard
                  ? `🎤 ${tUi('recordedAudioLabel', lang)}`
                  : card.audioFileName
                : null;

              return (
                <div
                  key={card.id}
                  data-testid={`soundcard-item-${card.id}`}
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
                        {primaryName}
                      </div>
                      {secondaryName && (
                        <div className="text-[11px] font-semibold text-slate-400 truncate">
                          {secondaryName}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleAudioUrlPreview(card.id, card.audioUrl)}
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
                      data-testid={`soundcard-delete-${card.id}`}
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

      {pendingDeleteCardId !== null && typeof document !== 'undefined'
        ? createPortal(
            <ConfirmDialog
              open={true}
              title={tUi('confirmDeleteCardTitle', lang)}
              message={tUi('confirmDeleteCardMessage', lang)}
              confirmLabel={tUi('confirmDeleteBtn', lang)}
              cancelLabel={tUi('cancel', lang)}
              onConfirm={() => {
                handleDeleteCard(pendingDeleteCardId);
                setPendingDeleteCardId(null);
              }}
              onCancel={() => setPendingDeleteCardId(null)}
            />,
            document.body,
          )
        : null}
    </div>
  );
};

interface SoundCardStudioModalProps {
  open: boolean;
  soundCards: SessionSoundCard[];
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onImportSoundCards?: (file: File) => Promise<{ addedCount: number; skippedCount: number }>;
  onDeleteSoundCard: (id: string) => void;
  onClose: () => void;
}

export const SoundCardStudioModal: React.FC<SoundCardStudioModalProps> = ({
  open,
  soundCards,
  onAddSoundCard,
  onImportSoundCards,
  onDeleteSoundCard,
  onClose,
}) => {
  const { lang } = useLanguage();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        data-testid="soundcard-studio-modal"
        className="animate-pop-in relative w-full max-w-md max-h-[92dvh] overflow-y-auto touch-pan-y rounded-3xl bg-white border-4 border-rose-200 shadow-2xl p-4 sm:p-6 text-center"
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-rose-900 font-black text-lg sm:text-xl min-w-0">
            <span className="flex items-center justify-center w-9 h-9 rounded-2xl bg-rose-100 border-2 border-rose-200 text-rose-500 shrink-0">
              <Music className="w-5 h-5" />
            </span>
            <span className="truncate">{tUi('soundCardStudioTitle', lang)}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              playPop(0);
              onClose();
            }}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
            aria-label={tUi('close', lang)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <SoundCardManagerPanel
          active={open}
          soundCards={soundCards}
          onAddSoundCard={onAddSoundCard}
          onImportSoundCards={onImportSoundCards}
          onDeleteSoundCard={onDeleteSoundCard}
          embedded={false}
        />

        <button
          type="button"
          data-testid="soundcard-studio-close"
          onClick={() => {
            playPop(0);
            onClose();
          }}
          className="mt-3 w-full rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-3 cursor-pointer"
        >
          {tUi('close', lang)}
        </button>
      </div>
    </div>
  );
};
