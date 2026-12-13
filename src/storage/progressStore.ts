import { Language } from '../i18n/translations';

export type MascotId = 'finny' | 'mimi' | 'pip';
export type GameId =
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
  | 'talkplace';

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

export const DEFAULT_TALK_PLACE_SKIP_DEMO = false;

export function clampSpotDiffSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_SPOT_DIFF_SECONDS;
  return Math.min(
    MAX_SPOT_DIFF_SECONDS,
    Math.max(MIN_SPOT_DIFF_SECONDS, Math.round(seconds)),
  );
}

export interface ProgressState {
  language: Language;
  muted: boolean;
  mascot: MascotId;
  totalStars: number;
  starsByGame: Record<GameId, number>;
  avatarDataUrl: string | null;
  memoryPairs: number;
  memoryPreviewSeconds: number;
  whackShowSeconds: number;
  spotDiffSeconds: number;
  talkPlaceSkipDemo: boolean;
  lastPlayed: number;
}

const STORAGE_KEY = 'little_star_play_progress_v1';

export const DEFAULT_PROGRESS: ProgressState = {
  language: 'yue',
  muted: false,
  mascot: 'finny',
  totalStars: 0,
  starsByGame: {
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
  },
  avatarDataUrl: null,
  memoryPairs: DEFAULT_MEMORY_PAIRS,
  memoryPreviewSeconds: DEFAULT_MEMORY_PREVIEW_SECONDS,
  whackShowSeconds: DEFAULT_WHACK_SHOW_SECONDS,
  spotDiffSeconds: DEFAULT_SPOT_DIFF_SECONDS,
  talkPlaceSkipDemo: DEFAULT_TALK_PLACE_SKIP_DEMO,
  lastPlayed: Date.now(),
};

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
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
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
    const result: ProgressState = {
      ...DEFAULT_PROGRESS,
      ...parsed,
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
      talkPlaceSkipDemo: Boolean(parsed.talkPlaceSkipDemo ?? DEFAULT_TALK_PLACE_SKIP_DEMO),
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
    talkPlaceSkipDemo: patch.talkPlaceSkipDemo ?? current.talkPlaceSkipDemo,
    starsByGame: patch.starsByGame
      ? { ...current.starsByGame, ...patch.starsByGame }
      : current.starsByGame,
  };
  saveProgress(next);
  return next;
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
  const fresh: ProgressState = {
    ...DEFAULT_PROGRESS,
    language: loadProgress().language,
    lastPlayed: Date.now(),
  };
  saveProgress(fresh);
  return fresh;
}

export const DEFAULT_BUBBLE_DURATION_SECONDS = 20;
export const MIN_BUBBLE_DURATION_SECONDS = 5;
export const MAX_BUBBLE_DURATION_SECONDS = 180;
const BUBBLE_DURATION_SESSION_KEY = 'little_star_play_bubble_duration_sec';

export function clampBubbleDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_BUBBLE_DURATION_SECONDS;
  return Math.min(
    MAX_BUBBLE_DURATION_SECONDS,
    Math.max(MIN_BUBBLE_DURATION_SECONDS, Math.round(seconds)),
  );
}

export function loadSessionBubbleDuration(): number {
  if (typeof window === 'undefined') return DEFAULT_BUBBLE_DURATION_SECONDS;
  try {
    const raw = window.sessionStorage.getItem(BUBBLE_DURATION_SESSION_KEY);
    if (!raw) return DEFAULT_BUBBLE_DURATION_SECONDS;
    const parsed = Number(raw);
    return Number.isFinite(parsed)
      ? clampBubbleDuration(parsed)
      : DEFAULT_BUBBLE_DURATION_SECONDS;
  } catch {
    return DEFAULT_BUBBLE_DURATION_SECONDS;
  }
}

export function saveSessionBubbleDuration(seconds: number): number {
  const clamped = clampBubbleDuration(seconds);
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(BUBBLE_DURATION_SESSION_KEY, String(clamped));
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return clamped;
}

export function resetSessionBubbleDuration(): number {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.removeItem(BUBBLE_DURATION_SESSION_KEY);
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return DEFAULT_BUBBLE_DURATION_SECONDS;
}
