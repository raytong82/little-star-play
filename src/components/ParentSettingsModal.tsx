import React, { useEffect, useRef, useState } from 'react';
import {
  ImagePlus,
  LayoutGrid,
  Minus,
  Music,
  Play,
  Plus,
  Square,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import {
  MAX_BUBBLE_DURATION_SECONDS,
  MAX_MEMORY_PAIRS,
  MIN_BUBBLE_DURATION_SECONDS,
  MIN_MEMORY_PAIRS,
} from '../storage/progressStore';
import { SessionSoundCard } from '../storage/sessionSoundCards';
import { playPop } from '../audio/sfx';

interface ParentSettingsModalProps {
  open: boolean;
  bubbleDurationSeconds: number;
  memoryPairs: number;
  soundCards: SessionSoundCard[];
  onChangeBubbleDuration: (seconds: number) => void;
  onChangeMemoryPairs: (pairs: number) => void;
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onDeleteSoundCard: (id: string) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const BUBBLE_DURATION_PRESETS = [10, 20, 30, 45, 60];
const MEMORY_PAIR_PRESETS = [2, 3, 4, 5, 6];

export const ParentSettingsModal: React.FC<ParentSettingsModalProps> = ({
  open,
  bubbleDurationSeconds,
  memoryPairs,
  soundCards,
  onChangeBubbleDuration,
  onChangeMemoryPairs,
  onAddSoundCard,
  onDeleteSoundCard,
  onResetProgress,
  onClose,
}) => {
  const { lang } = useLanguage();
  const [resetMessage, setResetMessage] = useState(false);

  // Sound card upload form state
  const [cardLabel, setCardLabel] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'saving' | 'added' | 'error'>('idle');
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPreviewPlayingId(null);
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
      setUploadStatus('idle');
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stopPreviewAudio();
    };
  }, []);

  if (!open) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-md max-h-[90dvh] overflow-y-auto touch-pan-y rounded-3xl bg-white border-4 border-slate-200 shadow-2xl p-5 sm:p-6 text-center">
        <h3 className="text-xl font-black text-slate-800 mb-1.5">
          {tUi('parentSettings', lang)}
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 mb-4">{tUi('privacyNote', lang)}</p>

        {/* 1. Per-session Bubble Game Countdown Setting */}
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
        </div>

        {/* 3. Custom Sound Cards (Session Only, Private) */}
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

          <div className="grid grid-cols-2 gap-2 mb-2.5">
            {/* Photo picker */}
            <label className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2 py-2.5 text-center cursor-pointer">
              {imagePreviewUrl ? (
                <img
                  src={imagePreviewUrl}
                  alt="Preview"
                  className="w-10 h-10 rounded-lg object-cover border border-rose-200"
                />
              ) : (
                <ImagePlus className="w-6 h-6 text-rose-500" />
              )}
              <span className="text-xs font-black text-rose-900 truncate max-w-full">
                {imageFile ? imageFile.name : tUi('uploadPhoto', lang)}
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

            {/* Sound picker */}
            <label className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white border-2 border-dashed border-rose-300 hover:border-rose-400 px-2 py-2.5 text-center cursor-pointer">
              <Music className="w-6 h-6 text-rose-500" />
              <span className="text-xs font-black text-rose-900 truncate max-w-full">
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
          </div>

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
                          onClick={() => handleDeleteCard(card.id)}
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
            stopPreviewAudio();
            onResetProgress();
            setResetMessage(true);
            window.setTimeout(() => setResetMessage(false), 2000);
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
            onClose();
          }}
          className="w-full rounded-2xl bg-slate-100 text-slate-700 font-bold py-3 cursor-pointer"
        >
          {tUi('close', lang)}
        </button>
      </div>
    </div>
  );
};
