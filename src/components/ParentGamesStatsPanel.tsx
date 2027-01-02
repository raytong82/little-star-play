import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  ChevronsUp,
  Clock,
  EyeOff,
  Play,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { GameId, GameStatsMap } from '../storage/progressStore';
import {
  CATEGORY_TABS,
  GAME_CATALOG,
  HomeCategory,
  getOrderedCatalog,
  isGameEnabled,
} from '../data/gameCatalog';
import { DecorateThemeId } from '../data/decorateThemes';
import {
  formatExactTimestamp,
  formatLastPlayed,
  formatPlayDuration,
} from '../utils/gameStatsFormat';
import { ConfirmDialog } from './ConfirmDialog';
import { playPop } from '../audio/sfx';

type SortMode = 'menu' | 'recent' | 'plays' | 'time';
type FilterMode = HomeCategory | 'disabled';

interface ParentGamesStatsPanelProps {
  gameOrder: GameId[];
  disabledGames: GameId[];
  gameStats: GameStatsMap;
  starsByGame: Record<GameId, number>;
  favoriteGames: GameId[];
  enabledDecorateThemes: DecorateThemeId[];
  onToggleGameEnabled: (gameId: GameId) => void;
  onChangeGameOrder: (nextOrder: GameId[]) => void;
  onResetGameOrder: () => void;
  onEnableAllGames: () => void;
  onResetGameStats: () => void;
}

export const ParentGamesStatsPanel: React.FC<ParentGamesStatsPanelProps> = ({
  gameOrder,
  disabledGames,
  gameStats,
  starsByGame,
  favoriteGames,
  enabledDecorateThemes,
  onToggleGameEnabled,
  onChangeGameOrder,
  onResetGameOrder,
  onEnableAllGames,
  onResetGameStats,
}) => {
  const { lang } = useLanguage();
  const [sortMode, setSortMode] = useState<SortMode>('menu');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [applyNotice, setApplyNotice] = useState(false);
  const [statsClearedNotice, setStatsClearedNotice] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const orderedCatalog = useMemo(() => getOrderedCatalog(gameOrder), [gameOrder]);

  const menuIndexById = useMemo(() => {
    const map = new Map<GameId, number>();
    orderedCatalog.forEach((c, idx) => map.set(c.id, idx));
    return map;
  }, [orderedCatalog]);

  const disabledSet = useMemo(() => new Set(disabledGames), [disabledGames]);
  const favSet = useMemo(() => new Set(favoriteGames), [favoriteGames]);

  const effectiveEnabledCount = useMemo(
    () =>
      orderedCatalog.filter((c) => isGameEnabled(c.id, enabledDecorateThemes, disabledGames))
        .length,
    [orderedCatalog, enabledDecorateThemes, disabledGames],
  );

  const summary = useMemo(() => {
    let totalPlaySeconds = 0;
    let totalPlays = 0;
    let gamesPlayed = 0;
    let mostRecentId: GameId | null = null;
    let mostRecentAt = 0;

    for (const card of orderedCatalog) {
      const s = gameStats[card.id];
      if (!s) continue;
      totalPlaySeconds += s.totalPlaySeconds || 0;
      totalPlays += s.playCount || 0;
      if ((s.playCount || 0) > 0 || (s.totalPlaySeconds || 0) > 0) {
        gamesPlayed += 1;
      }
      if (s.lastPlayedAt && s.lastPlayedAt > mostRecentAt) {
        mostRecentAt = s.lastPlayedAt;
        mostRecentId = card.id;
      }
    }

    return {
      totalPlaySeconds,
      totalPlays,
      gamesPlayed,
      mostRecentCard: mostRecentId
        ? orderedCatalog.find((c) => c.id === mostRecentId) ?? null
        : null,
      mostRecentAt: mostRecentAt > 0 ? mostRecentAt : null,
    };
  }, [orderedCatalog, gameStats]);

  const sortedFullCatalog = useMemo(() => {
    if (sortMode === 'menu') return orderedCatalog;
    return [...orderedCatalog].sort((a, b) => {
      const sa = gameStats[a.id];
      const sb = gameStats[b.id];
      if (sortMode === 'recent') {
        const diff = (sb?.lastPlayedAt ?? 0) - (sa?.lastPlayedAt ?? 0);
        if (diff !== 0) return diff;
      } else if (sortMode === 'plays') {
        const diff = (sb?.playCount ?? 0) - (sa?.playCount ?? 0);
        if (diff !== 0) return diff;
      } else if (sortMode === 'time') {
        const diff = (sb?.totalPlaySeconds ?? 0) - (sa?.totalPlaySeconds ?? 0);
        if (diff !== 0) return diff;
      }
      return (menuIndexById.get(a.id) ?? 0) - (menuIndexById.get(b.id) ?? 0);
    });
  }, [orderedCatalog, sortMode, gameStats, menuIndexById]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleCatalog = useMemo(() => {
    return sortedFullCatalog.filter((card) => {
      if (filterMode === 'disabled') {
        if (!disabledSet.has(card.id)) return false;
      } else if (filterMode !== 'all') {
        if (!card.categories.includes(filterMode)) return false;
      }
      if (normalizedQuery.length > 0) {
        const yueTitle = tUi(card.titleKey, 'yue').toLowerCase();
        const enTitle = tUi(card.titleKey, 'en').toLowerCase();
        if (!yueTitle.includes(normalizedQuery) && !enTitle.includes(normalizedQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [sortedFullCatalog, filterMode, normalizedQuery, disabledSet]);

  const moveGameToTop = (gameId: GameId) => {
    const ids = orderedCatalog.map((c) => c.id);
    const idx = ids.indexOf(gameId);
    if (idx <= 0) return;
    ids.splice(idx, 1);
    ids.unshift(gameId);
    playPop(3);
    onChangeGameOrder(ids);
  };

  const moveGameByOffset = (gameId: GameId, delta: -1 | 1) => {
    const ids = orderedCatalog.map((c) => c.id);
    const idx = ids.indexOf(gameId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= ids.length) return;
    const temp = ids[idx];
    ids[idx] = ids[targetIdx];
    ids[targetIdx] = temp;
    playPop(delta < 0 ? 3 : 1);
    onChangeGameOrder(ids);
  };

  const handleApplySortOrder = () => {
    playPop(3);
    onChangeGameOrder(sortedFullCatalog.map((c) => c.id));
    setSortMode('menu');
    setApplyNotice(true);
    window.setTimeout(() => setApplyNotice(false), 2000);
  };

  const effectiveFilterMode: FilterMode =
    filterMode === 'disabled' && disabledGames.length === 0 ? 'all' : filterMode;

  const displayedCatalog =
    effectiveFilterMode === filterMode
      ? visibleCatalog
      : sortedFullCatalog.filter((card) => {
          if (normalizedQuery.length === 0) return true;
          const yueTitle = tUi(card.titleKey, 'yue').toLowerCase();
          const enTitle = tUi(card.titleKey, 'en').toLowerCase();
          return yueTitle.includes(normalizedQuery) || enTitle.includes(normalizedQuery);
        });

  const activeIsFiltered = effectiveFilterMode !== 'all' || normalizedQuery.length > 0;

  return (
    <div className="space-y-3 text-left">
      {/* Summary Dashboard Card */}
      <div
        data-testid="parent-stats-summary"
        className="rounded-2xl bg-indigo-50 border-2 border-indigo-200 p-3 sm:p-4"
      >
        <div className="flex items-center gap-2 text-indigo-950 font-black text-sm sm:text-base mb-2.5">
          <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600 shrink-0" />
          <span>{tUi('parentTabGames', lang)}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-white/95 border border-indigo-200 px-2.5 py-2">
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">
              {tUi('gamesStatsTotalTime', lang)}
            </div>
            <div
              data-testid="stats-total-time"
              className="text-sm sm:text-base font-black text-indigo-900 mt-0.5 truncate"
            >
              {formatPlayDuration(summary.totalPlaySeconds, lang)}
            </div>
          </div>

          <div className="rounded-xl bg-white/95 border border-indigo-200 px-2.5 py-2">
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">
              {tUi('gamesStatsTotalPlays', lang)}
            </div>
            <div
              data-testid="stats-total-plays"
              className="text-sm sm:text-base font-black text-indigo-900 mt-0.5"
            >
              {summary.totalPlays}
            </div>
          </div>

          <div className="rounded-xl bg-white/95 border border-indigo-200 px-2.5 py-2">
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">
              {tUi('gamesStatsGamesPlayed', lang)}
            </div>
            <div
              data-testid="stats-games-played"
              className="text-sm sm:text-base font-black text-indigo-900 mt-0.5"
            >
              {summary.gamesPlayed} / {GAME_CATALOG.length}
            </div>
          </div>

          <div className="rounded-xl bg-white/95 border border-indigo-200 px-2.5 py-2">
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-500">
              {tUi('gamesStatsEnabledCount', lang)}
            </div>
            <div
              data-testid="stats-enabled-count"
              className="text-sm sm:text-base font-black text-emerald-700 mt-0.5"
            >
              {effectiveEnabledCount} / {GAME_CATALOG.length}
            </div>
          </div>
        </div>

        {summary.mostRecentCard && summary.mostRecentAt && (
          <div
            data-testid="stats-most-recent"
            className="mt-2.5 rounded-xl bg-white/90 border border-indigo-200 px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold text-indigo-950"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="text-slate-500 shrink-0">{tUi('gamesStatsMostRecent', lang)}:</span>
              <span className="truncate font-black">
                {summary.mostRecentCard.emoji} {tUi(summary.mostRecentCard.titleKey, lang)}
              </span>
            </div>
            <span
              className="shrink-0 text-[11px] text-indigo-700 font-extrabold"
              title={formatExactTimestamp(summary.mostRecentAt, lang)}
            >
              {formatLastPlayed(summary.mostRecentAt, lang)}
            </span>
          </div>
        )}
      </div>

      {/* Sort Controls & Apply Sort */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'menu', labelKey: 'gamesSortMenu' },
              { id: 'recent', labelKey: 'gamesSortRecent' },
              { id: 'plays', labelKey: 'gamesSortPlays' },
              { id: 'time', labelKey: 'gamesSortTime' },
            ] as const
          ).map((opt) => {
            const active = sortMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`games-sort-${opt.id}`}
                aria-pressed={active}
                onClick={() => {
                  playPop(2);
                  setSortMode(opt.id);
                }}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-black border-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-500 text-white border-indigo-600 shadow'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tUi(opt.labelKey, lang)}
              </button>
            );
          })}

          {sortMode !== 'menu' && (
            <button
              type="button"
              data-testid="games-apply-sort-btn"
              onClick={handleApplySortOrder}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-black border-2 bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-600 shadow cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{tUi('gamesApplySortBtn', lang)}</span>
            </button>
          )}
        </div>

        {/* Notices */}
        {applyNotice && (
          <div className="rounded-xl bg-emerald-100 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
            {tUi('gamesApplySortDone', lang)}
          </div>
        )}
        {statsClearedNotice && (
          <div className="rounded-xl bg-emerald-100 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
            {tUi('gamesStatsCleared', lang)}
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            data-testid="games-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tUi('gamesSearchPlaceholder', lang)}
            className="w-full rounded-xl bg-slate-50 border-2 border-slate-200 focus:border-indigo-400 focus:bg-white pl-9 pr-9 py-2 text-xs sm:text-sm font-bold text-slate-800 outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                playPop(1);
                setSearchQuery('');
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1">
          {CATEGORY_TABS.map((ct) => {
            const active = effectiveFilterMode === ct.id;
            return (
              <button
                key={ct.id}
                type="button"
                data-testid={`games-filter-${ct.id}`}
                aria-pressed={active}
                onClick={() => {
                  playPop(1);
                  setFilterMode(ct.id);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-white border-sky-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{ct.emoji}</span>
                <span>{tUi(ct.labelKey, lang)}</span>
              </button>
            );
          })}
          {disabledGames.length > 0 && (
            <button
              type="button"
              data-testid="games-filter-disabled"
              aria-pressed={effectiveFilterMode === 'disabled'}
              onClick={() => {
                playPop(1);
                setFilterMode('disabled');
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold border transition-colors cursor-pointer ${
                effectiveFilterMode === 'disabled'
                  ? 'bg-rose-500 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <EyeOff className="w-3 h-3" />
              <span>
                {tUi('gamesFilterDisabled', lang)} ({disabledGames.length})
              </span>
            </button>
          )}
        </div>

        {/* Quick Actions Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          {disabledGames.length > 0 && (
            <button
              type="button"
              data-testid="games-enable-all-btn"
              onClick={() => {
                playPop(2);
                onEnableAllGames();
              }}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] sm:text-xs font-black bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{tUi('gamesEnableAllBtn', lang)}</span>
            </button>
          )}

          {gameOrder.length > 0 && (
            <button
              type="button"
              data-testid="games-reset-order-btn"
              onClick={() => {
                playPop(1);
                onResetGameOrder();
              }}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] sm:text-xs font-black bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tUi('gamesResetOrderBtn', lang)}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="games-reset-stats-btn"
            onClick={() => {
              playPop(0);
              setConfirmClearOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] sm:text-xs font-black bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{tUi('gamesResetStatsBtn', lang)}</span>
          </button>
        </div>

        <p className="text-[11px] font-semibold text-slate-500 leading-snug">
          {tUi('gamesOrderFavHint', lang)}
        </p>
      </div>

      {/* Games List */}
      <div data-testid="parent-games-list" className="space-y-2">
        {displayedCatalog.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 py-6 text-center text-xs sm:text-sm font-bold text-slate-500">
            {tUi('gamesNoSearchMatch', lang)}
          </div>
        ) : (
          displayedCatalog.map((card) => {
            const menuIndex = menuIndexById.get(card.id) ?? 0;
            const isExplicitlyDisabled = disabledSet.has(card.id);
            const isEffectivelyEnabled = isGameEnabled(
              card.id,
              enabledDecorateThemes,
              disabledGames,
            );
            const lockDisable = isEffectivelyEnabled && effectiveEnabledCount <= 1;
            const isFav = favSet.has(card.id);
            const stars = starsByGame[card.id] || 0;
            const stat = gameStats[card.id];
            const playCount = stat?.playCount ?? 0;
            const totalPlaySeconds = stat?.totalPlaySeconds ?? 0;
            const lastPlayedAt = stat?.lastPlayedAt ?? null;
            const decorateThemesAllOff =
              card.id === 'decorate' && enabledDecorateThemes.length === 0;

            return (
              <div
                key={card.id}
                data-testid={`parent-game-row-${card.id}`}
                className={`rounded-2xl border-2 px-2.5 py-2 sm:px-3 sm:py-2.5 flex flex-col gap-2 transition-colors ${
                  isExplicitlyDisabled
                    ? 'bg-slate-100/90 border-slate-200 opacity-75'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {/* Left: Index + Icon + Name + Badges */}
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    {sortMode === 'menu' && (
                      <span className="shrink-0 mt-0.5 rounded-lg bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-black text-slate-600 tabular-nums">
                        #{menuIndex + 1}
                      </span>
                    )}
                    <span className="text-xl leading-none shrink-0 mt-0.5" aria-hidden="true">
                      {card.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-xs sm:text-sm font-black text-slate-800 truncate">
                          {tUi(card.titleKey, lang)}
                        </span>
                        {isFav && (
                          <span className="text-[11px] leading-none" aria-label="Favorite">
                            ❤️
                          </span>
                        )}
                        {stars > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-black text-amber-700">
                            <Star className="w-2.5 h-2.5 fill-yellow-400 text-amber-500" />
                            {stars}
                          </span>
                        )}
                        {decorateThemesAllOff && (
                          <span className="rounded-full bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-black text-amber-900">
                            {tUi('gamesDecorateThemesOffNote', lang)}
                          </span>
                        )}
                      </div>

                      {/* Inline Play Stats */}
                      <div
                        data-testid={`parent-game-stats-${card.id}`}
                        className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold text-slate-500"
                      >
                        <span
                          className="inline-flex items-center gap-1"
                          title={formatExactTimestamp(lastPlayedAt, lang)}
                        >
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{formatLastPlayed(lastPlayedAt, lang)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Play className="w-3 h-3 shrink-0" />
                          <span>
                            {playCount} {tUi('gamesStatsTimesUnit', lang)}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-indigo-700">
                          <span>⏱</span>
                          <span>{formatPlayDuration(totalPlaySeconds, lang)}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Enable/Disable Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!isExplicitlyDisabled}
                    data-testid={`game-toggle-${card.id}`}
                    disabled={lockDisable}
                    title={lockDisable ? tUi('gamesKeepOneHint', lang) : undefined}
                    onClick={() => {
                      playPop(isExplicitlyDisabled ? 3 : 1);
                      onToggleGameEnabled(card.id);
                    }}
                    className={`shrink-0 flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-black border-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      !isExplicitlyDisabled
                        ? 'bg-emerald-500 border-emerald-600 text-white'
                        : 'bg-slate-200 border-slate-300 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-3 h-3 rounded-full bg-white shadow transition-transform ${
                        !isExplicitlyDisabled ? 'translate-x-0.5' : ''
                      }`}
                    />
                    <span>{tUi(!isExplicitlyDisabled ? 'settingOn' : 'settingOff', lang)}</span>
                  </button>
                </div>

                {/* Reorder Controls (in Menu Order sort) */}
                {sortMode === 'menu' && (
                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      data-testid={`game-move-top-${card.id}`}
                      aria-label={`${tUi('gamesMoveTopLabel', lang)} ${tUi(card.titleKey, lang)}`}
                      title={tUi('gamesMoveTopLabel', lang)}
                      disabled={menuIndex === 0}
                      onClick={() => moveGameToTop(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black bg-indigo-50 hover:bg-indigo-100 disabled:opacity-35 text-indigo-800 border border-indigo-200 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronsUp className="w-3.5 h-3.5" />
                      <span>{tUi('gamesMoveTopLabel', lang)}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`game-move-up-${card.id}`}
                      aria-label={`${tUi('gamesMoveUpLabel', lang)} ${tUi(card.titleKey, lang)}`}
                      title={tUi('gamesMoveUpLabel', lang)}
                      disabled={menuIndex === 0 || activeIsFiltered}
                      onClick={() => moveGameByOffset(card.id, -1)}
                      className="flex items-center justify-center w-8 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700 border border-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`game-move-down-${card.id}`}
                      aria-label={`${tUi('gamesMoveDownLabel', lang)} ${tUi(card.titleKey, lang)}`}
                      title={tUi('gamesMoveDownLabel', lang)}
                      disabled={menuIndex === orderedCatalog.length - 1 || activeIsFiltered}
                      onClick={() => moveGameByOffset(card.id, 1)}
                      className="flex items-center justify-center w-8 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-slate-700 border border-slate-200 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title={tUi('confirmResetStatsTitle', lang)}
        message={tUi('confirmResetStatsMsg', lang)}
        confirmLabel={tUi('confirmResetStatsBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          onResetGameStats();
          setStatsClearedNotice(true);
          window.setTimeout(() => setStatsClearedNotice(false), 2500);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
