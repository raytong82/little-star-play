import { Language } from '../i18n/translations';
import {
  DEFAULT_ENABLED_DECORATE_THEMES,
  DecorateThemeId,
  isValidDecorateThemeId,
} from '../data/decorateThemes';

export type MascotId = 'finny' | 'mimi' | 'pip';
export type GameId =
  | 'queueslide'
  | 'sharepicnic'
  | 'twinstars'
  | 'decorate'
  | 'numbers'
  | 'colors'
  | 'shapes'
  | 'comparison'
  | 'animals'
  | 'party'
  | 'butterfly'
  | 'memory'
  | 'soundcards'
  | 'whack'
  | 'spotdiff'
  | 'brushteeth'
  | 'fingermatch'
  | 'posematch'
  | 'airbubbles'
  | 'facematch'
  | 'magicblow'
  | 'freezedance'
  | 'airxylophone'
  | 'feedmascot'
  | 'colorhunt'
  | 'balloonpong'
  | 'highfive'
  | 'bubblewash'
  | 'twinpeekaboo'
  | 'rowboat'
  | 'hatstack'
  | 'butterflyland'
  | 'reachfireworks'
  | 'catchstars'
  | 'singalong'
  | 'talkplace'
  | 'fingertrace'
  | 'twinpuzzle'
  | 'pizzachef'
  | 'sorttrain'
  | 'flashlight'
  | 'airpinch'
  | 'rainbowbridge'
  | 'umbrella'
  | 'bugswat'
  | 'nightflyers'
  | 'armasks'
  | 'frogtongue'
  | 'peeklens'
  | 'careerplay'
  | 'voiceecho'
  | 'icecream'
  | 'rhythmband'
  | 'tidyup'
  | 'headboop'
  | 'weatherdress';

export type PuzzleDifficulty = 'easy' | 'medium' | 'hard';
export const DEFAULT_PUZZLE_DIFFICULTY: PuzzleDifficulty = 'easy';

export function normalizePuzzleDifficulty(val: unknown): PuzzleDifficulty {
  if (val === 'easy' || val === 'medium' || val === 'hard') return val;
  return DEFAULT_PUZZLE_DIFFICULTY;
}

export type TalkPlaceThemePref = 'fruits' | 'snacks' | 'toys' | 'everyday' | 'mixed';
export type TalkPlaceChoiceCount = 2 | 3 | 4;
export type TalkPlacePacePref = 'normal' | 'slow';
export type SingDifficultyPref = 'easy' | 'normal' | 'practice';
export type SingTempoPref = 0.85 | 1.0;
export type PongObjectPref =
  | 'balloon'
  | 'bubble'
  | 'beachball'
  | 'star'
  | 'butterfly'
  | 'donut';
export type PongSpeedLevelPref = 1 | 2 | 3 | 4 | 5;

export const DEFAULT_MEMORY_PAIRS = 3;
export const MIN_MEMORY_PAIRS = 2;
export const MAX_MEMORY_PAIRS = 8;

export function clampMemoryPairs(pairs: number): number {
  if (!Number.isFinite(pairs)) return DEFAULT_MEMORY_PAIRS;
  return Math.min(MAX_MEMORY_PAIRS, Math.max(MIN_MEMORY_PAIRS, Math.round(pairs)));
}

export const DEFAULT_MEMORY_PREVIEW_SECONDS = 5;
export const MIN_MEMORY_PREVIEW_SECONDS = 0;
export const MAX_MEMORY_PREVIEW_SECONDS = 20;

export function clampMemoryPreviewSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_MEMORY_PREVIEW_SECONDS;
  return Math.min(
    MAX_MEMORY_PREVIEW_SECONDS,
    Math.max(MIN_MEMORY_PREVIEW_SECONDS, Math.round(seconds)),
  );
}

export const DEFAULT_WHACK_SHOW_SECONDS = 3;
export const MIN_WHACK_SHOW_SECONDS = 1;
export const MAX_WHACK_SHOW_SECONDS = 8;

export function clampWhackShowSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_WHACK_SHOW_SECONDS;
  const snapped = Math.round(seconds * 2) / 2;
  return Math.min(MAX_WHACK_SHOW_SECONDS, Math.max(MIN_WHACK_SHOW_SECONDS, snapped));
}

export const DEFAULT_SPOT_DIFF_SECONDS = 30;
export const MIN_SPOT_DIFF_SECONDS = 15;
export const MAX_SPOT_DIFF_SECONDS = 120;

export function clampSpotDiffSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_SPOT_DIFF_SECONDS;
  return Math.min(
    MAX_SPOT_DIFF_SECONDS,
    Math.max(MIN_SPOT_DIFF_SECONDS, Math.round(seconds)),
  );
}

export const DEFAULT_BUBBLE_DURATION_SECONDS = 20;
export const MIN_BUBBLE_DURATION_SECONDS = 5;
export const MAX_BUBBLE_DURATION_SECONDS = 180;
const BUBBLE_DURATION_LEGACY_SESSION_KEY = 'little_star_play_bubble_duration_sec';

export function clampBubbleDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_BUBBLE_DURATION_SECONDS;
  return Math.min(
    MAX_BUBBLE_DURATION_SECONDS,
    Math.max(MIN_BUBBLE_DURATION_SECONDS, Math.round(seconds)),
  );
}

export const DEFAULT_DECORATE_ORNAMENT_COUNT = 4;
export const MIN_DECORATE_ORNAMENT_COUNT = 2;
export const MAX_DECORATE_ORNAMENT_COUNT = 8;

export function clampDecorateOrnamentCount(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_DECORATE_ORNAMENT_COUNT;
  return Math.min(
    MAX_DECORATE_ORNAMENT_COUNT,
    Math.max(MIN_DECORATE_ORNAMENT_COUNT, Math.round(count)),
  );
}

export const DEFAULT_TALK_PLACE_SKIP_DEMO = false;

function normalizeTalkPlaceTheme(val: unknown): TalkPlaceThemePref {
  if (val === 'fruits' || val === 'snacks' || val === 'toys' || val === 'everyday' || val === 'mixed') {
    return val;
  }
  return 'fruits';
}

function normalizeTalkPlaceChoiceCount(val: unknown): TalkPlaceChoiceCount {
  if (val === 2 || val === 3 || val === 4) return val;
  return 3;
}

function normalizeTalkPlacePace(val: unknown): TalkPlacePacePref {
  return val === 'slow' ? 'slow' : 'normal';
}

function normalizeSingDifficulty(val: unknown): SingDifficultyPref {
  if (val === 'easy' || val === 'normal' || val === 'practice') return val;
  return 'easy';
}

function normalizeSingTempo(val: unknown): SingTempoPref {
  return val === 1.0 ? 1.0 : 0.85;
}

function normalizePongObject(val: unknown): PongObjectPref {
  if (
    val === 'balloon' ||
    val === 'bubble' ||
    val === 'beachball' ||
    val === 'star' ||
    val === 'butterfly' ||
    val === 'donut'
  ) {
    return val;
  }
  return 'balloon';
}

function normalizePongSpeed(val: unknown): PongSpeedLevelPref {
  const n = Math.round(Number(val));
  if (n >= 1 && n <= 5) return n as PongSpeedLevelPref;
  return 2;
}

function normalizeDecorateThemes(val: unknown): DecorateThemeId[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<DecorateThemeId>();
  const out: DecorateThemeId[] = [];
  for (const item of val) {
    if (isValidDecorateThemeId(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export interface GamePlayStats {
  playCount: number;
  totalPlaySeconds: number;
  lastPlayedAt: number | null;
}

export type GameStatsMap = Partial<Record<GameId, GamePlayStats>>;

export interface ProgressState {
  language: Language;
  muted: boolean;
  mascot: MascotId;
  totalStars: number;
  starsByGame: Record<GameId, number>;
  favoriteGames: GameId[];
  recentGames: GameId[];
  gameOrder: GameId[];
  disabledGames: GameId[];
  gameStats: GameStatsMap;
  sharedGoalCelebratedLevel: number;
  enabledDecorateThemes: DecorateThemeId[];
  decorateThemesConfigured: boolean;
  decorateOrnamentCount: number;
  avatarDataUrl: string | null;
  memoryPairs: number;
  memoryPreviewSeconds: number;
  whackShowSeconds: number;
  spotDiffSeconds: number;
  bubbleDurationSeconds: number;
  talkPlaceSkipDemo: boolean;
  talkPlaceTheme: TalkPlaceThemePref;
  talkPlaceChoiceCount: TalkPlaceChoiceCount;
  talkPlacePace: TalkPlacePacePref;
  talkPlaceShowWords: boolean;
  singDifficulty: SingDifficultyPref;
  singTempoScale: SingTempoPref;
  singVoiceGuide: boolean;
  pongObject: PongObjectPref;
  pongSpeedLevel: PongSpeedLevelPref;
  pongAutoBounce: boolean;
  puzzleDifficulty: PuzzleDifficulty;
  lastPlayed: number;
}

const STORAGE_KEY = 'little_star_play_progress_v1';

export const DEFAULT_PROGRESS: ProgressState = {
  language: 'yue',
  muted: false,
  mascot: 'finny',
  totalStars: 0,
  starsByGame: {
    queueslide: 0,
    sharepicnic: 0,
    twinstars: 0,
    decorate: 0,
    numbers: 0,
    colors: 0,
    shapes: 0,
    comparison: 0,
    animals: 0,
    party: 0,
    butterfly: 0,
    memory: 0,
    soundcards: 0,
    whack: 0,
    spotdiff: 0,
    brushteeth: 0,
    fingermatch: 0,
    posematch: 0,
    airbubbles: 0,
    facematch: 0,
    magicblow: 0,
    freezedance: 0,
    airxylophone: 0,
    feedmascot: 0,
    colorhunt: 0,
    balloonpong: 0,
    highfive: 0,
    bubblewash: 0,
    twinpeekaboo: 0,
    rowboat: 0,
    hatstack: 0,
    butterflyland: 0,
    reachfireworks: 0,
    catchstars: 0,
    singalong: 0,
    talkplace: 0,
    fingertrace: 0,
    twinpuzzle: 0,
    pizzachef: 0,
    sorttrain: 0,
    flashlight: 0,
    airpinch: 0,
    rainbowbridge: 0,
    umbrella: 0,
    bugswat: 0,
    nightflyers: 0,
    armasks: 0,
    frogtongue: 0,
    peeklens: 0,
    careerplay: 0,
    voiceecho: 0,
    icecream: 0,
    rhythmband: 0,
    tidyup: 0,
    headboop: 0,
    weatherdress: 0,
  },
  favoriteGames: [],
  recentGames: [],
  gameOrder: [],
  disabledGames: [],
  gameStats: {},
  sharedGoalCelebratedLevel: 0,
  enabledDecorateThemes: [...DEFAULT_ENABLED_DECORATE_THEMES],
  decorateThemesConfigured: false,
  decorateOrnamentCount: DEFAULT_DECORATE_ORNAMENT_COUNT,
  avatarDataUrl: null,
  memoryPairs: DEFAULT_MEMORY_PAIRS,
  memoryPreviewSeconds: DEFAULT_MEMORY_PREVIEW_SECONDS,
  whackShowSeconds: DEFAULT_WHACK_SHOW_SECONDS,
  spotDiffSeconds: DEFAULT_SPOT_DIFF_SECONDS,
  bubbleDurationSeconds: DEFAULT_BUBBLE_DURATION_SECONDS,
  talkPlaceSkipDemo: DEFAULT_TALK_PLACE_SKIP_DEMO,
  talkPlaceTheme: 'fruits',
  talkPlaceChoiceCount: 3,
  talkPlacePace: 'normal',
  talkPlaceShowWords: true,
  singDifficulty: 'easy',
  singTempoScale: 0.85,
  singVoiceGuide: true,
  pongObject: 'balloon',
  pongSpeedLevel: 2,
  pongAutoBounce: false,
  puzzleDifficulty: DEFAULT_PUZZLE_DIFFICULTY,
  lastPlayed: Date.now(),
};

export const VALID_GAME_IDS: GameId[] = Object.keys(DEFAULT_PROGRESS.starsByGame) as GameId[];

const VALID_GAME_ID_SET = new Set<string>(VALID_GAME_IDS);

export function isValidGameId(v: unknown): v is GameId {
  return typeof v === 'string' && VALID_GAME_ID_SET.has(v);
}

function normalizeGameIdList(val: unknown, maxLen?: number): GameId[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<GameId>();
  const out: GameId[] = [];
  for (const item of val) {
    if (isValidGameId(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
      if (maxLen !== undefined && out.length >= maxLen) break;
    }
  }
  return out;
}

function normalizeNonNegativeInt(val: unknown, fallback = 0): number {
  const n = Math.floor(Number(val));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function normalizeGameStats(val: unknown): GameStatsMap {
  if (!val || typeof val !== 'object') return {};
  const raw = val as Record<string, unknown>;
  const out: GameStatsMap = {};
  for (const [key, entryVal] of Object.entries(raw)) {
    if (!isValidGameId(key) || !entryVal || typeof entryVal !== 'object') continue;
    const entry = entryVal as Record<string, unknown>;
    const playCount = normalizeNonNegativeInt(entry.playCount, 0);
    const totalPlaySeconds = normalizeNonNegativeInt(entry.totalPlaySeconds, 0);
    const rawLast = Number(entry.lastPlayedAt);
    const lastPlayedAt = Number.isFinite(rawLast) && rawLast > 0 ? Math.floor(rawLast) : null;
    if (playCount === 0 && totalPlaySeconds === 0 && lastPlayedAt === null) continue;
    out[key] = { playCount, totalPlaySeconds, lastPlayedAt };
  }
  return out;
}

const LEGACY_STAR_MAP: Record<string, GameId> = {
  facetwins: 'facematch',
  twindinos: 'feedmascot',
  wigglefreeze: 'freezedance',
  duetband: 'airxylophone',
  keepyuppy: 'balloonpong',
  passpresent: 'balloonpong',
  tiltfly: 'catchstars',
  shoutrocket: 'magicblow',
};

export function loadProgress(): ProgressState {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: Partial<ProgressState> = raw ? (JSON.parse(raw) as Partial<ProgressState>) : {};
    const rawStars = (parsed.starsByGame || {}) as Record<string, unknown>;
    const mergedStars: Record<GameId, number> = { ...DEFAULT_PROGRESS.starsByGame };
    for (const key of Object.keys(mergedStars) as GameId[]) {
      const val = Number(rawStars[key]);
      if (Number.isFinite(val) && val > 0) mergedStars[key] = val;
    }
    let migrated = false;
    for (const [legacyKey, targetKey] of Object.entries(LEGACY_STAR_MAP)) {
      if (Object.prototype.hasOwnProperty.call(rawStars, legacyKey)) {
        const val = Number(rawStars[legacyKey]);
        if (Number.isFinite(val) && val > 0) {
          mergedStars[targetKey] += val;
        }
        migrated = true;
      }
    }

    let bubbleDurationSeconds = parsed.bubbleDurationSeconds;
    if (bubbleDurationSeconds === undefined) {
      try {
        const legacyBubble = window.sessionStorage.getItem(BUBBLE_DURATION_LEGACY_SESSION_KEY);
        if (legacyBubble !== null) {
          const parsedBubble = Number(legacyBubble);
          if (Number.isFinite(parsedBubble)) {
            bubbleDurationSeconds = clampBubbleDuration(parsedBubble);
            migrated = true;
          }
          window.sessionStorage.removeItem(BUBBLE_DURATION_LEGACY_SESSION_KEY);
        }
      } catch {
        // ignore storage errors
      }
    }

    const decorateThemesConfigured = Boolean(parsed.decorateThemesConfigured);
    const parsedDecorateThemes = normalizeDecorateThemes(parsed.enabledDecorateThemes);
    let enabledDecorateThemes: DecorateThemeId[];
    if (decorateThemesConfigured) {
      enabledDecorateThemes = parsedDecorateThemes;
    } else if (parsedDecorateThemes.length > 0) {
      enabledDecorateThemes = parsedDecorateThemes;
    } else {
      enabledDecorateThemes = [...DEFAULT_ENABLED_DECORATE_THEMES];
      if (raw !== null) {
        migrated = true;
      }
    }

    const result: ProgressState = {
      ...DEFAULT_PROGRESS,
      ...parsed,
      favoriteGames: normalizeGameIdList(parsed.favoriteGames),
      recentGames: normalizeGameIdList(parsed.recentGames, 4),
      gameOrder: normalizeGameIdList(parsed.gameOrder),
      disabledGames: normalizeGameIdList(parsed.disabledGames),
      gameStats: normalizeGameStats(parsed.gameStats),
      sharedGoalCelebratedLevel: normalizeNonNegativeInt(parsed.sharedGoalCelebratedLevel, 0),
      enabledDecorateThemes,
      decorateThemesConfigured,
      decorateOrnamentCount: clampDecorateOrnamentCount(
        parsed.decorateOrnamentCount ?? DEFAULT_DECORATE_ORNAMENT_COUNT,
      ),
      memoryPairs: clampMemoryPairs(parsed.memoryPairs ?? DEFAULT_MEMORY_PAIRS),
      memoryPreviewSeconds: clampMemoryPreviewSeconds(
        parsed.memoryPreviewSeconds ?? DEFAULT_MEMORY_PREVIEW_SECONDS,
      ),
      whackShowSeconds: clampWhackShowSeconds(
        parsed.whackShowSeconds ?? DEFAULT_WHACK_SHOW_SECONDS,
      ),
      spotDiffSeconds: clampSpotDiffSeconds(
        parsed.spotDiffSeconds ?? DEFAULT_SPOT_DIFF_SECONDS,
      ),
      bubbleDurationSeconds: clampBubbleDuration(
        bubbleDurationSeconds ?? DEFAULT_BUBBLE_DURATION_SECONDS,
      ),
      talkPlaceSkipDemo: Boolean(parsed.talkPlaceSkipDemo ?? DEFAULT_TALK_PLACE_SKIP_DEMO),
      talkPlaceTheme: normalizeTalkPlaceTheme(parsed.talkPlaceTheme),
      talkPlaceChoiceCount: normalizeTalkPlaceChoiceCount(parsed.talkPlaceChoiceCount),
      talkPlacePace: normalizeTalkPlacePace(parsed.talkPlacePace),
      talkPlaceShowWords:
        parsed.talkPlaceShowWords === undefined ? true : Boolean(parsed.talkPlaceShowWords),
      singDifficulty: normalizeSingDifficulty(parsed.singDifficulty),
      singTempoScale: normalizeSingTempo(parsed.singTempoScale),
      singVoiceGuide: parsed.singVoiceGuide === undefined ? true : Boolean(parsed.singVoiceGuide),
      pongObject: normalizePongObject(parsed.pongObject),
      pongSpeedLevel: normalizePongSpeed(parsed.pongSpeedLevel),
      pongAutoBounce: Boolean(parsed.pongAutoBounce ?? false),
      puzzleDifficulty: normalizePuzzleDifficulty(parsed.puzzleDifficulty),
      starsByGame: mergedStars,
    };
    if (migrated) {
      saveProgress(result);
    }
    return result;
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(state: ProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, lastPlayed: Date.now() }),
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function updateProgress(patch: Partial<ProgressState>): ProgressState {
  const current = loadProgress();
  const next: ProgressState = {
    ...current,
    ...patch,
    favoriteGames:
      patch.favoriteGames !== undefined
        ? normalizeGameIdList(patch.favoriteGames)
        : current.favoriteGames,
    recentGames:
      patch.recentGames !== undefined
        ? normalizeGameIdList(patch.recentGames, 4)
        : current.recentGames,
    gameOrder:
      patch.gameOrder !== undefined
        ? normalizeGameIdList(patch.gameOrder)
        : current.gameOrder,
    disabledGames:
      patch.disabledGames !== undefined
        ? normalizeGameIdList(patch.disabledGames)
        : current.disabledGames,
    gameStats:
      patch.gameStats !== undefined
        ? normalizeGameStats(patch.gameStats)
        : current.gameStats,
    sharedGoalCelebratedLevel:
      patch.sharedGoalCelebratedLevel !== undefined
        ? normalizeNonNegativeInt(patch.sharedGoalCelebratedLevel, current.sharedGoalCelebratedLevel)
        : current.sharedGoalCelebratedLevel,
    enabledDecorateThemes:
      patch.enabledDecorateThemes !== undefined
        ? normalizeDecorateThemes(patch.enabledDecorateThemes)
        : current.enabledDecorateThemes,
    decorateThemesConfigured:
      patch.decorateThemesConfigured ?? current.decorateThemesConfigured,
    decorateOrnamentCount: clampDecorateOrnamentCount(
      patch.decorateOrnamentCount ?? current.decorateOrnamentCount,
    ),
    memoryPairs: clampMemoryPairs(patch.memoryPairs ?? current.memoryPairs),
    memoryPreviewSeconds: clampMemoryPreviewSeconds(
      patch.memoryPreviewSeconds ?? current.memoryPreviewSeconds,
    ),
    whackShowSeconds: clampWhackShowSeconds(
      patch.whackShowSeconds ?? current.whackShowSeconds,
    ),
    spotDiffSeconds: clampSpotDiffSeconds(
      patch.spotDiffSeconds ?? current.spotDiffSeconds,
    ),
    bubbleDurationSeconds: clampBubbleDuration(
      patch.bubbleDurationSeconds ?? current.bubbleDurationSeconds,
    ),
    talkPlaceSkipDemo: patch.talkPlaceSkipDemo ?? current.talkPlaceSkipDemo,
    talkPlaceTheme:
      patch.talkPlaceTheme !== undefined
        ? normalizeTalkPlaceTheme(patch.talkPlaceTheme)
        : current.talkPlaceTheme,
    talkPlaceChoiceCount:
      patch.talkPlaceChoiceCount !== undefined
        ? normalizeTalkPlaceChoiceCount(patch.talkPlaceChoiceCount)
        : current.talkPlaceChoiceCount,
    talkPlacePace:
      patch.talkPlacePace !== undefined
        ? normalizeTalkPlacePace(patch.talkPlacePace)
        : current.talkPlacePace,
    talkPlaceShowWords: patch.talkPlaceShowWords ?? current.talkPlaceShowWords,
    singDifficulty:
      patch.singDifficulty !== undefined
        ? normalizeSingDifficulty(patch.singDifficulty)
        : current.singDifficulty,
    singTempoScale:
      patch.singTempoScale !== undefined
        ? normalizeSingTempo(patch.singTempoScale)
        : current.singTempoScale,
    singVoiceGuide: patch.singVoiceGuide ?? current.singVoiceGuide,
    pongObject:
      patch.pongObject !== undefined ? normalizePongObject(patch.pongObject) : current.pongObject,
    pongSpeedLevel:
      patch.pongSpeedLevel !== undefined
        ? normalizePongSpeed(patch.pongSpeedLevel)
        : current.pongSpeedLevel,
    pongAutoBounce: patch.pongAutoBounce ?? current.pongAutoBounce,
    puzzleDifficulty:
      patch.puzzleDifficulty !== undefined
        ? normalizePuzzleDifficulty(patch.puzzleDifficulty)
        : current.puzzleDifficulty,
    starsByGame: patch.starsByGame
      ? { ...current.starsByGame, ...patch.starsByGame }
      : current.starsByGame,
  };
  saveProgress(next);
  return next;
}

export function recordRecentGame(game: GameId): ProgressState {
  const current = loadProgress();
  const nextRecent = [game, ...current.recentGames.filter((id) => id !== game)].slice(0, 4);
  return updateProgress({ recentGames: nextRecent });
}

export function recordGameLaunch(game: GameId, now = Date.now()): ProgressState {
  const current = loadProgress();
  const nextRecent = [game, ...current.recentGames.filter((id) => id !== game)].slice(0, 4);
  const prev = current.gameStats[game];
  const nextStats: GameStatsMap = {
    ...current.gameStats,
    [game]: {
      playCount: (prev?.playCount ?? 0) + 1,
      totalPlaySeconds: prev?.totalPlaySeconds ?? 0,
      lastPlayedAt: Math.floor(now),
    },
  };
  return updateProgress({ recentGames: nextRecent, gameStats: nextStats });
}

export function addGamePlayDuration(
  game: GameId,
  seconds: number,
  now = Date.now(),
): ProgressState {
  const current = loadProgress();
  const addSec = Number.isFinite(seconds) ? Math.round(seconds) : 0;
  if (addSec <= 0) return current;
  const prev = current.gameStats[game];
  const nextStats: GameStatsMap = {
    ...current.gameStats,
    [game]: {
      playCount: prev?.playCount ?? 1,
      totalPlaySeconds: (prev?.totalPlaySeconds ?? 0) + addSec,
      lastPlayedAt: Math.max(prev?.lastPlayedAt ?? 0, Math.floor(now)),
    },
  };
  return updateProgress({ gameStats: nextStats });
}

export function setGameOrder(order: GameId[]): ProgressState {
  return updateProgress({ gameOrder: order });
}

export function resetGameOrder(): ProgressState {
  return updateProgress({ gameOrder: [] });
}

export function toggleDisabledGame(game: GameId): ProgressState {
  const current = loadProgress();
  const disabledSet = new Set(current.disabledGames);
  if (disabledSet.has(game)) {
    disabledSet.delete(game);
    return updateProgress({ disabledGames: Array.from(disabledSet) });
  }
  const remainingEnabled = VALID_GAME_IDS.filter(
    (id) =>
      id !== game &&
      !disabledSet.has(id) &&
      (id !== 'decorate' || current.enabledDecorateThemes.length > 0),
  ).length;
  if (remainingEnabled <= 0) {
    return current;
  }
  disabledSet.add(game);
  return updateProgress({ disabledGames: Array.from(disabledSet) });
}

export function enableAllGames(): ProgressState {
  return updateProgress({ disabledGames: [] });
}

export function resetGameStats(): ProgressState {
  return updateProgress({ gameStats: {} });
}

export function toggleFavoriteGame(game: GameId): ProgressState {
  const current = loadProgress();
  const exists = current.favoriteGames.includes(game);
  const nextFavs = exists
    ? current.favoriteGames.filter((id) => id !== game)
    : [...current.favoriteGames, game];
  return updateProgress({ favoriteGames: nextFavs });
}

export function toggleDecorateTheme(themeId: DecorateThemeId): ProgressState {
  const current = loadProgress();
  const exists = current.enabledDecorateThemes.includes(themeId);
  const nextThemes = exists
    ? current.enabledDecorateThemes.filter((id) => id !== themeId)
    : [...current.enabledDecorateThemes, themeId];
  return updateProgress({
    enabledDecorateThemes: nextThemes,
    decorateThemesConfigured: true,
  });
}

export function addStars(game: GameId, amount = 1): ProgressState {
  const current = loadProgress();
  const next: ProgressState = {
    ...current,
    totalStars: current.totalStars + amount,
    starsByGame: {
      ...current.starsByGame,
      [game]: (current.starsByGame[game] || 0) + amount,
    },
  };
  saveProgress(next);
  return next;
}

export function resetProgress(): ProgressState {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(BUBBLE_DURATION_LEGACY_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }
  const fresh: ProgressState = {
    ...DEFAULT_PROGRESS,
    starsByGame: { ...DEFAULT_PROGRESS.starsByGame },
    favoriteGames: [],
    recentGames: [],
    gameOrder: [],
    disabledGames: [],
    gameStats: {},
    sharedGoalCelebratedLevel: 0,
    enabledDecorateThemes: [...DEFAULT_ENABLED_DECORATE_THEMES],
    decorateThemesConfigured: false,
    decorateOrnamentCount: DEFAULT_DECORATE_ORNAMENT_COUNT,
    language: loadProgress().language,
    lastPlayed: Date.now(),
  };
  saveProgress(fresh);
  return fresh;
}
