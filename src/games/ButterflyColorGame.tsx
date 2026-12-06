import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Eraser, RotateCw, Sparkles, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { playFanfare, playPop } from '../audio/sfx';

interface ButterflyColorGameProps {
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
}

interface PaintColor {
  id: string;
  hex: string;
  voiceClip: VoiceClipId;
}

const PALETTE: PaintColor[] = [
  { id: 'red', hex: '#ef4444', voiceClip: 'color_red' },
  { id: 'orange', hex: '#f97316', voiceClip: 'color_orange' },
  { id: 'yellow', hex: '#facc15', voiceClip: 'color_yellow' },
  { id: 'green', hex: '#22c55e', voiceClip: 'color_green' },
  { id: 'blue', hex: '#38bdf8', voiceClip: 'color_blue' },
  { id: 'purple', hex: '#a855f7', voiceClip: 'color_purple' },
  { id: 'pink', hex: '#ec4899', voiceClip: 'color_pink' },
];

type PartId =
  | 'leftUpperOuter'
  | 'rightUpperOuter'
  | 'leftUpperInner'
  | 'rightUpperInner'
  | 'leftUpperSpot'
  | 'rightUpperSpot'
  | 'leftUpperMiniSpot'
  | 'rightUpperMiniSpot'
  | 'leftUpperTip'
  | 'rightUpperTip'
  | 'leftLowerOuter'
  | 'rightLowerOuter'
  | 'leftLowerInner'
  | 'rightLowerInner'
  | 'leftLowerSpot'
  | 'rightLowerSpot'
  | 'leftLowerMiniSpot'
  | 'rightLowerMiniSpot'
  | 'bodyTop'
  | 'bodyMid'
  | 'bodyBottom'
  | 'head'
  | 'leftAntennaTip'
  | 'rightAntennaTip';

const INITIAL_COLORS: Record<PartId, string> = {
  leftUpperOuter: '#ffffff',
  rightUpperOuter: '#ffffff',
  leftUpperInner: '#f8fafc',
  rightUpperInner: '#f8fafc',
  leftUpperSpot: '#fef9c3',
  rightUpperSpot: '#fef9c3',
  leftUpperMiniSpot: '#e0f2fe',
  rightUpperMiniSpot: '#e0f2fe',
  leftUpperTip: '#fce7f3',
  rightUpperTip: '#fce7f3',
  leftLowerOuter: '#ffffff',
  rightLowerOuter: '#ffffff',
  leftLowerInner: '#f8fafc',
  rightLowerInner: '#f8fafc',
  leftLowerSpot: '#fce7f3',
  rightLowerSpot: '#fce7f3',
  leftLowerMiniSpot: '#dcfce7',
  rightLowerMiniSpot: '#dcfce7',
  bodyTop: '#fde68a',
  bodyMid: '#fef3c7',
  bodyBottom: '#fde68a',
  head: '#fde68a',
  leftAntennaTip: '#f9a8d4',
  rightAntennaTip: '#f9a8d4',
};

const FLY_DURATION_MS = 7200;

export const ButterflyColorGame: React.FC<ButterflyColorGameProps> = ({
  onEarnStar,
  onOpenPhotoBooth,
}) => {
  const { lang, speak } = useLanguage();
  const [selectedColor, setSelectedColor] = useState<PaintColor>(PALETTE[6]);
  const [partColors, setPartColors] = useState<Record<PartId, string>>({ ...INITIAL_COLORS });
  const [phase, setPhase] = useState<'painting' | 'flying' | 'flown'>('painting');
  const [isPointerPainting, setIsPointerPainting] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    speak('butterfly_intro', true);
    return clearTimers;
  }, [speak]);

  const paintPart = (part: PartId) => {
    if (phase !== 'painting') return;
    setPartColors((prev) => {
      if (prev[part] === selectedColor.hex) return prev;
      playPop(2 + (PALETTE.findIndex((c) => c.id === selectedColor.id) % 5));
      return { ...prev, [part]: selectedColor.hex };
    });
  };

  const handleSelectColor = (color: PaintColor) => {
    if (phase !== 'painting') return;
    setSelectedColor(color);
    playPop(3);
    speak(color.voiceClip, false);
  };

  const handleClear = () => {
    if (phase !== 'painting') return;
    playPop(0);
    setPartColors({ ...INITIAL_COLORS });
  };

  const handleDoneFly = () => {
    if (phase !== 'painting') return;
    clearTimers();
    setPhase('flying');
    playFanfare();
    speak('butterfly_fly', false);
    onEarnStar();

    // Launch joyful sparkle bursts throughout the long flight!
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.65 } });
    timersRef.current.push(
      window.setTimeout(() => {
        confetti({ particleCount: 45, spread: 70, origin: { x: 0.3, y: 0.5 } });
      }, 2000),
      window.setTimeout(() => {
        confetti({ particleCount: 45, spread: 70, origin: { x: 0.7, y: 0.45 } });
      }, 4200),
      window.setTimeout(() => {
        confetti({ particleCount: 55, spread: 85, origin: { x: 0.5, y: 0.35 } });
      }, 6000),
      window.setTimeout(() => {
        setPhase('flown');
      }, FLY_DURATION_MS),
    );
  };

  const handlePaintAnother = () => {
    clearTimers();
    playPop(2);
    setPartColors({ ...INITIAL_COLORS });
    setPhase('painting');
    speak('butterfly_intro', true);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isPointerPainting || phase !== 'painting') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const part = el?.getAttribute('data-part') as PartId | null;
    if (part) {
      paintPart(part);
    }
  };

  const partProps = (part: PartId) => ({
    'data-part': part,
    fill: partColors[part],
    stroke: '#334155',
    strokeLinejoin: 'round' as const,
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      setIsPointerPainting(true);
      paintPart(part);
    },
    className: 'cursor-pointer transition-colors duration-150',
  });

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-3xl mx-auto px-3 sm:px-5 py-2 sm:py-4 overflow-hidden">
      {/* Prompt Banner */}
      <button
        type="button"
        onClick={() => speak('butterfly_intro', true)}
        className="flex items-center gap-2 bg-white/90 rounded-2xl sm:rounded-3xl px-4 py-2 shadow-sm border-2 sm:border-4 border-sky-200 cursor-pointer shrink-0"
      >
        <span className="text-2xl">🦋</span>
        <span className="text-sm sm:text-xl font-black text-sky-900 text-left">
          {phase === 'flying' ? tVoice('butterfly_fly', lang) : tVoice('butterfly_intro', lang)}
        </span>
        <Volume2 className="w-5 h-5 sm:w-6 sm:h-6 text-sky-500 shrink-0" />
      </button>

      {/* Butterfly Canvas Stage */}
      <div className="relative flex-1 flex items-center justify-center w-full min-h-0 my-2">
        <div className="pointer-events-none absolute top-4 left-6 text-4xl opacity-60 animate-float-slow">
          ☁️
        </div>
        <div
          className="pointer-events-none absolute top-8 right-8 text-4xl opacity-60 animate-float-slow"
          style={{ animationDelay: '1.1s' }}
        >
          ☁️
        </div>
        <div className="pointer-events-none absolute bottom-3 left-8 text-3xl opacity-70">🌸</div>
        <div className="pointer-events-none absolute bottom-4 right-10 text-3xl opacity-70">🌼</div>

        {phase !== 'flown' ? (
          <div className={phase === 'flying' ? 'animate-butterfly-fly' : 'animate-float-slow'}>
            <svg
              viewBox="0 0 380 300"
              className={`w-[300px] h-[240px] sm:w-[390px] sm:h-[305px] drop-shadow-xl touch-none ${
                phase === 'flying' ? 'animate-butterfly-flap' : ''
              }`}
              onPointerDown={() => setIsPointerPainting(true)}
              onPointerUp={() => setIsPointerPainting(false)}
              onPointerCancel={() => setIsPointerPainting(false)}
              onPointerMove={handleSvgPointerMove}
            >
              {/* Antennae */}
              <path
                d="M178 86 Q156 38 130 44"
                fill="none"
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle cx="126" cy="45" r="11" strokeWidth="4.5" {...partProps('leftAntennaTip')} />

              <path
                d="M202 86 Q224 38 250 44"
                fill="none"
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle cx="254" cy="45" r="11" strokeWidth="4.5" {...partProps('rightAntennaTip')} />

              {/* Left Upper Wing — Outer & Inner Bands */}
              <path
                d="M175 130 C125 36, 18 36, 20 122 C22 174, 96 188, 170 162 Z"
                strokeWidth="6"
                {...partProps('leftUpperOuter')}
              />
              <path
                d="M172 135 C140 88, 92 92, 92 134 C92 162, 134 166, 168 156 Z"
                strokeWidth="5"
                {...partProps('leftUpperInner')}
              />
              {/* Left Upper Wing Tip & Spots */}
              <ellipse cx="52" cy="84" rx="22" ry="16" transform="rotate(-28 52 84)" strokeWidth="4.5" {...partProps('leftUpperTip')} />
              <circle cx="80" cy="128" r="22" strokeWidth="4.5" {...partProps('leftUpperSpot')} />
              <circle cx="122" cy="82" r="14" strokeWidth="4.5" {...partProps('leftUpperMiniSpot')} />

              {/* Right Upper Wing — Outer & Inner Bands */}
              <path
                d="M205 130 C255 36, 362 36, 360 122 C358 174, 284 188, 210 162 Z"
                strokeWidth="6"
                {...partProps('rightUpperOuter')}
              />
              <path
                d="M208 135 C240 88, 288 92, 288 134 C288 162, 246 166, 212 156 Z"
                strokeWidth="5"
                {...partProps('rightUpperInner')}
              />
              {/* Right Upper Wing Tip & Spots */}
              <ellipse cx="328" cy="84" rx="22" ry="16" transform="rotate(28 328 84)" strokeWidth="4.5" {...partProps('rightUpperTip')} />
              <circle cx="300" cy="128" r="22" strokeWidth="4.5" {...partProps('rightUpperSpot')} />
              <circle cx="258" cy="82" r="14" strokeWidth="4.5" {...partProps('rightUpperMiniSpot')} />

              {/* Left Lower Wing — Outer & Inner Bands */}
              <path
                d="M172 168 C108 168, 44 192, 58 244 C72 288, 146 272, 178 214 Z"
                strokeWidth="6"
                {...partProps('leftLowerOuter')}
              />
              <path
                d="M170 176 C136 180, 108 198, 114 224 C120 246, 152 238, 172 208 Z"
                strokeWidth="5"
                {...partProps('leftLowerInner')}
              />
              <circle cx="94" cy="230" r="20" strokeWidth="4.5" {...partProps('leftLowerSpot')} />
              <circle cx="136" cy="248" r="13" strokeWidth="4.5" {...partProps('leftLowerMiniSpot')} />

              {/* Right Lower Wing — Outer & Inner Bands */}
              <path
                d="M208 168 C272 168, 336 192, 322 244 C308 288, 234 272, 202 214 Z"
                strokeWidth="6"
                {...partProps('rightLowerOuter')}
              />
              <path
                d="M210 176 C244 180, 272 198, 266 224 C260 246, 228 238, 208 208 Z"
                strokeWidth="5"
                {...partProps('rightLowerInner')}
              />
              <circle cx="286" cy="230" r="20" strokeWidth="4.5" {...partProps('rightLowerSpot')} />
              <circle cx="244" cy="248" r="13" strokeWidth="4.5" {...partProps('rightLowerMiniSpot')} />

              {/* 3-Segment Paintable Body */}
              <ellipse cx="190" cy="146" rx="18" ry="20" strokeWidth="5.5" {...partProps('bodyTop')} />
              <ellipse cx="190" cy="182" rx="17" ry="20" strokeWidth="5.5" {...partProps('bodyMid')} />
              <ellipse cx="190" cy="216" rx="15" ry="20" strokeWidth="5.5" {...partProps('bodyBottom')} />

              {/* Cute Head */}
              <circle cx="190" cy="102" r="25" strokeWidth="6" {...partProps('head')} />
              {/* Cute Smiling Face */}
              <circle cx="181" cy="98" r="3.8" fill="#1e293b" className="pointer-events-none" />
              <circle cx="199" cy="98" r="3.8" fill="#1e293b" className="pointer-events-none" />
              <path
                d="M182 108 Q190 116 198 108"
                fill="none"
                stroke="#1e293b"
                strokeWidth="3.5"
                strokeLinecap="round"
                className="pointer-events-none"
              />
              <circle cx="173" cy="105" r="3.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
              <circle cx="207" cy="105" r="3.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
            </svg>
          </div>
        ) : (
          <div className="animate-pop-in flex flex-col items-center gap-4 bg-white/90 rounded-[2.5rem] border-4 border-sky-300 shadow-xl p-6 text-center max-w-md">
            <span className="text-6xl animate-bounce">🦋✨</span>
            <h2 className="text-2xl sm:text-3xl font-black text-sky-800">
              {tVoice('butterfly_fly', lang)}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              <button
                type="button"
                onClick={handlePaintAnother}
                className="kid-btn flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-lg py-4 px-4 border-4 border-emerald-500 cursor-pointer"
              >
                <RotateCw className="w-6 h-6" />
                <span>{tUi('paintAnother', lang)}</span>
              </button>
              <button
                type="button"
                onClick={onOpenPhotoBooth}
                className="kid-btn flex items-center justify-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-lg py-4 px-4 border-4 border-pink-600 cursor-pointer"
              >
                <Camera className="w-6 h-6" />
                <span>{tUi('takeSelfieReward', lang)}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Paint Palette + Clear + Done! Fly! Controls */}
      {phase === 'painting' && (
        <div className="w-full flex flex-col items-center gap-2.5 shrink-0 pb-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white/90 rounded-3xl px-3 py-2.5 border-2 border-sky-200 shadow">
            {PALETTE.map((c) => {
              const isSelected = selectedColor.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectColor(c)}
                  className={`w-11 h-11 sm:w-14 sm:h-14 rounded-full border-4 transition-transform cursor-pointer shadow ${
                    isSelected ? 'scale-125 ring-4 ring-amber-400 border-white' : 'border-white hover:scale-110'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  aria-label={tVoice(c.voiceClip, lang)}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-3 w-full max-w-md">
            <button
              type="button"
              onClick={handleClear}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-black text-base sm:text-lg px-4 py-3 border-4 border-slate-300 cursor-pointer"
            >
              <Eraser className="w-5 h-5" />
              <span>{tUi('clearColors', lang)}</span>
            </button>

            <button
              type="button"
              onClick={handleDoneFly}
              className="kid-btn flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 text-emerald-950 font-black text-xl sm:text-2xl px-6 py-3 border-4 border-teal-500 cursor-pointer"
            >
              <Sparkles className="w-6 h-6" />
              <span>{tUi('doneFly', lang)}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
