import { useCallback, useEffect, useState } from 'react';

export const AR_OPACITY_STORAGE_KEY = 'little_star_ar_opacity_v1';
const AR_OPACITY_EVENT = 'little-star-ar-opacity-change';

export const DEFAULT_AR_OPACITY_PCT = 90;
export const MIN_AR_OPACITY_PCT = 30;
export const MAX_AR_OPACITY_PCT = 100;
export const AR_OPACITY_PRESETS = [50, 70, 85, 95, 100];

let cachedOpacityPct: number | null = null;

export function clampArOpacityPct(pct: number): number {
  if (!Number.isFinite(pct)) return DEFAULT_AR_OPACITY_PCT;
  return Math.min(MAX_AR_OPACITY_PCT, Math.max(MIN_AR_OPACITY_PCT, Math.round(pct)));
}

export function loadArOpacityPct(): number {
  if (typeof window === 'undefined') return DEFAULT_AR_OPACITY_PCT;
  try {
    const raw = window.localStorage.getItem(AR_OPACITY_STORAGE_KEY);
    if (!raw) return DEFAULT_AR_OPACITY_PCT;
    const parsed = Number(raw);
    return clampArOpacityPct(parsed);
  } catch {
    return DEFAULT_AR_OPACITY_PCT;
  }
}

export function saveArOpacityPct(pct: number): number {
  const clamped = clampArOpacityPct(pct);
  cachedOpacityPct = clamped;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(AR_OPACITY_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent<number>(AR_OPACITY_EVENT, { detail: clamped }));
  }
  return clamped;
}

export function resetArOpacityPct(): number {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(AR_OPACITY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
  cachedOpacityPct = DEFAULT_AR_OPACITY_PCT;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<number>(AR_OPACITY_EVENT, { detail: DEFAULT_AR_OPACITY_PCT }),
    );
  }
  return DEFAULT_AR_OPACITY_PCT;
}

export function getArObjectOpacity(): number {
  if (cachedOpacityPct === null) {
    cachedOpacityPct = loadArOpacityPct();
  }
  return cachedOpacityPct / 100;
}

export function useArOpacity() {
  const [arOpacityPct, setArOpacityPctState] = useState<number>(() => {
    const val = loadArOpacityPct();
    cachedOpacityPct = val;
    return val;
  });

  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === 'number') {
        const clamped = clampArOpacityPct(detail);
        cachedOpacityPct = clamped;
        setArOpacityPctState(clamped);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === AR_OPACITY_STORAGE_KEY) {
        const val = loadArOpacityPct();
        cachedOpacityPct = val;
        setArOpacityPctState(val);
      }
    };
    window.addEventListener(AR_OPACITY_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AR_OPACITY_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setArOpacityPct = useCallback((pct: number) => {
    setArOpacityPctState(saveArOpacityPct(pct));
  }, []);

  const reset = useCallback(() => {
    setArOpacityPctState(resetArOpacityPct());
  }, []);

  return { arOpacityPct, setArOpacityPct, resetArOpacityPct: reset };
}
