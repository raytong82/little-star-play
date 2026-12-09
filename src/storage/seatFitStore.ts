import { useCallback, useEffect, useState } from 'react';

export interface SeatFitConfig {
  leftX: number;
  rightX: number;
  seatY: number;
}

export type SeatPresetId = 'close' | 'normal' | 'wide';

export const SEAT_FIT_STORAGE_KEY = 'little_star_seat_fit_v1';
const SEAT_FIT_EVENT = 'little-star-seat-fit-change';

export const SEAT_FIT_PRESETS: Record<SeatPresetId, SeatFitConfig> = {
  close: { leftX: 0.32, rightX: 0.68, seatY: 0.55 },
  normal: { leftX: 0.25, rightX: 0.75, seatY: 0.55 },
  wide: { leftX: 0.18, rightX: 0.82, seatY: 0.55 },
};

export interface SeatZones {
  splitNorm: number;
  courtLeftNorm: number;
  courtRightNorm: number;
  centerL: number;
  centerR: number;
  splitX: number;
  seatY: number;
  courtLeft: number;
  courtRight: number;
  boundsL: [number, number];
  boundsR: [number, number];
  gapPx: number;
}

export function clampSeatFit(cfg: SeatFitConfig): SeatFitConfig {
  let leftX = Math.max(0.1, Math.min(0.46, Number.isFinite(cfg.leftX) ? cfg.leftX : 0.25));
  let rightX = Math.max(0.54, Math.min(0.9, Number.isFinite(cfg.rightX) ? cfg.rightX : 0.75));

  if (rightX - leftX < 0.2) {
    const mid = (leftX + rightX) / 2;
    leftX = Math.max(0.1, Math.min(0.46, mid - 0.1));
    rightX = Math.min(0.9, Math.max(0.54, leftX + 0.2));
  }

  const seatY = Math.max(0.28, Math.min(0.78, Number.isFinite(cfg.seatY) ? cfg.seatY : 0.55));
  return {
    leftX: Math.round(leftX * 1000) / 1000,
    rightX: Math.round(rightX * 1000) / 1000,
    seatY: Math.round(seatY * 1000) / 1000,
  };
}

export function loadSeatFit(): SeatFitConfig {
  if (typeof window === 'undefined') return SEAT_FIT_PRESETS.normal;
  try {
    const raw = window.localStorage.getItem(SEAT_FIT_STORAGE_KEY);
    if (!raw) return SEAT_FIT_PRESETS.normal;
    const parsed = JSON.parse(raw) as Partial<SeatFitConfig>;
    return clampSeatFit({
      leftX: typeof parsed.leftX === 'number' ? parsed.leftX : SEAT_FIT_PRESETS.normal.leftX,
      rightX: typeof parsed.rightX === 'number' ? parsed.rightX : SEAT_FIT_PRESETS.normal.rightX,
      seatY: typeof parsed.seatY === 'number' ? parsed.seatY : SEAT_FIT_PRESETS.normal.seatY,
    });
  } catch {
    return SEAT_FIT_PRESETS.normal;
  }
}

export function saveSeatFit(cfg: SeatFitConfig): SeatFitConfig {
  const clamped = clampSeatFit(cfg);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SEAT_FIT_STORAGE_KEY, JSON.stringify(clamped));
    } catch {
      // ignore storage quota errors
    }
    window.dispatchEvent(new CustomEvent<SeatFitConfig>(SEAT_FIT_EVENT, { detail: clamped }));
  }
  return clamped;
}

export function resetSeatFit(): SeatFitConfig {
  return saveSeatFit(SEAT_FIT_PRESETS.normal);
}

export function detectSeatPreset(cfg: SeatFitConfig): SeatPresetId | null {
  const eps = 0.025;
  for (const id of ['close', 'normal', 'wide'] as SeatPresetId[]) {
    const p = SEAT_FIT_PRESETS[id];
    if (
      Math.abs(cfg.leftX - p.leftX) <= eps &&
      Math.abs(cfg.rightX - p.rightX) <= eps &&
      Math.abs(cfg.seatY - p.seatY) <= 0.04
    ) {
      return id;
    }
  }
  return null;
}

export function computeSeatZones(cfg: SeatFitConfig, w: number, h: number): SeatZones {
  const safe = clampSeatFit(cfg);
  const splitNorm = (safe.leftX + safe.rightX) / 2;
  const halfSep = (safe.rightX - safe.leftX) / 2;
  const outerReach = Math.min(0.19, Math.max(0.14, halfSep * 0.82));
  const courtLeftNorm = Math.max(0.02, safe.leftX - outerReach);
  const courtRightNorm = Math.min(0.98, safe.rightX + outerReach);
  const innerMargin = Math.min(0.04, halfSep * 0.2);

  const centerL = safe.leftX * w;
  const centerR = safe.rightX * w;
  const courtLeft = courtLeftNorm * w;
  const courtRight = courtRightNorm * w;

  return {
    splitNorm,
    courtLeftNorm,
    courtRightNorm,
    centerL,
    centerR,
    splitX: splitNorm * w,
    seatY: safe.seatY * h,
    courtLeft,
    courtRight,
    boundsL: [courtLeft, Math.max(courtLeft + 20, (splitNorm - innerMargin) * w)],
    boundsR: [Math.min(courtRight - 20, (splitNorm + innerMargin) * w), courtRight],
    gapPx: centerR - centerL,
  };
}

export function useSeatFit() {
  const [seatFit, setSeatFitState] = useState<SeatFitConfig>(() => loadSeatFit());

  useEffect(() => {
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<SeatFitConfig>).detail;
      if (detail) setSeatFitState(detail);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === SEAT_FIT_STORAGE_KEY) {
        setSeatFitState(loadSeatFit());
      }
    };
    window.addEventListener(SEAT_FIT_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SEAT_FIT_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setSeatFit = useCallback((next: SeatFitConfig) => {
    setSeatFitState(saveSeatFit(next));
  }, []);

  const applyPreset = useCallback((preset: SeatPresetId) => {
    setSeatFitState(saveSeatFit(SEAT_FIT_PRESETS[preset]));
  }, []);

  const reset = useCallback(() => {
    setSeatFitState(resetSeatFit());
  }, []);

  const isCustom = detectSeatPreset(seatFit) !== 'normal';

  return { seatFit, setSeatFit, applyPreset, resetSeatFit: reset, isCustom };
}
