import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Download, RotateCcw, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { savePhoto } from '../storage/photoDb';
import { playPop, playShutter, playSuccessChime } from '../audio/sfx';

interface PhotoBoothModalProps {
  open: boolean;
  defaultMascot: MascotId;
  onClose: () => void;
  onPhotoSaved: () => void;
}

interface PlacedSticker {
  id: number;
  emoji: string;
  xPct: number;
  yPct: number;
}

const FRAMES: { id: MascotId; border: string; accent: string; badge: string; label: { yue: string; en: string } }[] = [
  { id: 'finny', border: '#38bdf8', accent: '#0284c7', badge: '🦈', label: { yue: '小鯊魚相框', en: 'Finny Frame' } },
  { id: 'mimi', border: '#c084fc', accent: '#7e22ce', badge: '🐰', label: { yue: '米米兔相框', en: 'Mimi Frame' } },
  { id: 'pip', border: '#fb7185', accent: '#be123c', badge: '🦊', label: { yue: '星星狐相框', en: 'Pip Frame' } },
];

const STICKERS = ['⭐', '👑', '🌈', '💖', '🦈', '🐰', '🦊', '🎉'];

export const PhotoBoothModal: React.FC<PhotoBoothModalProps> = ({
  open,
  defaultMascot,
  onClose,
  onPhotoSaved,
}) => {
  const { lang, speak } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [frameId, setFrameId] = useState<MascotId>(defaultMascot);
  const [stickers, setStickers] = useState<PlacedSticker[]>([
    { id: 1, emoji: '⭐', xPct: 16, yPct: 18 },
    { id: 2, emoji: '👑', xPct: 50, yPct: 14 },
  ]);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setFrameId(defaultMascot);
    setCapturedUrl(null);
    setCameraReady(false);
    setCameraError(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(true);
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } }, audio: false })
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
        if (!cancelled) setCameraError(true);
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, defaultMascot]);

  if (!open) return null;

  const activeFrame = FRAMES.find((f) => f.id === frameId) || FRAMES[0];

  const handleAddSticker = (emoji: string) => {
    playPop(3);
    const xPct = 15 + Math.random() * 70;
    const yPct = 15 + Math.random() * 68;
    setStickers((prev) => [...prev.slice(-10), { id: Date.now() + Math.random(), emoji, xPct, yPct }]);
  };

  const handleCapture = async () => {
    playShutter();
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    const size = 720;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background / Video frame
    const video = videoRef.current;
    if (cameraReady && video && video.videoWidth > 0) {
      const minDim = Math.min(video.videoWidth, video.videoHeight);
      const sx = (video.videoWidth - minDim) / 2;
      const sy = (video.videoHeight - minDim) / 2;
      ctx.save();
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, minDim, minDim, 0, 0, size, size);
      ctx.restore();
    } else {
      // Fun rainbow gradient card fallback if no camera available
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.5, '#fbcfe8');
      grad.addColorStop(1, '#fef08a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.font = '180px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeFrame.badge, size / 2, size / 2);
    }

    // Draw colorful cartoon frame border
    ctx.strokeStyle = activeFrame.border;
    ctx.lineWidth = 36;
    ctx.strokeRect(18, 18, size - 36, size - 36);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.setLineDash([18, 14]);
    ctx.strokeRect(42, 42, size - 84, size - 84);
    ctx.setLineDash([]);

    // Draw placed stickers
    ctx.font = '76px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const s of stickers) {
      ctx.fillText(s.emoji, (s.xPct / 100) * size, (s.yPct / 100) * size);
    }

    // Bottom celebration ribbon
    ctx.fillStyle = activeFrame.border;
    ctx.fillRect(110, size - 96, size - 220, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(
      lang === 'yue' ? `⭐ 小星星樂園 ${activeFrame.badge}` : `⭐ Little Star Play ${activeFrame.badge}`,
      size / 2,
      size - 64,
    );

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedUrl(dataUrl);

    await savePhoto({
      id: `photo_${Date.now()}`,
      dataUrl,
      frameId,
      createdAt: Date.now(),
    });
    onPhotoSaved();
    playSuccessChime();
    speak('photo_saved', false);
    confetti({ particleCount: 65, spread: 70, origin: { y: 0.6 } });
  };

  const handleDownload = () => {
    if (!capturedUrl) return;
    const a = document.createElement('a');
    a.href = capturedUrl;
    a.download = `little-star-selfie-${Date.now()}.jpg`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in relative w-full max-w-lg max-h-[95dvh] overflow-y-auto rounded-[2.5rem] bg-white border-4 border-pink-300 shadow-2xl p-4 sm:p-6 text-center">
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

        <h2 className="text-2xl sm:text-3xl font-black text-pink-600 mb-3 flex items-center justify-center gap-2">
          <Sparkles className="w-7 h-7" />
          <span>{tUi('photoBooth', lang)}</span>
        </h2>

        {/* Preview Stage */}
        <div
          className="relative mx-auto w-64 h-64 sm:w-72 sm:h-72 rounded-3xl overflow-hidden shadow-xl bg-sky-100 mb-4"
          style={{ border: `10px solid ${activeFrame.border}` }}
        >
          {capturedUrl ? (
            <img src={capturedUrl} alt="Captured selfie" className="w-full h-full object-cover" />
          ) : (
            <>
              {!cameraError ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-sky-200 via-pink-100 to-yellow-100 p-4">
                  <span className="text-7xl mb-2">{activeFrame.badge}</span>
                  <span className="text-xs font-bold text-slate-600">{tUi('cameraFallback', lang)}</span>
                </div>
              )}

              {/* Live sticker overlay */}
              {stickers.map((s) => (
                <span
                  key={s.id}
                  className="pointer-events-none absolute text-4xl -translate-x-1/2 -translate-y-1/2 drop-shadow"
                  style={{ left: `${s.xPct}%`, top: `${s.yPct}%` }}
                >
                  {s.emoji}
                </span>
              ))}
            </>
          )}
          {flash && <div className="absolute inset-0 bg-white/90" />}
        </div>

        {!capturedUrl ? (
          <>
            {/* Frame Selector */}
            <div className="flex justify-center gap-2 mb-3">
              {FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onPointerDown={() => {
                    playPop(2);
                    setFrameId(f.id);
                  }}
                  className={`px-3 py-2 rounded-2xl font-black text-sm border-2 cursor-pointer transition-all ${
                    frameId === f.id
                      ? 'bg-pink-500 text-white border-pink-600 scale-105 shadow'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {f.badge} {f.label[lang]}
                </button>
              ))}
            </div>

            {/* Sticker Bar */}
            <div className="flex flex-wrap justify-center gap-2 mb-4">
              {STICKERS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onPointerDown={() => handleAddSticker(emoji)}
                  className="kid-btn w-11 h-11 rounded-2xl bg-yellow-100 border-2 border-yellow-300 text-2xl flex items-center justify-center cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Big Snap Button */}
            <button
              type="button"
              onPointerDown={handleCapture}
              className="kid-btn w-full flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black text-2xl py-4 border-4 border-pink-600 cursor-pointer"
            >
              <Camera className="w-8 h-8" />
              <span>{tUi('takePhoto', lang)}</span>
            </button>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onPointerDown={() => {
                playPop(1);
                setCapturedUrl(null);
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
                handleDownload();
              }}
              className="kid-btn flex items-center justify-center gap-2 rounded-2xl bg-sky-500 text-white font-black text-lg py-4 border-4 border-sky-600 cursor-pointer"
            >
              <Download className="w-6 h-6" />
              <span>{tUi('download', lang)}</span>
            </button>
          </div>
        )}

        <p className="text-xs font-semibold text-slate-400 mt-3">{tUi('privacyNote', lang)}</p>
      </div>
    </div>
  );
};
