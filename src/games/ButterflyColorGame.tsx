import React, { useEffect, useState } from 'react';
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
  ring: string;
  voiceClip: VoiceClipId;
}

const PALETTE: PaintColor[] = [
  { id: 'red', hex: '#ef4444', ring: '#b91c1c', voiceClip: 'color_red' },
  { id: 'orange', hex: '#f97316', ring: '#c2410c', voiceClip: 'color_orange' },
  { id: 'yellow', hex: '#facc15', ring: '#ca8a04', voiceClip: 'color_yellow' },
  { id: 'green', hex: '#22c55e', ring: '#15803d', voiceClip: 'color_green' },
  { id: 'blue', hex: '#38bdf8', ring: '#0284c7', voiceClip: 'color_blue' },
  { id: 'purple', hex: '#a855f7', ring: '#7e22ce', voiceClip: 'color_purple' },
  { id: 'pink', hex: '#ec4899', ring: '#be185d', voiceClip: 'color_pink' },
];

type PartId =
  | 'leftUpperWing'
  | 'rightUpperWing'
  | 'leftLowerWing'
  | 'rightLowerWing'
  | 'leftUpperSpot'
  | 'rightUpperSpot'
  | 'leftLowerSpot'
  | 'rightLowerSpot'
  | 'body'
  | 'head';

const INITIAL_COLORS: Record<PartId, string> = {
  leftUpperWing: '#ffffff',
  rightUpperWing: '#ffffff',
  leftLowerWing: '#ffffff',
  rightLowerWing: '#ffffff',
  leftUpperSpot: '#fef9c3',
  rightUpperSpot: '#fef9c3',
  leftLowerSpot: '#fce7f3',
  rightLowerSpot: '#fce7f3',
  body: '#fde68a',
  head: '#fde68a',
};

export const ButterflyColorGame: React.FC<ButterflyColorGameProps> = ({
  onEarnStar,
  onOpenPhotoBooth,
}) => {
  const { lang, speak } = useLanguage();
  const [selectedColor, setSelectedColor] = useState<PaintColor>(PALETTE[6]); // Start with bright pink
  const [partColors, setPartColors] = useState<Record<PartId, string>>({ ...INITIAL_COLORS });
  const [phase, setPhase] = useState<'painting' | 'flying' | 'flown'>('painting');
  const [isPointerPainting, setIsPointerPainting] = useState(false);

  useEffect(() => {
    speak('butterfly_intro', true);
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
    setPhase('flying');
    playFanfare();
    speak('butterfly_fly', false);
    onEarnStar();
    confetti({
      particleCount: 80,
      spread: 85,
      origin: { y: 0.65 },
    });

    window.setTimeout(() => {
      setPhase('flown');
    }, 2800);
  };

  const handlePaintAnother = () => {
    playPop(2);
    setPartColors({ ...INITIAL_COLORS });
    setPhase('painting');
    speak('butterfly_intro', true);
  };

  // Allow dragging finger across wings to paint smoothly (supports touch & multi-touch)
  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isPointerPainting || phase !== 'painting') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const part = el?.getAttribute('data-part') as PartId | null;
    if (part) {
      paintPart(part);
    }
  };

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
          {tVoice('butterfly_intro', lang)}
        </span>
        <Volume2 className="w-5 h-5 sm:w-6 sm:h-6 text-sky-500 shrink-0" />
      </button>

      {/* Butterfly Canvas Stage */}
      <div className="relative flex-1 flex items-center justify-center w-full min-h-0 my-2">
        {/* Decorative sky clouds */}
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
              viewBox="0 0 360 280"
              className={`w-[290px] h-[230px] sm:w-[370px] sm:h-[290px] drop-shadow-xl touch-none ${
                phase === 'flying' ? 'animate-butterfly-flap' : ''
              }`}
              onPointerDown={() => setIsPointerPainting(true)}
              onPointerUp={() => setIsPointerPainting(false)}
              onPointerCancel={() => setIsPointerPainting(false)}
              onPointerMove={handleSvgPointerMove}
            >
              {/* Antennae */}
              <path
                d="M168 82 Q148 36 126 42"
                fill="none"
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle cx="124" cy="43" r="8" fill="#f472b6" stroke="#334155" strokeWidth="4" />
              <path
                d="M192 82 Q212 36 234 42"
                fill="none"
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle cx="236" cy="43" r="8" fill="#f472b6" stroke="#334155" strokeWidth="4" />

              {/* Left Upper Wing */}
              <path
                data-part="leftUpperWing"
                d="M166 125 C120 42, 22 40, 24 118 C26 168, 92 178, 162 156 Z"
                fill={partColors.leftUpperWing}
                stroke="#334155"
                strokeWidth="6"
                strokeLinejoin="round"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('leftUpperWing');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Right Upper Wing */}
              <path
                data-part="rightUpperWing"
                d="M194 125 C240 42, 338 40, 336 118 C334 168, 268 178, 198 156 Z"
                fill={partColors.rightUpperWing}
                stroke="#334155"
                strokeWidth="6"
                strokeLinejoin="round"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('rightUpperWing');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Left Lower Wing */}
              <path
                data-part="leftLowerWing"
                d="M164 160 C105 162, 46 184, 58 232 C70 272, 138 258, 168 206 Z"
                fill={partColors.leftLowerWing}
                stroke="#334155"
                strokeWidth="6"
                strokeLinejoin="round"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('leftLowerWing');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Right Lower Wing */}
              <path
                data-part="rightLowerWing"
                d="M196 160 C255 162, 314 184, 302 232 C290 272, 222 258, 192 206 Z"
                fill={partColors.rightLowerWing}
                stroke="#334155"
                strokeWidth="6"
                strokeLinejoin="round"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('rightLowerWing');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Upper Wing Decorative Spots */}
              <circle
                data-part="leftUpperSpot"
                cx="86"
                cy="112"
                r="26"
                fill={partColors.leftUpperSpot}
                stroke="#334155"
                strokeWidth="5"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('leftUpperSpot');
                }}
                className="cursor-pointer transition-colors duration-150"
              />
              <circle
                data-part="rightUpperSpot"
                cx="274"
                cy="112"
                r="26"
                fill={partColors.rightUpperSpot}
                stroke="#334155"
                strokeWidth="5"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('rightUpperSpot');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Lower Wing Decorative Spots */}
              <circle
                data-part="leftLowerSpot"
                cx="104"
                cy="214"
                r="20"
                fill={partColors.leftLowerSpot}
                stroke="#334155"
                strokeWidth="5"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('leftLowerSpot');
                }}
                className="cursor-pointer transition-colors duration-150"
              />
              <circle
                data-part="rightLowerSpot"
                cx="256"
                cy="214"
                r="20"
                fill={partColors.rightLowerSpot}
                stroke="#334155"
                strokeWidth="5"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('rightLowerSpot');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Butterfly Body */}
              <ellipse
                data-part="body"
                cx="180"
                cy="172"
                rx="18"
                ry="54"
                fill={partColors.body}
                stroke="#334155"
                strokeWidth="6"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('body');
                }}
                className="cursor-pointer transition-colors duration-150"
              />

              {/* Butterfly Cute Head */}
              <circle
                data-part="head"
                cx="180"
                cy="98"
                r="24"
                fill={partColors.head}
                stroke="#334155"
                strokeWidth="6"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsPointerPainting(true);
                  paintPart('head');
                }}
                className="cursor-pointer transition-colors duration-150"
              />
              {/* Cute Smiling Face */}
              <circle cx="171" cy="94" r="3.8" fill="#1e293b" className="pointer-events-none" />
              <circle cx="189" cy="94" r="3.8" fill="#1e293b" className="pointer-events-none" />
              <path
                d="M172 104 Q180 112 188 104"
                fill="none"
                stroke="#1e293b"
                strokeWidth="3.5"
                strokeLinecap="round"
                className="pointer-events-none"
              />
              <circle cx="164" cy="101" r="3.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
              <circle cx="196" cy="101" r="3.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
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
          {/* Paint Pots */}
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

          {/* Action Buttons */}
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
