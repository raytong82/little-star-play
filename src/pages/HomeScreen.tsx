import React, { useEffect, useRef, useState } from 'react';
import { Camera, Images, Minus, Plus, Settings, Star, Timer, Trash2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import {
  GameId,
  MAX_BUBBLE_DURATION_SECONDS,
  MIN_BUBBLE_DURATION_SECONDS,
  MascotId,
  ProgressState,
} from '../storage/progressStore';
import { MASCOT_META, MascotSvg } from '../components/Mascots';
import { playPop } from '../audio/sfx';

interface HomeScreenProps {
  progress: ProgressState;
  bubbleDurationSeconds: number;
  onChangeBubbleDuration: (seconds: number) => void;
  onSelectGame: (game: GameId) => void;
  onSelectMascot: (mascot: MascotId) => void;
  onOpenAvatarCamera: () => void;
  onOpenPhotoBooth: () => void;
  onOpenPhotoAlbum: () => void;
  onResetProgress: () => void;
}

const BUBBLE_DURATION_PRESETS = [10, 20, 30, 45, 60];

const GAME_CARDS: {
  id: GameId;
  titleKey: UiTextKey;
  emoji: string;
  gradient: string;
  border: string;
}[] = [
  {
    id: 'numbers',
    titleKey: 'numbers',
    emoji: '🔢',
    gradient: 'from-amber-300 to-orange-400',
    border: 'border-orange-500',
  },
  {
    id: 'colors',
    titleKey: 'colors',
    emoji: '🎈',
    gradient: 'from-pink-300 to-rose-400',
    border: 'border-rose-500',
  },
  {
    id: 'shapes',
    titleKey: 'shapes',
    emoji: '⭐',
    gradient: 'from-emerald-300 to-teal-400',
    border: 'border-teal-500',
  },
  {
    id: 'comparison',
    titleKey: 'comparison',
    emoji: '🐘',
    gradient: 'from-violet-300 to-purple-400',
    border: 'border-purple-500',
  },
  {
    id: 'animals',
    titleKey: 'animals',
    emoji: '🐶',
    gradient: 'from-sky-300 to-blue-400',
    border: 'border-blue-500',
  },
  {
    id: 'butterfly',
    titleKey: 'butterfly',
    emoji: '🦋',
    gradient: 'from-cyan-300 via-sky-300 to-indigo-400',
    border: 'border-indigo-500',
  },
  {
    id: 'party',
    titleKey: 'party',
    emoji: '🌈',
    gradient: 'from-fuchsia-300 via-pink-300 to-amber-300',
    border: 'border-fuchsia-500',
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  progress,
  bubbleDurationSeconds,
  onChangeBubbleDuration,
  onSelectGame,
  onSelectMascot,
  onOpenAvatarCamera,
  onOpenPhotoBooth,
  onOpenPhotoAlbum,
  onResetProgress,
}) => {
  const { lang, speak } = useLanguage();
  const [showParentDrawer, setShowParentDrawer] = useState(false);
  const [resetMessage, setResetMessage] = useState(false);
  const holdTimerRef = useRef<number | null>(null);

  // Track pointer movement + short mount cooldown so quitting a game or scrolling never accidentally launches a game
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const didScrollRef = useRef(false);
  const readyForTapRef = useRef(false);

  useEffect(() => {
    readyForTapRef.current = false;
    const timer = window.setTimeout(() => {
      readyForTapRef.current = true;
    }, 450);
    speak('welcome', true);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleContainerPointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    didScrollRef.current = false;
  };

  const handleContainerPointerMove = (e: React.PointerEvent) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 10 || dy > 10) {
      didScrollRef.current = true;
    }
  };

  const handleParentHoldStart = () => {
    holdTimerRef.current = window.setTimeout(() => {
      playPop(2);
      setShowParentDrawer(true);
    }, 1500);
  };

  const handleParentHoldEnd = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  return (
    <div
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-3 sm:px-6 py-3 sm:py-4 overflow-y-auto touch-pan-y"
    >
      {/* Hero Banner: Kid Selfie Avatar + Active Mascot + Mascot Picker */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 bg-white/85 backdrop-blur-sm rounded-[2rem] border-4 border-sky-200 shadow-md px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          {/* Kid Selfie Avatar Button */}
          <button
            type="button"
            onClick={() => {
              if (didScrollRef.current) return;
              playPop(2);
              onOpenAvatarCamera();
            }}
            className="kid-btn relative w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-yellow-100 border-4 border-yellow-400 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer"
            title={tUi('myAvatar', lang)}
            aria-label={tUi('myAvatar', lang)}
          >
            {progress.avatarDataUrl ? (
              <img
                src={progress.avatarDataUrl}
                alt="Kid avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <Camera className="w-7 h-7 sm:w-8 sm:h-8 text-amber-600" />
            )}
            <span className="absolute bottom-0 right-0 bg-pink-500 text-white rounded-full p-1 shadow">
              <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </span>
          </button>

          {/* Active Mascot */}
          <button
            type="button"
            onClick={() => {
              if (didScrollRef.current) return;
              playPop(3);
              speak(MASCOT_META[progress.mascot].voiceId, false);
            }}
            className="flex items-center gap-2 cursor-pointer"
          >
            <MascotSvg id={progress.mascot} mood="happy" size={68} />
            <div className="text-left">
              <div className="text-xs sm:text-sm font-extrabold text-sky-500">
                {MASCOT_META[progress.mascot].name[lang]}
              </div>
              <div className="text-base sm:text-xl font-black text-sky-900">
                {tUi('pickGame', lang)}
              </div>
            </div>
          </button>
        </div>

        {/* Mascot Buddy Switcher */}
        <div className="flex items-center gap-2">
          {(['finny', 'mimi', 'pip'] as MascotId[]).map((mId) => (
            <button
              key={mId}
              type="button"
              onClick={() => {
                if (didScrollRef.current) return;
                playPop(2);
                onSelectMascot(mId);
                speak(MASCOT_META[mId].voiceId, false);
              }}
              className={`rounded-2xl p-1.5 border-2 transition-all cursor-pointer ${
                progress.mascot === mId
                  ? 'bg-yellow-100 border-amber-400 scale-110 shadow'
                  : 'bg-slate-50 border-slate-200 opacity-80 hover:opacity-100'
              }`}
              aria-label={MASCOT_META[mId].name[lang]}
            >
              <MascotSvg id={mId} size={40} />
            </button>
          ))}
        </div>
      </div>

      {/* 7 Big Educational Game Cards — uses onClick + scroll guard so dragging/scrolling never enters a game by mistake */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 w-full my-3">
        {GAME_CARDS.map((card) => {
          const stars = progress.starsByGame[card.id] || 0;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                if (!readyForTapRef.current || didScrollRef.current) return;
                playPop(2);
                onSelectGame(card.id);
              }}
              className={`kid-btn relative flex flex-col items-center justify-center gap-1.5 rounded-[2rem] bg-gradient-to-br ${card.gradient} border-4 ${card.border} py-4 sm:py-6 px-3 text-white cursor-pointer touch-pan-y`}
            >
              <span className="text-5xl sm:text-6xl drop-shadow">{card.emoji}</span>
              <span className="font-black text-lg sm:text-2xl drop-shadow-sm">
                {tUi(card.titleKey, lang)}
              </span>
              {stars > 0 && (
                <span className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-white/90 text-amber-600 font-black text-xs sm:text-sm px-2.5 py-0.5 shadow">
                  <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
                  {stars}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Fun Bar: Selfie Booth, Album, Parent Settings (Hold 1.5s) */}
      <div className="w-full flex items-center justify-between gap-2 pt-1 pb-2 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              if (didScrollRef.current) return;
              playPop(3);
              onOpenPhotoBooth();
            }}
            className="kid-btn flex items-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm sm:text-lg px-3.5 py-2.5 sm:px-4 sm:py-3 border-4 border-pink-600 cursor-pointer"
          >
            <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
            <span>{tUi('photoBooth', lang)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (didScrollRef.current) return;
              playPop(2);
              onOpenPhotoAlbum();
            }}
            className="kid-btn flex items-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-sm sm:text-lg px-3.5 py-2.5 sm:px-4 sm:py-3 border-4 border-amber-500 cursor-pointer"
          >
            <Images className="w-5 h-5 sm:w-6 sm:h-6" />
            <span>{tUi('photoAlbum', lang)}</span>
          </button>
        </div>

        {/* Hold-protected Parent Settings */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            handleParentHoldStart();
          }}
          onPointerUp={handleParentHoldEnd}
          onPointerLeave={handleParentHoldEnd}
          onPointerCancel={handleParentHoldEnd}
          className="flex items-center gap-1.5 rounded-2xl bg-white/80 text-slate-500 hover:text-slate-700 border-2 border-slate-200 px-3 py-2.5 text-xs sm:text-sm font-bold cursor-pointer"
          title={tUi('holdToOpen', lang)}
        >
          <Settings className="w-4 h-4" />
          <span className="hidden sm:inline">{tUi('holdToOpen', lang)}</span>
        </button>
      </div>

      {/* Parent Settings Modal */}
      {showParentDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="animate-pop-in w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-3xl bg-white border-4 border-slate-200 shadow-2xl p-6 text-center">
            <h3 className="text-xl font-black text-slate-800 mb-2">
              {tUi('parentSettings', lang)}
            </h3>
            <p className="text-sm text-slate-500 mb-4">{tUi('privacyNote', lang)}</p>

            {/* Per-session Bubble Game Countdown Setting */}
            <div className="mb-5 rounded-2xl bg-purple-50 border-2 border-purple-200 p-4 text-left">
              <div className="flex items-center gap-2 text-purple-900 font-black text-sm sm:text-base mb-2.5">
                <Timer className="w-5 h-5 text-purple-500 shrink-0" />
                <span>{tUi('bubbleTimerSetting', lang)}</span>
              </div>

              {/* Quick preset buttons */}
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

              {/* Fine-tuning -5s / +5s stepper */}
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

            {resetMessage && (
              <div className="mb-3 rounded-xl bg-emerald-100 text-emerald-800 font-bold py-2 text-sm">
                {tUi('resetDone', lang)}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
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
              onClick={() => setShowParentDrawer(false)}
              className="w-full rounded-2xl bg-slate-100 text-slate-700 font-bold py-3 cursor-pointer"
            >
              {tUi('close', lang)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
