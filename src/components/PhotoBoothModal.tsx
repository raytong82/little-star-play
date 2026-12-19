import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Download, RotateCcw, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { savePhoto } from '../storage/photoDb';
import { playPop, playShutter, playSuccessChime } from '../audio/sfx';
import {
  DECORATE_THEME_BY_ID,
  DecoratePlacement,
  DecorateThemeId,
} from '../data/decorateThemes';
import { DecoratedSceneSvg, drawDecoratedItemToCanvas } from './DecoratedItemArt';

export interface PhotoBoothDecorationOverlay {
  themeId: DecorateThemeId;
  placements: DecoratePlacement[];
  label: { yue: string; en: string };
  frameBorderColor: string;
  badge: string;
  pinkCount: number;
  yellowCount: number;
}

type FrameChoice = MascotId | 'decoration';
type DecorPosition = 'right' | 'left' | 'hidden';

interface PhotoBoothModalProps {
  open: boolean;
  defaultMascot: MascotId;
  decorationOverlay?: PhotoBoothDecorationOverlay | null;
  onClose: () => void;
  onPhotoSaved: () => void;
}

interface PlacedSticker {
  id: number;
  emoji: string;
  xPct: number;
  yPct: number;
}

const MASCOT_FRAMES: {
  id: MascotId;
  border: string;
  accent: string;
  badge: string;
  label: { yue: string; en: string };
}[] = [
  { id: 'finny', border: '#38bdf8', accent: '#0284c7', badge: '🦈', label: { yue: '小鯊魚相框', en: 'Finny Frame' } },
  { id: 'mimi', border: '#c084fc', accent: '#7e22ce', badge: '🐰', label: { yue: '米米兔相框', en: 'Mimi Frame' } },
  { id: 'pip', border: '#fb7185', accent: '#be123c', badge: '🦊', label: { yue: '星星狐相框', en: 'Pip Frame' } },
];

const DEFAULT_STICKERS = ['⭐', '👑', '🌈', '💖', '🦈', '🐰', '🦊', '🎉'];

export const PhotoBoothModal: React.FC<PhotoBoothModalProps> = ({
  open,
  defaultMascot,
  decorationOverlay = null,
  onClose,
  onPhotoSaved,
}) => {
  const { lang, speak } = useLanguage();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const acquiringRef = useRef(false);
  const nextStickerIdRef = useRef(10);
  const [frameId, setFrameId] = useState<FrameChoice>(
    decorationOverlay ? 'decoration' : defaultMascot,
  );
  const [decorPosition, setDecorPosition] = useState<DecorPosition>('right');
  const [stickers, setStickers] = useState<PlacedSticker[]>([
    { id: 1, emoji: '⭐', xPct: 16, yPct: 18 },
    { id: 2, emoji: '👑', xPct: 50, yPct: 14 },
  ]);
  const stickersRef = useRef<PlacedSticker[]>(stickers);
  stickersRef.current = stickers;
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraRetryKey, setCameraRetryKey] = useState(0);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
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

  // 1. UI state reset when opening or changing default mascot / decoration overlay
  useEffect(() => {
    if (!open) return;
    const id1 = ++nextStickerIdRef.current;
    const id2 = ++nextStickerIdRef.current;
    const initialStickers: PlacedSticker[] = decorationOverlay
      ? [
          { id: id1, emoji: '✨', xPct: 18, yPct: 18 },
          { id: id2, emoji: '💖', xPct: 48, yPct: 14 },
        ]
      : [
          { id: id1, emoji: '⭐', xPct: 16, yPct: 18 },
          { id: id2, emoji: '👑', xPct: 50, yPct: 14 },
        ];
    setFrameId(decorationOverlay ? 'decoration' : defaultMascot);
    setDecorPosition('right');
    stickersRef.current = initialStickers;
    setStickers(initialStickers);
    setCapturedUrl(null);
  }, [open, defaultMascot, decorationOverlay]);

  // 2. Camera stream acquisition
  useEffect(() => {
    if (!open) {
      acquiringRef.current = false;
      stopCamera();
      setCameraReady(false);
      return;
    }

    setCameraReady(false);
    setCameraError(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      acquiringRef.current = false;
      setCameraError(true);
      return;
    }

    let cancelled = false;
    acquiringRef.current = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } }, audio: false })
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
        setCameraReady(true);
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

  // 3. Re-attach / resume live preview when returning from captured photo (Retake)
  useEffect(() => {
    if (!open || capturedUrl || cameraError) return;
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
      setCameraReady(true);
    } else if (!acquiringRef.current) {
      setCameraRetryKey((k) => k + 1);
    }
  }, [open, capturedUrl, cameraError]);

  if (!open) return null;

  const frames: {
    id: FrameChoice;
    border: string;
    accent: string;
    badge: string;
    label: { yue: string; en: string };
  }[] = decorationOverlay
    ? [
        {
          id: 'decoration',
          border: decorationOverlay.frameBorderColor,
          accent: decorationOverlay.frameBorderColor,
          badge: decorationOverlay.badge,
          label: {
            yue: tUi('selfieDecorFrameLabel', 'yue'),
            en: tUi('selfieDecorFrameLabel', 'en'),
          },
        },
        ...MASCOT_FRAMES,
      ]
    : MASCOT_FRAMES;

  const activeFrame = frames.find((f) => f.id === frameId) || frames[0];
  const stickerPalette = decorationOverlay
    ? DECORATE_THEME_BY_ID[decorationOverlay.themeId].selfieStickers
    : DEFAULT_STICKERS;

  const handleAddSticker = (emoji: string) => {
    playPop(3);
    const id = ++nextStickerIdRef.current;
    const xPct = 15 + Math.random() * 70;
    const yPct = 15 + Math.random() * 68;
    const next = [...stickersRef.current.slice(-10), { id, emoji, xPct, yPct }];
    stickersRef.current = next;
    setStickers(next);
  };

  const handleRemoveSticker = (id: number) => {
    if (!stickersRef.current.some((s) => s.id === id)) return;
    const next = stickersRef.current.filter((s) => s.id !== id);
    stickersRef.current = next;
    playPop(0);
    setStickers(next);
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
    } else if (decorationOverlay) {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(0.55, '#0f172a');
      grad.addColorStop(1, '#064e3b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.font = '44px sans-serif';
      ctx.fillText('✨', 90, 120);
      ctx.fillText('❄️', 620, 150);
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

    // Draw twins' decorated creation onto the selfie canvas
    if (decorationOverlay && decorPosition !== 'hidden') {
      const dw = 310;
      const dh = 380;
      const dx = decorPosition === 'right' ? size - dw - 24 : 24;
      const dy = size - dh - 92;
      drawDecoratedItemToCanvas(
        ctx,
        decorationOverlay.themeId,
        decorationOverlay.placements,
        dx,
        dy,
        dw,
        dh,
        true,
      );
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
    for (const s of stickersRef.current) {
      ctx.fillText(s.emoji, (s.xPct / 100) * size, (s.yPct / 100) * size);
    }

    // Bottom celebration ribbon
    ctx.fillStyle = activeFrame.border;
    ctx.fillRect(72, size - 96, size - 144, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      decorationOverlay
        ? decorationOverlay.label[lang]
        : lang === 'yue'
          ? `⭐ 小星星樂園 ${activeFrame.badge}`
          : `⭐ Little Star Play ${activeFrame.badge}`,
      size / 2,
      size - 64,
    );

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedUrl(dataUrl);

    try {
      await savePhoto({
        id: `photo_${Date.now()}`,
        dataUrl,
        frameId: decorationOverlay ? `decor_${decorationOverlay.themeId}` : frameId,
        createdAt: Date.now(),
      });
      onPhotoSaved();
    } catch {
      // ignore storage errors so preview still renders
    }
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
          {/* Always keep <video> mounted when camera is available so Retake shows live video immediately */}
          {!cameraError ? (
            <video
              ref={videoRef}
              data-testid="photobooth-video"
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          ) : !capturedUrl ? (
            decorationOverlay ? (
              <div className="w-full h-full flex flex-col items-start justify-start bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950 p-3">
                <span className="text-2xl">✨</span>
                <span className="text-[11px] font-bold text-white/80 mt-1 text-left max-w-[110px]">
                  {tUi('cameraFallback', lang)}
                </span>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-sky-200 via-pink-100 to-yellow-100 p-4">
                <span className="text-7xl mb-2">{activeFrame.badge}</span>
                <span className="text-xs font-bold text-slate-600">{tUi('cameraFallback', lang)}</span>
              </div>
            )
          ) : null}

          {/* Live overlays while framing */}
          {!capturedUrl && (
            <>
              {/* Live decorated creation overlay */}
              {decorationOverlay && decorPosition !== 'hidden' && (
                <div
                  data-testid="photobooth-decoration-overlay"
                  className={`pointer-events-none absolute bottom-1 z-[5] w-[46%] h-[62%] drop-shadow-xl transition-all ${
                    decorPosition === 'right' ? 'right-1' : 'left-1'
                  }`}
                >
                  <DecoratedSceneSvg
                    themeId={decorationOverlay.themeId}
                    placements={decorationOverlay.placements}
                    litUp={true}
                    transparentBg={true}
                    className="w-full h-full"
                  />
                </div>
              )}

              {/* Interactive live sticker overlay (tap to remove) */}
              {stickers.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`photobooth-sticker-${s.id}`}
                  data-sticker-emoji={s.emoji}
                  aria-label={`${tUi('removeSticker', lang)} ${s.emoji}`}
                  title={`${tUi('removeSticker', lang)} ${s.emoji}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleRemoveSticker(s.id);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveSticker(s.id);
                  }}
                  className="absolute z-10 w-12 h-12 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full text-4xl leading-none drop-shadow cursor-pointer select-none touch-manipulation transition-transform hover:scale-110 hover:bg-white/30 active:scale-90 focus:outline-none focus:ring-2 focus:ring-pink-400"
                  style={{ left: `${s.xPct}%`, top: `${s.yPct}%` }}
                >
                  {s.emoji}
                </button>
              ))}
            </>
          )}

          {/* Captured photo overlays the live video without unmounting it */}
          {capturedUrl && (
            <img
              src={capturedUrl}
              alt="Captured selfie"
              data-testid="photobooth-captured-img"
              className="absolute inset-0 z-20 w-full h-full object-cover"
            />
          )}

          {flash && <div className="absolute inset-0 z-30 pointer-events-none bg-white/90" />}
        </div>

        {!capturedUrl ? (
          <>
            {/* Decoration Position Controls when opened from DecorateTurnGame */}
            {decorationOverlay && (
              <div
                className="flex items-center justify-center gap-1.5 mb-2.5"
                role="group"
                aria-label="Decoration position"
              >
                {(['left', 'right', 'hidden'] as DecorPosition[]).map((pos) => {
                  const active = decorPosition === pos;
                  const labelKey =
                    pos === 'left'
                      ? 'selfieDecorLeft'
                      : pos === 'right'
                        ? 'selfieDecorRight'
                        : 'selfieDecorHide';
                  return (
                    <button
                      key={pos}
                      type="button"
                      data-testid={`selfie-decor-pos-${pos}`}
                      onPointerDown={() => {
                        playPop(2);
                        setDecorPosition(pos);
                      }}
                      className={`px-3 py-1 rounded-xl font-black text-xs border-2 cursor-pointer transition-all ${
                        active
                          ? 'bg-emerald-500 text-white border-emerald-600 shadow'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-emerald-50'
                      }`}
                    >
                      {pos === 'left' ? '⬅️ ' : pos === 'right' ? '➡️ ' : '🙈 '}
                      {tUi(labelKey, lang)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Frame Selector */}
            <div className="flex flex-wrap justify-center gap-2 mb-3">
              {frames.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onPointerDown={() => {
                    playPop(2);
                    setFrameId(f.id);
                  }}
                  className={`px-3 py-2 rounded-2xl font-black text-xs sm:text-sm border-2 cursor-pointer transition-all ${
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
              {stickerPalette.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  data-testid={`photobooth-add-sticker-${emoji}`}
                  onPointerDown={() => handleAddSticker(emoji)}
                  className="kid-btn w-11 h-11 rounded-2xl bg-yellow-100 border-2 border-yellow-300 text-2xl flex items-center justify-center cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {stickers.length > 0 && (
              <p
                data-testid="photobooth-sticker-remove-hint"
                className="text-[11px] font-bold text-slate-500 -mt-2 mb-3"
              >
                {tUi('tapStickerToRemove', lang)}
              </p>
            )}

            {/* Big Snap Button */}
            <button
              type="button"
              data-testid="photobooth-snap-btn"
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
              data-testid="photobooth-retake-btn"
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
