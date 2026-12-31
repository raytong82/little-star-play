import { beforeEach, describe, expect, it } from 'vitest';
import {
  CATEGORY_TABS,
  GAME_CATALOG,
  getEnabledCatalog,
  getRequiredSensors,
  getTodaysPicks,
} from '../data/gameCatalog';
import { tUi } from '../i18n/translations';
import {
  DEFAULT_PROGRESS,
  VALID_GAME_IDS,
  addStars,
  clampDecorateOrnamentCount,
  loadProgress,
  recordRecentGame,
  resetProgress,
  toggleDecorateTheme,
  toggleFavoriteGame,
  updateProgress,
} from '../storage/progressStore';
import { DEFAULT_ENABLED_DECORATE_THEMES } from '../data/decorateThemes';
import { makeNumberRound } from '../games/NumbersGame';
import { CONFUSABLE_COLOR_PAIRS, makeColorRound } from '../games/ColorsGame';

describe('GAME_CATALOG & Sensor integrity', () => {
  it('covers every GameId in DEFAULT_PROGRESS.starsByGame with no duplicates', () => {
    expect(GAME_CATALOG.length).toBe(50);
    const catalogIds = GAME_CATALOG.map((c) => c.id);
    const uniqueIds = new Set(catalogIds);
    expect(uniqueIds.size).toBe(GAME_CATALOG.length);
    expect(uniqueIds.size).toBe(VALID_GAME_IDS.length);
    for (const id of VALID_GAME_IDS) {
      expect(uniqueIds.has(id)).toBe(true);
    }
  });

  it('gives every game a unique emoji and non-empty Cantonese and English titles', () => {
    const emojis = GAME_CATALOG.map((c) => c.emoji);
    expect(new Set(emojis).size).toBe(GAME_CATALOG.length);
    for (const card of GAME_CATALOG) {
      expect(tUi(card.titleKey, 'yue').trim().length).toBeGreaterThan(0);
      expect(tUi(card.titleKey, 'en').trim().length).toBeGreaterThan(0);
    }
  });

  it('enables Christmas Tree by default and keeps extra decorating themes disabled by default', () => {
    expect(DEFAULT_PROGRESS.enabledDecorateThemes).toEqual(['xmas_tree']);
    const defaultEnabled = getEnabledCatalog(DEFAULT_ENABLED_DECORATE_THEMES);
    expect(defaultEnabled.length).toBe(50);
    expect(defaultEnabled.some((c) => c.id === 'decorate')).toBe(true);

    const allDisabled = getEnabledCatalog([]);
    expect(allDisabled.length).toBe(49);
    expect(allDisabled.some((c) => c.id === 'decorate')).toBe(false);

    for (let day = 1; day <= 20; day++) {
      const picks = getTodaysPicks(
        new Date(`2026-12-${String(day).padStart(2, '0')}T12:00:00Z`),
        allDisabled,
      );
      expect(picks.some((c) => c.id === 'decorate')).toBe(false);
    }
  });

  it('keeps the touch (No Camera) category 100% free of camera/mic games', () => {
    const touchGames = GAME_CATALOG.filter((c) => c.categories.includes('touch'));
    expect(touchGames.length).toBeGreaterThan(0);
    for (const game of touchGames) {
      expect(game.sensors).toEqual([]);
    }
  });

  it('properly tags mic games and excludes magicblow from 1P camera tab', () => {
    const singalong = GAME_CATALOG.find((c) => c.id === 'singalong');
    const magicblow = GAME_CATALOG.find((c) => c.id === 'magicblow');
    expect(singalong?.sensors).toEqual(['mic']);
    expect(magicblow?.sensors).toEqual(['mic']);
    expect(magicblow?.categories).not.toContain('1p');
    expect(getRequiredSensors('magicblow', '1p')).toEqual(['mic']);
    expect(getRequiredSensors('magicblow', '2p')).toEqual(['camera', 'mic']);
  });

  it('tags nightflyers, armasks, frogtongue, peeklens, and careerplay accurately', () => {
    const nightflyers = GAME_CATALOG.find((c) => c.id === 'nightflyers');
    expect(nightflyers?.sensors).toEqual(['camera']);
    expect(nightflyers?.categories).toEqual(['1p', '2p']);
    expect(nightflyers?.dual1p2p).toBe(true);
    expect(nightflyers?.emoji).toBe('🦇');

    const armasks = GAME_CATALOG.find((c) => c.id === 'armasks');
    expect(armasks?.sensors).toEqual(['camera']);
    expect(armasks?.categories).toEqual(['1p', '2p']);
    expect(armasks?.dual1p2p).toBe(true);
    expect(armasks?.emoji).toBe('🎭');

    const frogtongue = GAME_CATALOG.find((c) => c.id === 'frogtongue');
    expect(frogtongue?.sensors).toEqual([]);
    expect(frogtongue?.categories).toEqual(['touch', '2p']);
    expect(frogtongue?.dual1p2p).toBe(true);
    expect(frogtongue?.emoji).toBe('🐸');

    const peeklens = GAME_CATALOG.find((c) => c.id === 'peeklens');
    expect(peeklens?.sensors).toEqual(['camera']);
    expect(peeklens?.categories).toEqual(['1p', '2p']);
    expect(peeklens?.dual1p2p).toBe(true);
    expect(peeklens?.emoji).toBe('🪄');

    const careerplay = GAME_CATALOG.find((c) => c.id === 'careerplay');
    expect(careerplay?.sensors).toEqual(['camera']);
    expect(careerplay?.categories).toEqual(['1p', '2p']);
    expect(careerplay?.dual1p2p).toBe(true);
    expect(careerplay?.emoji).toBe('🩺');
  });

  it('has deterministic daily picks with 3 distinct games', () => {
    const picksA = getTodaysPicks(new Date('2026-12-17T12:00:00Z'));
    const picksB = getTodaysPicks(new Date('2026-12-17T23:00:00Z'));
    expect(picksA).toHaveLength(3);
    expect(picksA.map((p) => p.id)).toEqual(picksB.map((p) => p.id));
    expect(new Set(picksA.map((p) => p.id)).size).toBe(3);
    expect(CATEGORY_TABS.length).toBe(6);
  });
});

describe('Quiz difficulty calibration', () => {
  it('makeNumberRound always creates 3 unique options strictly within ±2 of target', () => {
    for (let roundIdx = 0; roundIdx < 5; roundIdx++) {
      for (let i = 0; i < 40; i++) {
        const round = makeNumberRound(roundIdx);
        expect(round.options).toHaveLength(3);
        expect(new Set(round.options).size).toBe(3);
        expect(round.options).toContain(round.target);
        for (const opt of round.options) {
          expect(Math.abs(opt - round.target)).toBeLessThanOrEqual(2);
          expect(opt).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it('makeColorRound avoids confusable pairs on early rounds (0..2)', () => {
    for (let roundIdx = 0; roundIdx <= 2; roundIdx++) {
      for (let i = 0; i < 40; i++) {
        const round = makeColorRound(roundIdx);
        const ids = new Set(round.options.map((o) => o.id));
        expect(ids.size).toBe(4);
        for (const [a, b] of CONFUSABLE_COLOR_PAIRS) {
          expect(ids.has(a) && ids.has(b)).toBe(false);
        }
      }
    }
  });
});

describe('progressStore persistence helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('records recent games up to 4 unique entries newest-first', () => {
    recordRecentGame('numbers');
    recordRecentGame('colors');
    recordRecentGame('queueslide');
    recordRecentGame('sharepicnic');
    recordRecentGame('numbers');
    recordRecentGame('twinstars');

    const state = loadProgress();
    expect(state.recentGames).toEqual(['twinstars', 'numbers', 'sharepicnic', 'queueslide']);
  });

  it('toggles favorites, decorate themes, and tracks stars', () => {
    let state = toggleFavoriteGame('queueslide');
    expect(state.favoriteGames).toEqual(['queueslide']);
    state = toggleFavoriteGame('sharepicnic');
    expect(state.favoriteGames).toEqual(['queueslide', 'sharepicnic']);
    state = toggleFavoriteGame('queueslide');
    expect(state.favoriteGames).toEqual(['sharepicnic']);

    state = toggleDecorateTheme('xmas_tree');
    expect(state.enabledDecorateThemes).toEqual([]);
    expect(state.decorateThemesConfigured).toBe(true);
    expect(loadProgress().enabledDecorateThemes).toEqual([]);

    state = toggleDecorateTheme('birthday_cake');
    expect(state.enabledDecorateThemes).toEqual(['birthday_cake']);
    state = toggleDecorateTheme('xmas_tree');
    expect(state.enabledDecorateThemes).toEqual(['birthday_cake', 'xmas_tree']);

    // Simulate legacy persisted state from before decorateThemesConfigured existed
    window.localStorage.setItem(
      'little_star_play_progress_v1',
      JSON.stringify({ ...DEFAULT_PROGRESS, enabledDecorateThemes: [], decorateThemesConfigured: false }),
    );
    expect(loadProgress().enabledDecorateThemes).toEqual(['xmas_tree']);

    expect(DEFAULT_PROGRESS.decorateOrnamentCount).toBe(4);
    expect(clampDecorateOrnamentCount(1)).toBe(2);
    expect(clampDecorateOrnamentCount(9)).toBe(8);
    expect(clampDecorateOrnamentCount(6)).toBe(6);
    updateProgress({ decorateOrnamentCount: 6 });
    expect(loadProgress().decorateOrnamentCount).toBe(6);

    expect(DEFAULT_PROGRESS.puzzleDifficulty).toBe('easy');
    updateProgress({ puzzleDifficulty: 'hard' });
    expect(loadProgress().puzzleDifficulty).toBe('hard');
    updateProgress({ puzzleDifficulty: 'invalid' as 'easy' });
    expect(loadProgress().puzzleDifficulty).toBe('easy');

    state = addStars('twinstars', 3);
    expect(state.totalStars).toBe(3);
    expect(state.starsByGame.twinstars).toBe(3);

    const reset = resetProgress();
    expect(reset.totalStars).toBe(0);
    expect(reset.favoriteGames).toEqual([]);
    expect(reset.recentGames).toEqual([]);
    expect(reset.enabledDecorateThemes).toEqual(['xmas_tree']);
    expect(reset.decorateThemesConfigured).toBe(false);
    expect(reset.decorateOrnamentCount).toBe(4);
    expect(reset.puzzleDifficulty).toBe('easy');
    expect(reset.sharedGoalCelebratedLevel).toBe(0);
    expect(Object.keys(reset.starsByGame).length).toBe(
      Object.keys(DEFAULT_PROGRESS.starsByGame).length,
    );
  });
});
