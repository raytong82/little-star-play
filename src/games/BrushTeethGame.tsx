import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MASCOT_META } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import {
  playBrushScrub,
  playPop,
  playRinseSplash,
  playSuccessChime,
} from '../audio/sfx';

interface BrushTeethGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type BrushStep = 'paste' | 'brush' | 'rinse';

interface ToothDef {
  id: number;
  cx: number;
  cy: number;
  isUpper: boolean;
}

interface FoamBubble {
  id: number;
  xPct: number;
  yPct: number;
  size: number;
}

const TEETH: ToothDef[] = [
  // Upper 5 teeth
  { id: 0, cx: 100, cy: 122, isUpper: true },
  { id: 1, cx: 150, cy: 122, isUpper: true },
  { id: 2, cx: 200, cy: 122, isUpper: true },
  { id: 3, cx: 250, cy: 122, isUpper: true },
  { id: 4, cx: 300, cy: 122, isUpper: true },
  // Lower 5 teeth
  { id: 5, cx: 100, cy: 200, isUpper: false },
  { id: 6, cx: 150, cy: 200, isUpper: false },
  { id: 7, cx: 200, cy: 200, isUpper: false },
  { id: 8, cx: 250, cy: 200, isUpper: false },
  { id: 9, cx: 300, cy: 200, isUpper: false },
];

const BUDDY_THEMES: Record<
  MascotId,
  { emoji: string; faceFill: string; faceStroke: string; accent: string }
> = {
  finny: {
    emoji: '🦈',
    faceFill: '#bae6fd',
    faceStroke: '#0284c7',
    accent: '#38bdf8',
  },
  mimi: {
    emoji: '🐰',
    faceFill: '#f3e8ff',
    faceStroke: '#7e22ce',
    accent: '#c084fc',
  },
  pip: {
    emoji: '🦊',
    faceFill: '#ffe4e6',
    faceStroke: '#be123c',
    accent: '#fb7185',
  },
};

export const BrushTeethGame: React.FC<BrushTeethGameProps> = ({
  mascot,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [buddy, setBuddy] = useState<MascotId>(mascot);
  const [step, setStep] = useState<BrushStep>('paste');
  const [cleanliness, setCleanliness] = useState<number[]>(() => Array(TEETH.length).fill(0));
  const [brushPos, setBrushPos] = useState<{ xPct: number; yPct: number } | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [foamBubbles, setFoamBubbles] = useState<FoamBubble[]>([]);
  const [rinsing, setRinsing] = useState(false);
  const [completed, setCompleted] = useState(false);

  const cleanlinessRef = useRef<number[]>(Array(TEETH.length).fill(0));
  const lastBrushPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastToothTimeRef = useRef<number[]>(Array(TEETH.length).fill(0));
  const nextBubbleIdRef = useRef(1);
  const timersRef = useRef<number[]>([]);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    speak('brush_step_paste', true);
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [speak, clearTimers]);

  const activeStepClip: VoiceClipId =
    step === 'paste'
      ? 'brush_step_paste'
      : step === 'brush'
        ? 'brush_step_scrub'
        : 'brush_step_rinse';

  const handleApplyPaste = () => {
    if (step !== 'paste') return;
    playPop(3);
    setStep('brush');
    setBrushPos({ xPct: 50, yPct: 55 });
    speak('brush_step_scrub', true);
  };

  const spawnFoam = (xPct: number, yPct: number) => {
    const id = nextBubbleIdRef.current++;
    const size = 16 + Math.random() * 14;
    setFoamBubbles((prev) => [...prev.slice(-17), { id, xPct, yPct, size }]);
    timersRef.current.push(
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setFoamBubbles((prev) => prev.filter((b) => b.id !== id));
      }, 850),
    );
  };

  const scrubAtEvent = (e: React.PointerEvent<SVGSVGElement>, isInitialTap: boolean) => {
    if (step !== 'brush') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * 400;
    const svgY = ((e.clientY - rect.top) / rect.height) * 300;
    const xPct = Math.max(5, Math.min(95, (svgX / 400) * 100));
    const yPct = Math.max(8, Math.min(92, (svgY / 300) * 100));

    setBrushPos({ xPct, yPct });

    const prevPt = lastBrushPointRef.current;
    if (!isInitialTap && prevPt && Math.hypot(svgX - prevPt.x, svgY - prevPt.y) < 10) {
      return;
    }
    lastBrushPointRef.current = { x: svgX, y: svgY };

    const now = Date.now();
    const nextClean = [...cleanlinessRef.current];
    let scrubbedAny = false;
    let newlyCleanedToothIdx: number | null = null;

    for (let i = 0; i < TEETH.length; i++) {
      if (nextClean[i] >= 100) continue;
      const tooth = TEETH[i];
      if (Math.hypot(svgX - tooth.cx, svgY - tooth.cy) <= 44) {
        if (now - lastToothTimeRef.current[i] >= 110) {
          lastToothTimeRef.current[i] = now;
          const updated = Math.min(100, nextClean[i] + 25);
          if (nextClean[i] < 100 && updated >= 100) {
            newlyCleanedToothIdx = i;
          }
          nextClean[i] = updated;
          scrubbedAny = true;
        }
      }
    }

    if (scrubbedAny) {
      cleanlinessRef.current = nextClean;
      setCleanliness(nextClean);
      playBrushScrub();
      spawnFoam(xPct, yPct);

      if (newlyCleanedToothIdx !== null) {
        playPop(2 + (newlyCleanedToothIdx % 5));
      }

      if (nextClean.every((val) => val >= 100)) {
        onEarnStar();
        playSuccessChime();
        setIsScrubbing(false);
        setStep('rinse');
        speak('brush_step_rinse', true);
      }
    }
  };

  const handleRinse = () => {
    if (step !== 'rinse' || rinsing) return;
    setRinsing(true);
    setFoamBubbles([]);
    playRinseSplash();
    speak('brush_done', false);
    onEarnStar();
    onEarnStar();
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });

    timersRef.current.push(
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setRinsing(false);
        setCompleted(true);
      }, 1400),
    );
  };

  const handlePlayAgain = () => {
    clearTimers();
    const fresh = Array(TEETH.length).fill(0);
    cleanlinessRef.current = fresh;
    lastToothTimeRef.current = Array(TEETH.length).fill(0);
    lastBrushPointRef.current = null;
    setCleanliness(fresh);
    setStep('paste');
    setBrushPos(null);
    setIsScrubbing(false);
    setFoamBubbles([]);
    setRinsing(false);
    setCompleted(false);
    speak('brush_step_paste', true);
  };

  const cleanCount = cleanliness.filter((v) => v >= 100).length;
  const theme = BUDDY_THEMES[buddy];

  // Determine helpful kid-friendly guidance tip during brushing
  const upperDirty = TEETH.slice(0, 5).some((t) => cleanliness[t.id] < 100);
  const lowerDirty = TEETH.slice(5, 10).some((t) => cleanliness[t.id] < 100);
  const brushTipKey =
    cleanCount >= 8
      ? 'brushTipAlmost'
      : upperDirty
        ? 'brushTipTop'
        : lowerDirty
          ? 'brushTipBottom'
          : 'brushTipAlmost';

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-2.5 sm:px-6 py-1.5 sm:py-3 overflow-hidden bg-gradient-to-b from-cyan-50 via-sky-50 to-teal-100">
      {/* Top Row: Buddy Picker + Replay Voice */}
      <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5 bg-white/90 rounded-2xl sm:rounded-3xl p-1 sm:p-1.5 border-2 sm:border-4 border-cyan-200 shadow-sm">
          {(['finny', 'mimi', 'pip'] as MascotId[]).map((id) => {
            const active = buddy === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playPop(2);
                  setBuddy(id);
                }}
                className={`kid-btn flex items-center gap-1.5 rounded-xl sm:rounded-2xl px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-black text-xs sm:text-base border-2 cursor-pointer transition-all ${
                  active
                    ? 'bg-cyan-500 text-white border-cyan-600 scale-105'
                    : 'bg-cyan-50 text-cyan-900 border-cyan-200 hover:bg-cyan-100'
                }`}
              >
                <span className="text-lg sm:text-xl">{BUDDY_THEMES[id].emoji}</span>
                <span className="hidden sm:inline">{MASCOT_META[id].name[lang]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => speak(activeStepClip, true)}
          className="kid-btn flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-5 h-5" />
        </button>
      </div>

      {/* Step Progress Bar + Clean Teeth Counter */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 my-1 shrink-0">
        {(['paste', 'brush', 'rinse'] as BrushStep[]).map((s, idx) => {
          const stepIdx = step === 'paste' ? 0 : step === 'brush' ? 1 : 2;
          const done = idx < stepIdx || completed;
          const active = idx === stepIdx && !completed;
          const labelKey =
            s === 'paste'
              ? 'brushStep1Label'
              : s === 'brush'
                ? 'brushStep2Label'
                : 'brushStep3Label';
          return (
            <span
              key={s}
              className={`rounded-full px-2.5 sm:px-3 py-0.5 sm:py-1 font-black text-xs sm:text-sm border-2 transition-all ${
                done
                  ? 'bg-emerald-400 text-emerald-950 border-emerald-500'
                  : active
                    ? 'bg-cyan-500 text-white border-cyan-600 shadow'
                    : 'bg-white/80 text-slate-500 border-slate-200'
              }`}
            >
              {tUi(labelKey, lang)}
            </span>
          );
        })}

        <span className="rounded-full bg-white/95 border-2 border-cyan-300 px-2.5 sm:px-3 py-0.5 sm:py-1 font-black text-xs sm:text-sm text-cyan-900 shadow-sm">
          🦷 {cleanCount} / {TEETH.length}
        </span>
      </div>

      {/* Main Interactive Mouth & Teeth Stage */}
      <div
        className="relative flex-1 flex items-center justify-center w-full min-h-0 my-1"
        style={{ containerType: 'size' }}
      >
        <div
          style={{
            width: 'min(100cqw, calc(100cqh * 4 / 3), 540px)',
            height: 'min(100cqh, calc(100cqw * 3 / 4), 405px)',
          }}
          className="relative rounded-[2rem] sm:rounded-[2.5rem] bg-white/90 border-4 border-cyan-300 shadow-xl overflow-hidden"
        >
          <svg
            viewBox="0 0 400 300"
            className="w-full h-full block touch-none select-none"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (step === 'brush') {
                setIsScrubbing(true);
                scrubAtEvent(e, true);
              }
            }}
            onPointerMove={(e) => {
              if (step === 'brush' && isScrubbing) {
                scrubAtEvent(e, false);
              }
            }}
            onPointerUp={() => setIsScrubbing(false)}
            onPointerCancel={() => setIsScrubbing(false)}
          >
            {/* Mascot Head Backdrop */}
            {buddy === 'finny' && (
              <path d="M165 36 Q200 2 235 38 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" />
            )}
            {buddy === 'mimi' && (
              <>
                <path d="M115 68 Q90 6 135 12 Q160 18 156 64 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" />
                <path d="M285 68 Q310 6 265 12 Q240 18 244 64 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" />
              </>
            )}
            {buddy === 'pip' && (
              <>
                <path d="M76 92 L58 18 L140 58 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" strokeLinejoin="round" />
                <path d="M324 92 L342 18 L260 58 Z" fill={theme.accent} stroke={theme.faceStroke} strokeWidth="5" strokeLinejoin="round" />
              </>
            )}

            <ellipse cx="200" cy="158" rx="176" ry="124" fill={theme.faceFill} stroke={theme.faceStroke} strokeWidth="5" />

            {/* Happy Eyes & Rosy Cheeks */}
            <path d="M108 66 Q126 50 144 66" fill="none" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
            <path d="M256 66 Q274 50 292 66" fill="none" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
            <ellipse cx="64" cy="136" rx="18" ry="10" fill="#fb7185" opacity="0.55" />
            <ellipse cx="336" cy="136" rx="18" ry="10" fill="#fb7185" opacity="0.55" />

            {/* Big Open Smiling Mouth Cavity */}
            <rect x="64" y="88" width="272" height="148" rx="70" fill="#881337" stroke="#be123c" strokeWidth="7" />
            {/* Cute Pink Tongue */}
            <ellipse cx="200" cy="214" rx="74" ry="20" fill="#fb7185" />

            {/* 10 Large Brushed Teeth */}
            {TEETH.map((tooth) => {
              const cleanVal = cleanliness[tooth.id];
              const isClean = cleanVal >= 100;
              const dirtyRatio = Math.max(0, (100 - cleanVal) / 100);
              const toothFill =
                cleanVal >= 100
                  ? '#ffffff'
                  : cleanVal >= 50
                    ? '#fefce8'
                    : '#fef08a';

              return (
                <g key={tooth.id}>
                  <rect
                    x={tooth.cx - 21}
                    y={tooth.cy - 26}
                    width="42"
                    height="52"
                    rx="14"
                    fill={toothFill}
                    stroke={isClean ? '#38bdf8' : '#eab308'}
                    strokeWidth="3.5"
                  />

                  {/* Cartoon Sugar Bugs / Plaque Specks fading as brushed */}
                  {dirtyRatio > 0 && (
                    <g opacity={dirtyRatio}>
                      <circle cx={tooth.cx - 6} cy={tooth.cy - 6} r={5 * dirtyRatio + 2} fill="#84cc16" stroke="#3f6212" strokeWidth="1.5" />
                      <circle cx={tooth.cx + 8} cy={tooth.cy + 7} r={4 * dirtyRatio + 1.5} fill="#a3e635" stroke="#3f6212" strokeWidth="1.5" />
                    </g>
                  )}

                  {/* Gleaming Twinkle Sparkle when Tooth is 100% Clean */}
                  {isClean && (
                    <polygon
                      points={`${tooth.cx + 12},${tooth.cy - 18} ${tooth.cx + 14},${tooth.cy - 12} ${tooth.cx + 20},${tooth.cy - 10} ${tooth.cx + 14},${tooth.cy - 8} ${tooth.cx + 12},${tooth.cy - 2} ${tooth.cx + 10},${tooth.cy - 8} ${tooth.cx + 4},${tooth.cy - 10} ${tooth.cx + 10},${tooth.cy - 12}`}
                      fill="#38bdf8"
                      className="animate-tooth-sparkle"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Floating Foam Bubbles during Brushing */}
          {foamBubbles.map((b) => (
            <div
              key={b.id}
              className="animate-foam-bubble pointer-events-none absolute rounded-full bg-white/90 border-2 border-cyan-200 shadow-sm"
              style={{
                left: `${b.xPct}%`,
                top: `${b.yPct}%`,
                width: b.size,
                height: b.size,
              }}
            />
          ))}

          {/* Floating Toothbrush following finger during Step 2 */}
          {step === 'brush' && brushPos && (
            <div
              className="pointer-events-none absolute z-20 -translate-x-1/4 -translate-y-1/2 transition-transform duration-75"
              style={{ left: `${brushPos.xPct}%`, top: `${brushPos.yPct}%` }}
            >
              <svg width="118" height="46" viewBox="0 0 118 46" className="drop-shadow-lg">
                {/* Brush Handle */}
                <rect x="34" y="20" width="80" height="14" rx="7" fill="#06b6d4" stroke="#0e7490" strokeWidth="3" />
                <rect x="5" y="16" width="38" height="18" rx="6" fill="#ffffff" stroke="#0e7490" strokeWidth="3" />
                {/* Bristles */}
                <rect x="8" y="8" width="28" height="10" rx="3" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="2" />
                {/* Mint Toothpaste Swirl on Bristles */}
                <path d="M10 10 Q18 1 26 7 Q33 3 34 10 Z" fill="#34d399" stroke="#059669" strokeWidth="2" />
              </svg>
            </div>
          )}

          {/* Animated Water Splash Wave during Rinse */}
          {rinsing && (
            <div className="animate-rinse-wave pointer-events-none absolute inset-0 z-30 bg-gradient-to-t from-sky-400/75 via-cyan-300/65 to-transparent flex items-center justify-center">
              <span className="text-6xl drop-shadow">💦✨</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Step-Specific Guidance & Action Control */}
      <div className="w-full max-w-lg pb-1 shrink-0 text-center">
        {step === 'paste' && (
          <button
            type="button"
            onClick={handleApplyPaste}
            className="kid-btn w-full flex items-center justify-center gap-3 rounded-3xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 text-emerald-950 font-black text-lg sm:text-2xl py-3 sm:py-4 px-6 border-4 border-teal-500 cursor-pointer"
          >
            <span className="text-2xl sm:text-3xl">🧴</span>
            <span>{tUi('brushPasteBtn', lang)}</span>
          </button>
        )}

        {step === 'brush' && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white/95 border-4 border-cyan-300 px-4 sm:px-5 py-2.5 sm:py-3 shadow-md font-black text-sm sm:text-xl text-cyan-900">
            <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-500 shrink-0" />
            <span>{tUi(brushTipKey, lang)}</span>
          </div>
        )}

        {step === 'rinse' && (
          <button
            type="button"
            disabled={rinsing}
            onClick={handleRinse}
            className="kid-btn w-full flex items-center justify-center gap-3 rounded-3xl bg-gradient-to-r from-sky-400 to-cyan-500 hover:brightness-105 disabled:opacity-70 text-white font-black text-lg sm:text-2xl py-3 sm:py-4 px-6 border-4 border-sky-600 cursor-pointer"
          >
            <span className="text-2xl sm:text-3xl">🥤</span>
            <span>{tUi('brushRinseBtn', lang)}</span>
          </button>
        )}
      </div>

      {completed && (
        <RoundCompleteOverlay
          mascot={buddy}
          starsEarned={3}
          title={tUi('brushCompleteTitle', lang)}
          subtitle={tVoice('brush_done', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
