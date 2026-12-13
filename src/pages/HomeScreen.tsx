import React, { useEffect, useRef, useState } from 'react';
import { Camera, Images, Settings, Star } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import { GameId, MascotId, ProgressState } from '../storage/progressStore';
import { MASCOT_META, MascotSvg } from '../components/Mascots';
import { playPop } from '../audio/sfx';

type HomeCategory = 'all' | 'speech' | '2p' | '1p' | 'touch';
export const HOME_TAB_KEY = 'little_star_home_tab_v1';

function isValidHomeCategory(v: string | null): v is HomeCategory {
  return v === 'all' || v === 'speech' || v === '2p' || v === '1p' || v === 'touch';
}

function loadHomeTab(): HomeCategory {
  if (typeof window === 'undefined') return 'all';
  try {
    const localVal = window.localStorage.getItem(HOME_TAB_KEY);
    if (isValidHomeCategory(localVal)) return localVal;
    const legacyVal = window.sessionStorage.getItem(HOME_TAB_KEY);
    if (isValidHomeCategory(legacyVal)) {
      window.localStorage.setItem(HOME_TAB_KEY, legacyVal);
      window.sessionStorage.removeItem(HOME_TAB_KEY);
      return legacyVal;
    }
  } catch {
    // ignore storage errors
  }
  return 'all';
}

interface HomeScreenProps {
  progress: ProgressState;
  soundCardCount: number;
  onSelectGame: (game: GameId, initialMode?: string) => void;
  onSelectMascot: (mascot: MascotId) => void;
  onOpenAvatarCamera: () => void;
  onOpenPhotoBooth: () => void;
  onOpenPhotoAlbum: () => void;
  onOpenSettings: () => void;
}

const GAME_CARDS: {
  id: GameId;
  titleKey: UiTextKey;
  emoji: string;
  gradient: string;
  border: string;
  sensor?: string;
  categories: ('speech' | '2p' | '1p' | 'touch')[];
  dual1p2p?: boolean;
}[] = [
  {
    id: 'talkplace',
    titleKey: 'talkplace',
    emoji: '🗣️',
    gradient: 'from-emerald-400 via-teal-400 to-cyan-500',
    border: 'border-teal-600',
    sensor: '🗣️',
    categories: ['speech'],
  },
  {
    id: 'numbers',
    titleKey: 'numbers',
    emoji: '🔢',
    gradient: 'from-amber-300 to-orange-400',
    border: 'border-orange-500',
    categories: ['touch'],
  },
  {
    id: 'colors',
    titleKey: 'colors',
    emoji: '🎈',
    gradient: 'from-pink-300 to-rose-400',
    border: 'border-rose-500',
    categories: ['touch'],
  },
  {
    id: 'shapes',
    titleKey: 'shapes',
    emoji: '⭐',
    gradient: 'from-emerald-300 to-teal-400',
    border: 'border-teal-500',
    categories: ['touch'],
  },
  {
    id: 'comparison',
    titleKey: 'comparison',
    emoji: '🐘',
    gradient: 'from-violet-300 to-purple-400',
    border: 'border-purple-500',
    categories: ['touch'],
  },
  {
    id: 'animals',
    titleKey: 'animals',
    emoji: '🐶',
    gradient: 'from-sky-300 to-blue-400',
    border: 'border-blue-500',
    categories: ['touch'],
  },
  {
    id: 'butterfly',
    titleKey: 'butterfly',
    emoji: '🦋',
    gradient: 'from-cyan-300 via-sky-300 to-indigo-400',
    border: 'border-indigo-500',
    categories: ['touch'],
  },
  {
    id: 'party',
    titleKey: 'party',
    emoji: '🌈',
    gradient: 'from-fuchsia-300 via-pink-300 to-amber-300',
    border: 'border-fuchsia-500',
    categories: ['touch'],
  },
  {
    id: 'memory',
    titleKey: 'memory',
    emoji: '🃏',
    gradient: 'from-indigo-400 via-violet-400 to-purple-500',
    border: 'border-indigo-600',
    categories: ['touch'],
  },
  {
    id: 'soundcards',
    titleKey: 'soundcards',
    emoji: '🎵',
    gradient: 'from-orange-300 via-rose-400 to-pink-500',
    border: 'border-rose-600',
    categories: ['touch'],
  },
  {
    id: 'singalong',
    titleKey: 'singalong',
    emoji: '🎤',
    gradient: 'from-pink-400 via-fuchsia-400 to-purple-500',
    border: 'border-fuchsia-600',
    sensor: '🎤',
    categories: ['touch'],
  },
  {
    id: 'whack',
    titleKey: 'whack',
    emoji: '🐹',
    gradient: 'from-lime-400 via-emerald-400 to-green-500',
    border: 'border-emerald-600',
    categories: ['touch'],
  },
  {
    id: 'spotdiff',
    titleKey: 'spotdiff',
    emoji: '🔍',
    gradient: 'from-amber-400 via-yellow-400 to-sky-400',
    border: 'border-amber-500',
    categories: ['touch'],
  },
  {
    id: 'brushteeth',
    titleKey: 'brushteeth',
    emoji: '🪥',
    gradient: 'from-teal-300 via-cyan-400 to-sky-500',
    border: 'border-cyan-600',
    sensor: '📷',
    categories: ['1p'],
  },
  {
    id: 'fingermatch',
    titleKey: 'fingermatch',
    emoji: '🖐️',
    gradient: 'from-amber-300 via-orange-400 to-rose-400',
    border: 'border-orange-500',
    sensor: '📷',
    categories: ['1p'],
  },
  {
    id: 'posematch',
    titleKey: 'posematch',
    emoji: '🤸',
    gradient: 'from-cyan-400 via-sky-500 to-indigo-500',
    border: 'border-indigo-600',
    sensor: '📷',
    categories: ['1p'],
  },
  {
    id: 'airbubbles',
    titleKey: 'airbubbles',
    emoji: '🫧',
    gradient: 'from-fuchsia-400 via-pink-400 to-purple-500',
    border: 'border-purple-600',
    sensor: '📷',
    categories: ['1p'],
  },
  {
    id: 'colorhunt',
    titleKey: 'colorhunt',
    emoji: '🕵️',
    gradient: 'from-emerald-400 via-teal-400 to-sky-500',
    border: 'border-teal-600',
    sensor: '📷',
    categories: ['1p'],
  },
  {
    id: 'facematch',
    titleKey: 'facematch',
    emoji: '😄',
    gradient: 'from-rose-400 via-pink-500 to-fuchsia-500',
    border: 'border-pink-600',
    sensor: '📷😀',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'magicblow',
    titleKey: 'magicblow',
    emoji: '🌬️',
    gradient: 'from-sky-300 via-cyan-400 to-teal-400',
    border: 'border-teal-500',
    sensor: '🎤👥',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'freezedance',
    titleKey: 'freezedance',
    emoji: '🚦',
    gradient: 'from-lime-400 via-emerald-400 to-cyan-500',
    border: 'border-emerald-600',
    sensor: '📷👥',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'airxylophone',
    titleKey: 'airxylophone',
    emoji: '🎵',
    gradient: 'from-violet-400 via-purple-500 to-fuchsia-500',
    border: 'border-violet-600',
    sensor: '📷👥',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'feedmascot',
    titleKey: 'feedmascot',
    emoji: '🍎',
    gradient: 'from-orange-400 via-rose-400 to-red-500',
    border: 'border-rose-600',
    sensor: '📷😀',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'balloonpong',
    titleKey: 'balloonpong',
    emoji: '🎈',
    gradient: 'from-sky-400 via-indigo-400 to-pink-400',
    border: 'border-indigo-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
  {
    id: 'highfive',
    titleKey: 'highfive',
    emoji: '✋',
    gradient: 'from-yellow-300 via-amber-400 to-pink-400',
    border: 'border-amber-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
  {
    id: 'bubblewash',
    titleKey: 'bubblewash',
    emoji: '🫧',
    gradient: 'from-cyan-300 via-sky-400 to-emerald-400',
    border: 'border-cyan-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
  {
    id: 'twinpeekaboo',
    titleKey: 'twinpeekaboo',
    emoji: '🙈',
    gradient: 'from-rose-400 via-red-400 to-amber-300',
    border: 'border-rose-500',
    sensor: '📷😀😀',
    categories: ['2p'],
  },
  {
    id: 'rowboat',
    titleKey: 'rowboat',
    emoji: '🚣',
    gradient: 'from-cyan-400 via-sky-400 to-blue-500',
    border: 'border-sky-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
  {
    id: 'hatstack',
    titleKey: 'hatstack',
    emoji: '🍦',
    gradient: 'from-pink-300 via-amber-200 to-sky-300',
    border: 'border-pink-400',
    sensor: '📷😀😀',
    categories: ['2p'],
  },
  {
    id: 'butterflyland',
    titleKey: 'butterflyland',
    emoji: '🦋',
    gradient: 'from-teal-300 via-emerald-300 to-lime-300',
    border: 'border-teal-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
  {
    id: 'reachfireworks',
    titleKey: 'reachfireworks',
    emoji: '🎆',
    gradient: 'from-indigo-500 via-purple-500 to-pink-500',
    border: 'border-indigo-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
  {
    id: 'catchstars',
    titleKey: 'catchstars',
    emoji: '🧺',
    gradient: 'from-amber-300 via-yellow-300 to-sky-400',
    border: 'border-amber-500',
    sensor: '📷👥',
    categories: ['2p'],
  },
];

const CATEGORY_TABS: { id: HomeCategory; emoji: string; labelKey: UiTextKey }[] = [
  { id: 'all', emoji: '⭐', labelKey: 'tabAll' },
  { id: 'speech', emoji: '🗣️', labelKey: 'tabSpeech' },
  { id: '2p', emoji: '👥', labelKey: 'tab2P' },
  { id: '1p', emoji: '📷', labelKey: 'tab1P' },
  { id: 'touch', emoji: '👆', labelKey: 'tabTouch' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  progress,
  soundCardCount,
  onSelectGame,
  onSelectMascot,
  onOpenAvatarCamera,
  onOpenPhotoBooth,
  onOpenPhotoAlbum,
  onOpenSettings,
}) => {
  const { lang, speak } = useLanguage();
  const [tab, setTab] = useState<HomeCategory>(() => loadHomeTab());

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

  const handleSelectTab = (next: HomeCategory) => {
    if (didScrollRef.current) return;
    playPop(2);
    setTab(next);
    try {
      window.localStorage.setItem(HOME_TAB_KEY, next);
      window.sessionStorage.removeItem(HOME_TAB_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const visibleCards =
    tab === 'all' ? GAME_CARDS : GAME_CARDS.filter((c) => c.categories.includes(tab));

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

      {/* Category Filter Tabs */}
      <div
        className="w-full flex items-center gap-1.5 sm:gap-2.5 overflow-x-auto py-2 px-1 shrink-0"
        role="tablist"
        aria-label="Game categories"
      >
        {CATEGORY_TABS.map((ct) => {
          const count =
            ct.id === 'all'
              ? GAME_CARDS.length
              : GAME_CARDS.filter((c) =>
                  c.categories.includes(ct.id as 'speech' | '2p' | '1p' | 'touch'),
                ).length;
          const active = tab === ct.id;
          return (
            <button
              key={ct.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectTab(ct.id)}
              className={`kid-btn inline-flex items-center gap-1.5 rounded-2xl px-3 sm:px-4 py-1.5 sm:py-2 font-black text-xs sm:text-base border-2 cursor-pointer shrink-0 transition-all ${
                active
                  ? 'bg-sky-500 text-white border-sky-600 shadow-md scale-[1.03]'
                  : 'bg-white/90 text-sky-900 border-sky-200 hover:bg-sky-50'
              }`}
            >
              <span>{ct.emoji}</span>
              <span>{tUi(ct.labelKey, lang)}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] sm:text-xs font-extrabold ${
                  active ? 'bg-white/25 text-white' : 'bg-sky-100 text-sky-700'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Educational Game Cards — uses onClick + scroll guard so dragging/scrolling never enters a game by mistake */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 w-full mb-3">
        {visibleCards.map((card) => {
          const stars = progress.starsByGame[card.id] || 0;
          const initialMode = card.dual1p2p
            ? tab === '2p'
              ? '2p'
              : tab === '1p'
                ? '1p'
                : undefined
            : undefined;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                if (!readyForTapRef.current || didScrollRef.current) return;
                playPop(2);
                onSelectGame(card.id, initialMode);
              }}
              className={`kid-btn relative flex flex-col items-center justify-center gap-1.5 rounded-[2rem] bg-gradient-to-br ${card.gradient} border-4 ${card.border} py-4 sm:py-6 px-3 text-white cursor-pointer touch-pan-y`}
            >
              <span className="text-5xl sm:text-6xl drop-shadow">{card.emoji}</span>
              <span className="font-black text-lg sm:text-2xl drop-shadow-sm text-center leading-tight">
                {tUi(card.titleKey, lang)}
              </span>
              {card.sensor && (
                <span className="absolute top-2.5 left-2.5 rounded-full bg-white/85 px-2 py-0.5 text-xs sm:text-sm shadow">
                  {card.sensor}
                </span>
              )}
              {card.id === 'soundcards' && soundCardCount > 0 && (
                <span className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-white/90 text-rose-600 font-black text-xs sm:text-sm px-2.5 py-0.5 shadow">
                  🎵 {soundCardCount}
                </span>
              )}
              {card.id !== 'soundcards' && stars > 0 && (
                <span className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-white/90 text-amber-600 font-black text-xs sm:text-sm px-2.5 py-0.5 shadow">
                  <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
                  {stars}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Fun Bar: Selfie Booth, Album, Parent Settings */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1 pb-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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

        {/* Parent Settings Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (didScrollRef.current) return;
            playPop(2);
            onOpenSettings();
          }}
          className="kid-btn flex items-center gap-2 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 border-4 border-slate-300 px-4 py-2.5 sm:px-5 sm:py-3 text-sm sm:text-lg font-black cursor-pointer shrink-0"
          title={tUi('parentSettings', lang)}
          aria-label={tUi('parentSettings', lang)}
        >
          <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-slate-600 shrink-0" />
          <span>{tUi('settingsBtn', lang)}</span>
        </button>
      </div>
    </div>
  );
};
