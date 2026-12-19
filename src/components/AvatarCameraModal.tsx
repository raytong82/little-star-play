import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RotateCcw, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop, playShutter } from '../audio/sfx';

interface AvatarCameraModalProps {
  open: boolean;
  currentAvatar: string | null;
  onSaveAvatar: (dataUrl: string) => void;
  onClose: () => void;
}

const FALLBACK_EMOJIS = ['🌟', '🦈', '🐰', '🦊', '🦄', '🐼', '🦁', '🦋'];

export const AvatarCameraModal: React.FC<AvatarCameraModalProps> = ({
  open,
  currentAvatar,
  onSaveAvatar,
  onClose,
}) => {
  const { lang, speak } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const acquiringRef = useRef(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraRetryKey, setCameraRetryKey] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentAvatar);
  const [flash, setFlash] = useState(false);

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
    if (!open) return;
    setPreviewUrl(null);
  }, [open]);

  useEffect(() => {
    if (!open) {
      acquiringRef.current = false;
      stopCamera();
      return;
    }
    setCameraError(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      acquiringRef.current = false;
      setCameraError(true);
      return;
    }

    let cancelled = false;
    acquiringRef.current = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        acquiringRef.current = false;
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch(() => {
        if (!cancelled) {
          acquiringRef.current = false;
          setCameraError(true);
        }
      });

    return () => {
      cancelled = true;
      acquiringRef.current = false;
      stopCamera();
    };
  }, [open, cameraRetryKey]);

  useEffect(() => {
    if (!open || previewUrl || cameraError) return;
    const stream = streamRef.current;
    const hasLiveTrack = Boolean(
      stream && stream.getVideoTracks().some((t) => t.readyState === 'live'),
    );
    if (hasLiveTrack && stream) {
      if (videoRef.current) {
        if (videoRef.current.srcObject !== stream) {
          videoRef.current.srcObject = stream;
        }
        videoRef.current.play().catch(() => {});
      }
    } else if (!acquiringRef.current) {
      setCameraRetryKey((k) => k + 1);
    }
  }, [open, previewUrl, cameraError]);

  if (!open) return null;

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    playShutter();
    speak('photo_saved', false);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const minDim = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - minDim) / 2;
    const sy = (video.videoHeight - minDim) / 2;

    // Mirror horizontally for natural selfie look
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, size, size);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPreviewUrl(dataUrl);
  };

  const handleEmojiPick = (emoji: string) => {
    playPop(3);
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 0, size, size);
    ctx.font = '140px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size / 2 + 8);
    const dataUrl = canvas.toDataURL('image/png');
    onSaveAvatar(dataUrl);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in relative w-full max-w-md rounded-[2.5rem] bg-white border-4 border-sky-300 shadow-2xl p-6 text-center">
        <button
          type="button"
          onPointerDown={() => {
            playPop(0);
            onClose();
          }}
          className="absolute top-4 right-4 w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          aria-label={tUi('close', lang)}
        >
          <X className="w-6 h-6" />
        </button>

        <h2 className="text-2xl font-black text-sky-900 mb-3">
          📸 {tUi('myAvatar', lang)}
        </h2>

        {!cameraError ? (
          <>
            <div className="relative mx-auto w-56 h-56 rounded-full overflow-hidden border-8 border-yellow-300 shadow-lg bg-slate-900 mb-5">
              <video
                ref={videoRef}
                data-testid="avatar-camera-video"
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Selfie preview"
                  data-testid="avatar-preview-img"
                  className="absolute inset-0 z-10 w-full h-full object-cover"
                />
              )}
              {flash && <div className="absolute inset-0 z-20 pointer-events-none bg-white/90" />}
            </div>

            {previewUrl ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="avatar-retake-btn"
                  onPointerDown={() => {
                    playPop(1);
                    setPreviewUrl(null);
                  }}
                  className="kid-btn flex items-center justify-center gap-2 rounded-2xl bg-amber-300 text-amber-950 font-black text-lg py-4 border-4 border-amber-400 cursor-pointer"
                >
                  <RotateCcw className="w-6 h-6" />
                  <span>{tUi('retake', lang)}</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => {
                    playPop(3);
                    onSaveAvatar(previewUrl);
                    onClose();
                  }}
                  className="kid-btn flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 text-emerald-950 font-black text-lg py-4 border-4 border-emerald-500 cursor-pointer"
                >
                  <Check className="w-6 h-6" />
                  <span>{tUi('save', lang)}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="avatar-snap-btn"
                onPointerDown={handleSnap}
                className="kid-btn w-full flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black text-2xl py-4 border-4 border-pink-600 cursor-pointer"
              >
                <Camera className="w-8 h-8" />
                <span>{tUi('takePhoto', lang)}</span>
              </button>
            )}
          </>
        ) : (
          <div>
            <p className="text-sm font-bold text-slate-500 mb-4">{tUi('cameraFallback', lang)}</p>
            <div className="grid grid-cols-4 gap-3 mb-2">
              {FALLBACK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onPointerDown={() => handleEmojiPick(em)}
                  className="kid-btn text-4xl py-3 rounded-2xl bg-yellow-100 border-2 border-yellow-300 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs font-semibold text-slate-400 mt-4">{tUi('privacyNote', lang)}</p>
      </div>
    </div>
  );
};
