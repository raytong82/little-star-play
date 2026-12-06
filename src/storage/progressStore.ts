import { Language } from '../i18n/translations';

export type MascotId = 'finny' | 'mimi' | 'pip';
export type GameId = 'numbers' | 'colors' | 'shapes' | 'comparison' | 'animals' | 'party' | 'butterfly';

export interface ProgressState {
  language: Language;
  muted: boolean;
  mascot: MascotId;
  totalStars: number;
  starsByGame: Record<GameId, number>;
  avatarDataUrl: string | null;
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
  },
  avatarDataUrl: null,
  lastPlayed: Date.now(),
};

export function loadProgress(): ProgressState {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      starsByGame: {
        ...DEFAULT_PROGRESS.starsByGame,
        ...(parsed.starsByGame || {}),
      },
    };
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
