import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Heart, Images, Pin, Sparkles, Star } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { GameId, MascotId, ProgressState } from '../storage/progressStore';
import {
  CATEGORY_TABS,
  GameCardDef,
  HomeCategory,
  getEnabledCatalog,
  getSensorBadgeText,
  getTodaysPicks,
  isValidHomeCategory,
} from '../data/gameCatalog';
import { DECORATE_THEME_BY_ID } from '../data/decorateThemes';
import { GameThumbnail } from '../components/GameThumbnail';
import { MASCOT_META, MascotSvg } from '../components/Mascots';
import { playFanfare, playPop } from '../audio/sfx';

export const HOME_TAB_KEY = 'little_star_home_tab_v1';
export type { HomeCategory };

export function loadHomeTab(): HomeCategory {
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

type QuickTab = 'fav' | 'recent' | 'today';
type AllSubFilter = 'all' | 'ar_dressup' | 'hunt_peek' | 'creative_music';

const SUB_FILTER_IDS: Record<Exclude<AllSubFilter, 'all'>, GameId[]> = {
  ar_dressup: [
    'careerplay',
    'armasks',
    'facematch',
    'hatstack',
    'feedmascot',
    'headboop',
    'brushteeth',
    'posematch',
  ],
  hunt_peek: [
    'flashlight',
    'nightflyers',
    'peeklens',
    'twinpeekaboo',
    'colorhunt',
    'spotdiff',
    'bubblewash',
    'bugswat',
    'frogtongue',
    'whack',
    'airbubbles',
  ],
  creative_music: [
    'butterfly',
    'decorate',
    'rhythmband',
    'airxylophone',
    'singalong',
    'voiceecho',
    'fingertrace',
    'soundcards',
    'pizzachef',
    'icecream',
    'weatherdress',
  ],
};

interface HomeScreenProps {
  progress: ProgressState;
  soundCardCount: number;
  activeTab: HomeCategory;
  onSelectTab: (tab: HomeCategory) => void;
  onSelectGame: (game: GameId, initialMode?: string) => void;
  onSelectMascot: (mascot: MascotId) => void;
  onToggleFavorite: (game: GameId) => void;
  onCelebrateSharedGoal: () => void;
  onOpenAvatarCamera: () => void;
  onOpenPhotoBooth: () => void;
  onOpenPhotoAlbum: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  progress,
  soundCardCount,
  activeTab,
  onSelectTab,
  onSelectGame,
  onSelectMascot,
  onToggleFavorite,
  onCelebrateSharedGoal,
  onOpenAvatarCamera,
  onOpenPhotoBooth,
  onOpenPhotoAlbum,
}) => {
  const { lang, speak } = useLanguage();
  const [quickTab, setQuickTab] = useState<QuickTab>(() => {
    if (progress.favoriteGames.length > 0) return 'fav';
    if (progress.recentGames.length > 0) return 'recent';
    return 'today';
  });
  const [subFilter, setSubFilter] = useState<AllSubFilter>('all');
  const [editFavorites, setEditFavorites] = useState(false);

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

  useEffect(() => {
    setSubFilter('all');
  }, [activeTab]);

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

  const handleTabClick = (next: HomeCategory) => {
    if (didScrollRef.current) return;
    playPop(2);
    setSubFilter('all');
    onSelectTab(next);
  };

  const enabledCatalog = useMemo(() => {
    const raw = getEnabledCatalog(
      progress.enabledDecorateThemes,
      progress.disabledGames,
      progress.gameOrder,
    );
    if (progress.enabledDecorateThemes.length !== 1) return raw;
    const soloTheme = DECORATE_THEME_BY_ID[progress.enabledDecorateThemes[0]];
    return raw.map((card) =>
      card.id === 'decorate'
        ? {
            ...card,
            titleKey: soloTheme.titleKey,
            emoji: soloTheme.emoji,
            gradient: soloTheme.cardGradient,
            border: soloTheme.cardBorder,
          }
        : card,
    );
  }, [progress.enabledDecorateThemes, progress.disabledGames, progress.gameOrder]);

  const enabledCardById = useMemo(() => {
    const map = new Map<GameId, GameCardDef>();
    enabledCatalog.forEach((c) => map.set(c.id, c));
    return map;
  }, [enabledCatalog]);

  const enabledFavoriteCount = useMemo(
    () => progress.favoriteGames.filter((id) => enabledCardById.has(id)).length,
    [progress.favoriteGames, enabledCardById],
  );

  const todaysPicks = useMemo(() => getTodaysPicks(new Date(), enabledCatalog), [enabledCatalog]);

  const quickCards: GameCardDef[] = useMemo(() => {
    if (quickTab === 'fav') {
      return progress.favoriteGames
        .map((id) => enabledCardById.get(id))
        .filter((c): c is GameCardDef => Boolean(c));
    }
    if (quickTab === 'recent') {
      return progress.recentGames
        .map((id) => enabledCardById.get(id))
        .filter((c): c is GameCardDef => Boolean(c));
    }
    return todaysPicks;
  }, [quickTab, progress.favoriteGames, progress.recentGames, enabledCardById, todaysPicks]);

  const visibleCards = useMemo(() => {
    const base =
      activeTab === 'all'
        ? enabledCatalog
        : enabledCatalog.filter((c) => c.categories.includes(activeTab));

    const filtered =
      activeTab === 'all' && subFilter !== 'all'
        ? base.filter((c) => SUB_FILTER_IDS[subFilter].includes(c.id))
        : base;

    if (activeTab === 'all' && progress.favoriteGames.length > 0) {
      const favSet = new Set(progress.favoriteGames);
      return [
        ...filtered.filter((c) => favSet.has(c.id)),
        ...filtered.filter((c) => !favSet.has(c.id)),
      ];
    }
    return filtered;
  }, [activeTab, enabledCatalog, subFilter, progress.favoriteGames]);

  const launchCard = (card: GameCardDef, fromTab?: HomeCategory) => {
    if (!readyForTapRef.current || didScrollRef.current) return;
    if (editFavorites) {
      playPop(3);
      onToggleFavorite(card.id);
      return;
    }
    playPop(2);
    let initialMode: string | undefined;
    if (card.supportsTurnMode && fromTab === 'turn') {
      initialMode = 'turns';
    } else if (card.dual1p2p) {
      initialMode = fromTab === '2p' ? '2p' : fromTab === '1p' ? '1p' : undefined;
    }
    onSelectGame(card.id, initialMode);
  };

  // Shared 20-star goal progress
  const completedGoals = Math.floor(progress.totalStars / 20);
  const hasMilestoneReady = completedGoals > progress.sharedGoalCelebratedLevel;
  const goalProgress = hasMilestoneReady ? 20 : progress.totalStars % 20;
  const goalPct = Math.min(100, Math.round((goalProgress / 20) * 100));

  const handleCelebrateGoal = () => {
    if (didScrollRef.current || !hasMilestoneReady) return;
    playFanfare();
    speak('shared_goal_yay', false);
    confetti({ particleCount: 95, spread: 85, origin: { y: 0.45 } });
    onCelebrateSharedGoal();
  };

  return (
    <div
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      className="flex flex-col h-full w-full max-w-4xl mx-auto px-2.5 sm:px-6 pt-1.5 portrait:pt-1.5 sm:pt-3"
    >
      {/* Scrollable Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y space-y-2 portrait:space-y-1.5 pb-2 pr-0.5">
        {/* Hero Banner + Shared 20-Star Goal */}
        <div className="w-full bg-white/85 backdrop-blur-sm rounded-[1.5rem] sm:rounded-[1.75rem] border-3 sm:border-4 border-sky-200 shadow-md px-3 py-2 portrait:px-3 portrait:py-1.5 sm:px-4 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Kid Selfie Avatar Button */}
              <button
                type="button"
                onClick={() => {
                  if (didScrollRef.current) return;
                  playPop(2);
                  onOpenAvatarCamera();
                }}
                className="kid-btn relative w-11 h-11 portrait:w-11 portrait:h-11 sm:w-16 sm:h-16 rounded-full bg-yellow-100 border-3 sm:border-4 border-yellow-400 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer"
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
                  <Camera className="w-5 h-5 sm:w-7 sm:h-7 text-amber-600" />
                )}
                <span className="absolute bottom-0 right-0 bg-pink-500 text-white rounded-full p-0.5 sm:p-1 shadow">
                  <Camera className="w-3 h-3" />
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
                <MascotSvg id={progress.mascot} mood="happy" size={56} className="w-10 h-10 portrait:w-10 portrait:h-10 sm:w-14 sm:h-14" />
                <div className="text-left">
                  <div className="text-xs font-extrabold text-sky-500">
                    {MASCOT_META[progress.mascot].name[lang]}
                  </div>
                  <div className="text-sm sm:text-lg font-black text-sky-900">
                    {tUi('pickGame', lang)}
                  </div>
                </div>
              </button>
            </div>

            {/* Mascot Buddy Switcher */}
            <div className="flex items-center gap-1.5 sm:gap-2">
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
                  className={`rounded-2xl p-1 border-2 transition-all cursor-pointer ${
                    progress.mascot === mId
                      ? 'bg-yellow-100 border-amber-400 scale-105 shadow'
                      : 'bg-slate-50 border-slate-200 opacity-80 hover:opacity-100'
                  }`}
                  aria-label={MASCOT_META[mId].name[lang]}
                >
                  <MascotSvg id={mId} size={34} />
                </button>
              ))}
            </div>
          </div>

          {/* Shared 20-Star Twin Goal Bar */}
          <div
            data-testid="shared-goal-bar"
            className="mt-1.5 pt-1.5 border-t border-sky-100 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex-1 min-w-[180px]">
              <div className="flex items-center justify-between text-[11px] sm:text-xs font-black text-amber-800 mb-1">
                <span>👭 {tUi('sharedGoalLabel', lang)}</span>
                <span>⭐ {goalProgress} / 20</span>
              </div>
              <div className="w-full h-3 rounded-full bg-amber-100 border border-amber-300 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-pink-400 via-rose-300 to-yellow-400 transition-all duration-500"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>

            {hasMilestoneReady ? (
              <button
                type="button"
                data-testid="shared-goal-celebrate-btn"
                onClick={handleCelebrateGoal}
                className="kid-btn flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-amber-400 text-white font-black text-xs sm:text-sm px-3 py-1.5 border-2 border-pink-600 animate-pulse cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{tUi('sharedGoalCelebrate', lang)}</span>
              </button>
            ) : (
              <span className="text-[11px] font-bold text-slate-500 hidden sm:inline">
                {tUi('sharedGoalNext', lang)}
              </span>
            )}
          </div>
        </div>

        {/* Quick-Access Shelf: Favorites / Recent / Today's Picks */}
        <div
          data-testid="quick-picks-shelf"
          className="w-full rounded-[1.5rem] bg-white/85 border-3 sm:border-4 border-pink-200 shadow-sm px-2.5 py-1.5 portrait:py-1.5 sm:px-3 sm:py-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
            <div className="flex items-center gap-1 sm:gap-1.5" role="tablist" aria-label="Quick picks">
              <button
                type="button"
                role="tab"
                aria-selected={quickTab === 'fav'}
                onClick={() => {
                  if (didScrollRef.current) return;
                  playPop(2);
                  setQuickTab('fav');
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer transition-all ${
                  quickTab === 'fav'
                    ? 'bg-rose-500 text-white border-rose-600 shadow'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                <span>❤️</span>
                <span>{tUi('quickFavs', lang)}</span>
                {enabledFavoriteCount > 0 && (
                  <span className="rounded-full bg-white/25 px-1.5 text-[10px]">
                    {enabledFavoriteCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={quickTab === 'recent'}
                onClick={() => {
                  if (didScrollRef.current) return;
                  playPop(2);
                  setQuickTab('recent');
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer transition-all ${
                  quickTab === 'recent'
                    ? 'bg-sky-500 text-white border-sky-600 shadow'
                    : 'bg-sky-50 text-sky-800 border-sky-200'
                }`}
              >
                <span>🕒</span>
                <span>{tUi('quickRecent', lang)}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={quickTab === 'today'}
                onClick={() => {
                  if (didScrollRef.current) return;
                  playPop(2);
                  setQuickTab('today');
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer transition-all ${
                  quickTab === 'today'
                    ? 'bg-amber-400 text-amber-950 border-amber-500 shadow'
                    : 'bg-amber-50 text-amber-900 border-amber-200'
                }`}
              >
                <span>✨</span>
                <span>{tUi('quickToday', lang)}</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="edit-favorites-btn"
              onClick={() => {
                if (didScrollRef.current) return;
                playPop(2);
                setEditFavorites((v) => !v);
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-black border-2 cursor-pointer transition-all ${
                editFavorites
                  ? 'bg-rose-500 text-white border-rose-600 shadow animate-pulse'
                  : 'bg-slate-50 hover:bg-rose-50 text-slate-700 border-slate-200'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{tUi(editFavorites ? 'doneEditFavs' : 'editFavs', lang)}</span>
            </button>
          </div>

          {quickCards.length === 0 ? (
            <p className="text-xs font-bold text-slate-500 py-1.5 text-center">
              {tUi(quickTab === 'fav' ? 'noFavsHint' : 'noRecentHint', lang)}
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {quickCards.slice(0, 4).map((card) => (
                <button
                  key={`quick-${quickTab}-${card.id}`}
                  type="button"
                  data-testid={`quick-card-${card.id}`}
                  onClick={() => launchCard(card)}
                  className={`kid-btn relative flex items-center justify-center sm:justify-start gap-1.5 rounded-2xl bg-gradient-to-br ${card.gradient} border-2 ${card.border} px-2.5 py-2 text-white cursor-pointer`}
                >
                  <span className="text-2xl sm:text-3xl leading-none shrink-0">{card.emoji}</span>
                  <span className="font-black text-xs sm:text-sm truncate drop-shadow-sm">
                    {tUi(card.titleKey, lang)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Wrapped Category Filter Tabs (no horizontal cut-off) */}
        <div className="w-full space-y-1">
          <div
            className="w-full flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 py-1"
            role="tablist"
            aria-label="Game categories"
          >
            {CATEGORY_TABS.map((ct) => {
              const count =
                ct.id === 'all'
                  ? enabledCatalog.length
                  : enabledCatalog.filter((c) =>
                      c.categories.includes(ct.id as Exclude<HomeCategory, 'all'>),
                    ).length;
              const active = activeTab === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  role="tab"
                  data-testid={`category-tab-${ct.id}`}
                  aria-selected={active}
                  onClick={() => handleTabClick(ct.id)}
                  className={`kid-btn inline-flex items-center gap-1 rounded-2xl px-2.5 sm:px-3.5 py-1.5 font-black text-xs sm:text-sm border-2 cursor-pointer transition-all ${
                    active
                      ? 'bg-sky-500 text-white border-sky-600 shadow-md scale-[1.03]'
                      : 'bg-white/90 text-sky-900 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  <span>{ct.emoji}</span>
                  <span>{tUi(ct.labelKey, lang)}</span>
                  <span
                    data-testid={`category-count-${ct.id}`}
                    className={`rounded-full px-1.5 py-0.5 text-[10px] sm:text-xs font-extrabold ${
                      active ? 'bg-white/25 text-white' : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTab === 'all' && (
            <div
              data-testid="home-subfilter-row"
              className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pb-1"
            >
              {(
                [
                  { id: 'all', emoji: '✨', labelKey: 'subFilterAll' },
                  { id: 'ar_dressup', emoji: '🎭', labelKey: 'subFilterAr' },
                  { id: 'hunt_peek', emoji: '🔦', labelKey: 'subFilterHunt' },
                  { id: 'creative_music', emoji: '🎨', labelKey: 'subFilterCreative' },
                ] as const
              ).map((sf) => {
                const active = subFilter === sf.id;
                return (
                  <button
                    key={sf.id}
                    type="button"
                    data-testid={`subfilter-${sf.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      if (didScrollRef.current) return;
                      playPop(2);
                      setSubFilter(sf.id);
                    }}
                    className={`kid-btn inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-extrabold text-[11px] sm:text-xs border cursor-pointer transition-all ${
                      active
                        ? 'bg-amber-400 text-amber-950 border-amber-500 shadow'
                        : 'bg-white/80 text-sky-800 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    <span>{sf.emoji}</span>
                    <span>{tUi(sf.labelKey, lang)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Educational Game Cards Grid */}
        {visibleCards.length === 0 ? (
          <div
            data-testid="home-empty-category"
            className="w-full rounded-[1.75rem] bg-white/85 border-2 border-sky-200 px-4 py-8 text-center text-sm sm:text-base font-bold text-slate-600 shadow-sm"
          >
            {tUi('homeEmptyCategory', lang)}
          </div>
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 w-full">
          {visibleCards.map((card) => {
            const stars = progress.starsByGame[card.id] || 0;
            const isFav = progress.favoriteGames.includes(card.id);
            const badgeText = getSensorBadgeText(card);
            const soloDecorateThemeId =
              card.id === 'decorate' && progress.enabledDecorateThemes.length === 1
                ? progress.enabledDecorateThemes[0]
                : undefined;

            return (
              <button
                key={card.id}
                type="button"
                data-testid={`game-card-${card.id}`}
                onClick={() => launchCard(card, activeTab)}
                className={`kid-btn relative flex flex-col items-center justify-start gap-1.5 rounded-[2rem] bg-gradient-to-br ${card.gradient} border-4 ${card.border} pt-8 pb-3 px-2.5 sm:pt-9 sm:pb-3.5 sm:px-3 text-white cursor-pointer touch-pan-y ${
                  editFavorites && isFav ? 'ring-4 ring-rose-400' : ''
                }`}
              >
                <div className="w-full aspect-[16/10] rounded-2xl bg-white/95 border-2 border-white/85 shadow-inner overflow-hidden flex items-center justify-center">
                  <GameThumbnail
                    gameId={card.id}
                    decorateThemeId={soloDecorateThemeId}
                    className="w-full h-full"
                  />
                </div>
                <span className="font-black text-sm sm:text-lg drop-shadow-sm text-center leading-tight mt-0.5">
                  {tUi(card.titleKey, lang)}
                </span>

                {/* Standardized Top-Left Sensor/Mode Pill */}
                <span className="absolute top-2.5 left-2.5 rounded-full bg-white/90 text-slate-800 px-2 py-0.5 text-xs sm:text-sm font-black shadow">
                  {badgeText}
                </span>

                {/* Top-Right: Favorite Pin Toggle (in edit mode) or Stars / SoundCard count */}
                {editFavorites ? (
                  <span
                    className={`absolute top-2.5 right-2.5 rounded-full px-2 py-0.5 text-xs sm:text-sm font-black shadow ${
                      isFav ? 'bg-rose-500 text-white' : 'bg-white/90 text-slate-500'
                    }`}
                  >
                    {isFav ? '❤️' : '🤍'}
                  </span>
                ) : card.id === 'soundcards' && soundCardCount > 0 ? (
                  <span className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-white/90 text-rose-600 font-black text-xs sm:text-sm px-2.5 py-0.5 shadow">
                    🎵 {soundCardCount}
                  </span>
                ) : stars > 0 ? (
                  <span className="absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full bg-white/90 text-amber-600 font-black text-xs sm:text-sm px-2.5 py-0.5 shadow">
                    <Star className="w-3.5 h-3.5 fill-yellow-400 text-amber-500" />
                    {stars}
                    {isFav && <Heart className="w-3 h-3 fill-rose-500 text-rose-500 ml-0.5" />}
                  </span>
                ) : isFav ? (
                  <span className="absolute top-2.5 right-2.5 rounded-full bg-white/90 px-1.5 py-0.5 text-xs shadow">
                    ❤️
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        )}
      </div>

      {/* Slim Sticky Bottom Bar: Selfie Booth & Album (always 1 tap away) */}
      <div className="w-full flex items-center justify-center sm:justify-between gap-2.5 py-2 shrink-0 border-t border-sky-200/70 bg-sky-50/60 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => {
            if (didScrollRef.current) return;
            playPop(3);
            onOpenPhotoBooth();
          }}
          className="kid-btn flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm sm:text-base px-4 py-2 border-3 border-pink-600 cursor-pointer"
        >
          <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>{tUi('photoBooth', lang)}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (didScrollRef.current) return;
            playPop(2);
            onOpenPhotoAlbum();
          }}
          className="kid-btn flex-1 sm:flex-initial flex items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-sm sm:text-base px-4 py-2 border-3 border-amber-500 cursor-pointer"
        >
          <Images className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>{tUi('photoAlbum', lang)}</span>
        </button>
      </div>
    </div>
  );
};
