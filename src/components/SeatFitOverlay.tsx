import React, { useRef } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import {
  SEAT_FIT_PRESETS,
  SeatFitConfig,
  SeatPresetId,
  clampSeatFit,
  computeSeatZones,
  detectSeatPreset,
} from '../storage/seatFitStore';

interface SeatFitOverlayProps {
  seatFit: SeatFitConfig;
  onChange: (next: SeatFitConfig) => void;
  onApplyPreset: (preset: SeatPresetId) => void;
  onReset: () => void;
  onClose: () => void;
}

export const SeatFitOverlay: React.FC<SeatFitOverlayProps> = ({
  seatFit,
  onChange,
  onApplyPreset,
  onReset,
  onClose,
}) => {
  const { lang } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<'left' | 'right' | null>(null);

  const zones = computeSeatZones(seatFit, 100, 100);
  const activePreset = detectSeatPreset(seatFit);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    const which = draggingRef.current;
    if (!el || !which) return;
    const rect = el.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(rect.width, 1);
    const ny = (clientY - rect.top) / Math.max(rect.height, 1);
    const seatY = Math.max(0.28, Math.min(0.78, ny));

    if (which === 'left') {
      const leftX = Math.max(0.1, Math.min(0.46, Math.min(seatFit.rightX - 0.2, nx)));
      onChange(clampSeatFit({ leftX, rightX: seatFit.rightX, seatY }));
    } else {
      const rightX = Math.min(0.9, Math.max(0.54, Math.max(seatFit.leftX + 0.2, nx)));
      onChange(clampSeatFit({ leftX: seatFit.leftX, rightX, seatY }));
    }
  };

  const handleAnchorDown = (which: 'left' | 'right') => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    draggingRef.current = which;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture not supported
    }
    playPop(which === 'left' ? 1 : 2);
  };

  const handleAnchorMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handleAnchorUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const presetButtons: { id: SeatPresetId; labelKey: 'seatFitClose' | 'seatFitNormal' | 'seatFitWide' }[] = [
    { id: 'close', labelKey: 'seatFitClose' },
    { id: 'normal', labelKey: 'seatFitNormal' },
    { id: 'wide', labelKey: 'seatFitWide' },
  ];

  return (
    <div
      ref={containerRef}
      data-testid="seat-fit-overlay"
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute inset-0 z-30 bg-slate-950/30 backdrop-blur-[1px] touch-none select-none overflow-hidden"
    >
      {/* Outer court boundary guides */}
      <div
        aria-hidden="true"
        style={{ left: `${zones.courtLeftNorm * 100}%` }}
        className="pointer-events-none absolute inset-y-2 border-l-2 border-dashed border-sky-300/70"
      />
      <div
        aria-hidden="true"
        style={{ left: `${zones.courtRightNorm * 100}%` }}
        className="pointer-events-none absolute inset-y-2 border-l-2 border-dashed border-pink-300/70"
      />
      {/* Dynamic center split line */}
      <div
        aria-hidden="true"
        style={{ left: `${zones.splitNorm * 100}%` }}
        className="pointer-events-none absolute inset-y-2 border-l-2 border-dashed border-amber-300/90 shadow"
      />

      {/* Top instruction pill */}
      <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1.5 rounded-full bg-slate-900/85 border border-amber-300/80 text-white font-black text-xs sm:text-sm px-3 py-1 shadow-lg whitespace-nowrap max-w-[94vw] truncate">
        <span>🪑</span>
        <span>{tUi('seatFitHint', lang)}</span>
      </div>

      {/* Left Kid Anchor */}
      <button
        type="button"
        data-testid="seat-anchor-left"
        onPointerDown={handleAnchorDown('left')}
        onPointerMove={handleAnchorMove}
        onPointerUp={handleAnchorUp}
        onPointerCancel={handleAnchorUp}
        aria-label={tUi('seatFitLeft', lang)}
        style={{
          left: `${seatFit.leftX * 100}%`,
          top: `${seatFit.seatY * 100}%`,
          transform: 'translate(-50%, -50%)',
        }}
        className="absolute z-20 flex flex-col items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-sky-400/55 hover:bg-sky-400/70 border-4 border-sky-200 text-white shadow-xl cursor-grab active:cursor-grabbing active:scale-105 transition-transform"
      >
        <span className="text-xl sm:text-2xl leading-none">🪑</span>
        <span className="font-black text-xs sm:text-sm drop-shadow">
          {tUi('seatFitLeft', lang)}
        </span>
      </button>

      {/* Right Kid Anchor */}
      <button
        type="button"
        data-testid="seat-anchor-right"
        onPointerDown={handleAnchorDown('right')}
        onPointerMove={handleAnchorMove}
        onPointerUp={handleAnchorUp}
        onPointerCancel={handleAnchorUp}
        aria-label={tUi('seatFitRight', lang)}
        style={{
          left: `${seatFit.rightX * 100}%`,
          top: `${seatFit.seatY * 100}%`,
          transform: 'translate(-50%, -50%)',
        }}
        className="absolute z-20 flex flex-col items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-pink-400/55 hover:bg-pink-400/70 border-4 border-pink-200 text-white shadow-xl cursor-grab active:cursor-grabbing active:scale-105 transition-transform"
      >
        <span className="text-xl sm:text-2xl leading-none">🪑</span>
        <span className="font-black text-xs sm:text-sm drop-shadow">
          {tUi('seatFitRight', lang)}
        </span>
      </button>

      {/* Compact bottom bar: Presets + Reset + Done */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 bg-white/95 backdrop-blur-sm rounded-2xl border-2 border-sky-300 shadow-xl px-2 py-1.5 max-w-[96%]">
        {presetButtons.map((p) => {
          const active = activePreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`seat-preset-${p.id}`}
              aria-pressed={active}
              onClick={() => {
                playPop(2);
                onApplyPreset(p.id);
              }}
              className={`kid-btn rounded-xl px-2.5 sm:px-3 py-1 font-black text-xs sm:text-sm border-2 cursor-pointer whitespace-nowrap transition-all ${
                active
                  ? 'bg-sky-500 text-white border-sky-600 shadow'
                  : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
              }`}
            >
              {tUi(p.labelKey, lang)}
            </button>
          );
        })}

        <button
          type="button"
          data-testid="seat-fit-reset"
          onClick={() => {
            playPop(1);
            onReset();
          }}
          className="kid-btn inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-black text-xs sm:text-sm bg-amber-100 hover:bg-amber-200 text-amber-950 border-2 border-amber-300 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{tUi('seatFitReset', lang)}</span>
        </button>

        <button
          type="button"
          data-testid="seat-fit-done"
          onClick={() => {
            playPop(3);
            onClose();
          }}
          className="kid-btn inline-flex items-center gap-1 rounded-xl px-3 py-1 font-black text-xs sm:text-sm bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-emerald-600 cursor-pointer whitespace-nowrap shadow"
        >
          <Check className="w-3.5 h-3.5 stroke-[3]" />
          <span>{tUi('seatFitDone', lang)}</span>
        </button>
      </div>
    </div>
  );
};

export { SEAT_FIT_PRESETS };
