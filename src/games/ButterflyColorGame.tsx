import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Check, Eraser, RotateCw, Sparkles, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { playFanfare, playPop } from '../audio/sfx';

interface ButterflyColorGameProps {
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
}

type TemplateId = 'butterfly' | 'bird' | 'balloon' | 'rocket';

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

const TEMPLATES: { id: TemplateId; emoji: string; label: Record<Language, string> }[] = [
  { id: 'butterfly', emoji: '🦋', label: { yue: '蝴蝶', en: 'Butterfly' } },
  { id: 'bird', emoji: '🐦', label: { yue: '小鳥', en: 'Bird' } },
  { id: 'balloon', emoji: '🎈', label: { yue: '熱氣球', en: 'Balloon' } },
  { id: 'rocket', emoji: '🚀', label: { yue: '火箭', en: 'Rocket' } },
];

const INITIAL_COLORS: Record<TemplateId, Record<string, string>> = {
  butterfly: {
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
  },
  bird: {
    bodyMain: '#ffffff',
    belly: '#fef9c3',
    head: '#f8fafc',
    crest1: '#fce7f3',
    crest2: '#e0f2fe',
    beakTop: '#fde68a',
    beakBottom: '#fed7aa',
    wingOuter: '#ffffff',
    wingInner: '#e0f2fe',
    wingSpot: '#fce7f3',
    tailTop: '#ffffff',
    tailMid: '#fef9c3',
    tailBottom: '#dcfce7',
    feet: '#fdba74',
  },
  balloon: {
    panel1: '#ffffff',
    panel2: '#fef9c3',
    panel3: '#ffffff',
    panel4: '#e0f2fe',
    panel5: '#ffffff',
    topCap: '#fce7f3',
    spotLeft: '#fce7f3',
    spotCenter: '#dcfce7',
    spotRight: '#fef3c7',
    collar: '#fde68a',
    basketRim: '#fed7aa',
    basketLeft: '#fef3c7',
    basketCenter: '#ffffff',
    basketRight: '#fef3c7',
  },
  rocket: {
    nose: '#fce7f3',
    hullTop: '#ffffff',
    hullMid: '#f8fafc',
    hullBottom: '#ffffff',
    windowRing: '#fde68a',
    windowGlass: '#e0f2fe',
    finLeft: '#fce7f3',
    finRight: '#fce7f3',
    finCenter: '#fef9c3',
    nozzle: '#e2e8f0',
    flameOuter: '#fed7aa',
    flameInner: '#fef08a',
  },
};

const FLY_DURATION_MS = 7200;

export const ButterflyColorGame: React.FC<ButterflyColorGameProps> = ({
  onEarnStar,
  onOpenPhotoBooth,
}) => {
  const { lang, speak } = useLanguage();
  const [template, setTemplate] = useState<TemplateId>('butterfly');
  const [selectedColor, setSelectedColor] = useState<PaintColor>(PALETTE[6]);
  const [partColors, setPartColors] = useState<Record<string, string>>(() => ({
    ...INITIAL_COLORS.butterfly,
  }));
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

  const switchTemplate = (next: TemplateId) => {
    if (phase === 'flying') return;
    clearTimers();
    playPop(2);
    setTemplate(next);
    setPartColors({ ...INITIAL_COLORS[next] });
    setPhase('painting');
  };

  const paintPart = (part: string) => {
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
    setPartColors({ ...INITIAL_COLORS[template] });
  };

  const handleDoneFly = () => {
    if (phase !== 'painting') return;
    clearTimers();
    setPhase('flying');
    playFanfare();
    speak('butterfly_fly', false);
    onEarnStar();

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
    setPartColors({ ...INITIAL_COLORS[template] });
    setPhase('painting');
    speak('butterfly_intro', true);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isPointerPainting || phase !== 'painting') return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const part = el?.getAttribute('data-part');
    if (part) {
      paintPart(part);
    }
  };

  const partProps = (part: string) => ({
    'data-part': part,
    fill: partColors[part] || '#ffffff',
    stroke: '#334155',
    strokeLinejoin: 'round' as const,
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      setIsPointerPainting(true);
      paintPart(part);
    },
    className: 'cursor-pointer transition-colors duration-150',
  });

  const activeTemplateEmoji = TEMPLATES.find((t) => t.id === template)?.emoji || '🦋';
  const shouldFlap = phase === 'flying' && (template === 'butterfly' || template === 'bird');

  const renderSvg = () => {
    const svgClasses = `w-[94vw] max-w-[560px] max-h-[50dvh] h-auto drop-shadow-xl touch-none ${
      shouldFlap ? 'animate-butterfly-flap' : ''
    }`;

    if (template === 'butterfly') {
      return (
        <svg
          viewBox="0 0 380 300"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          {/* Antennae */}
          <path d="M178 86 Q156 38 130 44" fill="none" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
          <circle cx="126" cy="45" r="11" strokeWidth="4.5" {...partProps('leftAntennaTip')} />
          <path d="M202 86 Q224 38 250 44" fill="none" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
          <circle cx="254" cy="45" r="11" strokeWidth="4.5" {...partProps('rightAntennaTip')} />

          {/* Left Upper Wing */}
          <path d="M175 130 C125 36, 18 36, 20 122 C22 174, 96 188, 170 162 Z" strokeWidth="6" {...partProps('leftUpperOuter')} />
          <path d="M172 135 C140 88, 92 92, 92 134 C92 162, 134 166, 168 156 Z" strokeWidth="5" {...partProps('leftUpperInner')} />
          <ellipse cx="52" cy="84" rx="22" ry="16" transform="rotate(-28 52 84)" strokeWidth="4.5" {...partProps('leftUpperTip')} />
          <circle cx="80" cy="128" r="22" strokeWidth="4.5" {...partProps('leftUpperSpot')} />
          <circle cx="122" cy="82" r="14" strokeWidth="4.5" {...partProps('leftUpperMiniSpot')} />

          {/* Right Upper Wing */}
          <path d="M205 130 C255 36, 362 36, 360 122 C358 174, 284 188, 210 162 Z" strokeWidth="6" {...partProps('rightUpperOuter')} />
          <path d="M208 135 C240 88, 288 92, 288 134 C288 162, 246 166, 212 156 Z" strokeWidth="5" {...partProps('rightUpperInner')} />
          <ellipse cx="328" cy="84" rx="22" ry="16" transform="rotate(28 328 84)" strokeWidth="4.5" {...partProps('rightUpperTip')} />
          <circle cx="300" cy="128" r="22" strokeWidth="4.5" {...partProps('rightUpperSpot')} />
          <circle cx="258" cy="82" r="14" strokeWidth="4.5" {...partProps('rightUpperMiniSpot')} />

          {/* Left Lower Wing */}
          <path d="M172 168 C108 168, 44 192, 58 244 C72 288, 146 272, 178 214 Z" strokeWidth="6" {...partProps('leftLowerOuter')} />
          <path d="M170 176 C136 180, 108 198, 114 224 C120 246, 152 238, 172 208 Z" strokeWidth="5" {...partProps('leftLowerInner')} />
          <circle cx="94" cy="230" r="20" strokeWidth="4.5" {...partProps('leftLowerSpot')} />
          <circle cx="136" cy="248" r="13" strokeWidth="4.5" {...partProps('leftLowerMiniSpot')} />

          {/* Right Lower Wing */}
          <path d="M208 168 C272 168, 336 192, 322 244 C308 288, 234 272, 202 214 Z" strokeWidth="6" {...partProps('rightLowerOuter')} />
          <path d="M210 176 C244 180, 272 198, 266 224 C260 246, 228 238, 208 208 Z" strokeWidth="5" {...partProps('rightLowerInner')} />
          <circle cx="286" cy="230" r="20" strokeWidth="4.5" {...partProps('rightLowerSpot')} />
          <circle cx="244" cy="248" r="13" strokeWidth="4.5" {...partProps('rightLowerMiniSpot')} />

          {/* 3-Segment Body & Head */}
          <ellipse cx="190" cy="146" rx="18" ry="20" strokeWidth="5.5" {...partProps('bodyTop')} />
          <ellipse cx="190" cy="182" rx="17" ry="20" strokeWidth="5.5" {...partProps('bodyMid')} />
          <ellipse cx="190" cy="216" rx="15" ry="20" strokeWidth="5.5" {...partProps('bodyBottom')} />
          <circle cx="190" cy="102" r="25" strokeWidth="6" {...partProps('head')} />
          <circle cx="181" cy="98" r="3.8" fill="#1e293b" className="pointer-events-none" />
          <circle cx="199" cy="98" r="3.8" fill="#1e293b" className="pointer-events-none" />
          <path d="M182 108 Q190 116 198 108" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" className="pointer-events-none" />
          <circle cx="173" cy="105" r="3.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
          <circle cx="207" cy="105" r="3.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
        </svg>
      );
    }

    if (template === 'bird') {
      return (
        <svg
          viewBox="0 0 380 290"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          {/* Tail Feathers */}
          <path d="M98 166 L26 122 L38 164 Z" strokeWidth="5.5" {...partProps('tailTop')} />
          <path d="M98 176 L20 176 L38 206 Z" strokeWidth="5.5" {...partProps('tailMid')} />
          <path d="M104 186 L42 228 L76 238 Z" strokeWidth="5.5" {...partProps('tailBottom')} />

          {/* Feet */}
          <path d="M168 232 L162 268 M162 268 L146 274 M162 268 L178 274 M214 232 L220 268 M220 268 L204 274 M220 268 L236 274" stroke="#334155" strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="162" cy="268" rx="18" ry="8" strokeWidth="4" {...partProps('feet')} />
          <ellipse cx="220" cy="268" rx="18" ry="8" strokeWidth="4" {...partProps('feet')} />

          {/* Crest Feathers on Head */}
          <path d="M236 68 Q224 22 256 36 Q266 44 256 70 Z" strokeWidth="5" {...partProps('crest1')} />
          <path d="M254 72 Q268 30 288 48 Q292 60 270 78 Z" strokeWidth="5" {...partProps('crest2')} />

          {/* Main Body & Belly */}
          <ellipse cx="182" cy="176" rx="94" ry="66" strokeWidth="6" {...partProps('bodyMain')} />
          <path d="M116 190 Q186 246 264 196 Q244 242 182 242 Q128 242 116 190 Z" strokeWidth="5" {...partProps('belly')} />

          {/* Head */}
          <circle cx="256" cy="116" r="52" strokeWidth="6" {...partProps('head')} />

          {/* Beak */}
          <path d="M304 102 L356 118 L304 128 Z" strokeWidth="5.5" {...partProps('beakTop')} />
          <path d="M304 128 L342 138 L300 144 Z" strokeWidth="5" {...partProps('beakBottom')} />

          {/* Layered Wing */}
          <path d="M126 144 C156 112, 224 120, 232 162 C238 198, 178 214, 122 194 C104 186, 108 160, 126 144 Z" strokeWidth="6" {...partProps('wingOuter')} />
          <path d="M142 154 C166 134, 208 140, 212 164 C216 186, 176 194, 142 182 Z" strokeWidth="4.5" {...partProps('wingInner')} />
          <circle cx="176" cy="166" r="16" strokeWidth="4" {...partProps('wingSpot')} />

          {/* Cute Eye & Cheek */}
          <circle cx="272" cy="108" r="8" fill="#1e293b" className="pointer-events-none" />
          <circle cx="275" cy="105" r="3" fill="#ffffff" className="pointer-events-none" />
          <ellipse cx="282" cy="126" rx="9" ry="5.5" fill="#fb7185" opacity="0.6" className="pointer-events-none" />
        </svg>
      );
    }

    if (template === 'balloon') {
      return (
        <svg
          viewBox="0 0 340 320"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          {/* Ropes */}
          <line x1="138" y1="216" x2="144" y2="250" stroke="#334155" strokeWidth="5" />
          <line x1="202" y1="216" x2="196" y2="250" stroke="#334155" strokeWidth="5" />

          {/* 5 Vertical Balloon Panels */}
          <path d="M170 24 C96 24, 52 78, 62 138 C70 182, 110 206, 134 216 L152 216 C126 186, 106 150, 108 106 C110 66, 136 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel1')} />
          <path d="M170 24 C136 34, 110 66, 108 106 C106 150, 126 186, 152 216 L166 216 C152 178, 146 138, 148 96 C150 58, 158 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel2')} />
          <path d="M170 24 C158 34, 150 58, 148 96 C146 138, 152 178, 166 216 L174 216 C188 178, 194 138, 192 96 C190 58, 182 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel3')} />
          <path d="M170 24 C182 34, 190 58, 192 96 C194 138, 188 178, 174 216 L188 216 C214 186, 234 150, 232 106 C230 66, 204 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel4')} />
          <path d="M170 24 C204 34, 230 66, 232 106 C234 150, 214 186, 188 216 L206 216 C230 206, 270 182, 278 138 C288 78, 244 24, 170 24 Z" strokeWidth="5.5" {...partProps('panel5')} />

          {/* Top Cap & Decorative Circles */}
          <ellipse cx="170" cy="26" rx="26" ry="10" strokeWidth="4.5" {...partProps('topCap')} />
          <circle cx="96" cy="116" r="18" strokeWidth="4.5" {...partProps('spotLeft')} />
          <circle cx="170" cy="112" r="22" strokeWidth="4.5" {...partProps('spotCenter')} />
          <circle cx="244" cy="116" r="18" strokeWidth="4.5" {...partProps('spotRight')} />

          {/* Collar Band */}
          <rect x="130" y="210" width="80" height="16" rx="8" strokeWidth="5" {...partProps('collar')} />

          {/* Basket */}
          <rect x="132" y="246" width="76" height="14" rx="6" strokeWidth="5" {...partProps('basketRim')} />
          <rect x="136" y="260" width="22" height="42" rx="4" strokeWidth="4.5" {...partProps('basketLeft')} />
          <rect x="158" y="260" width="24" height="42" rx="4" strokeWidth="4.5" {...partProps('basketCenter')} />
          <rect x="182" y="260" width="22" height="42" rx="4" strokeWidth="4.5" {...partProps('basketRight')} />
        </svg>
      );
    }

    // Rocket
    return (
      <svg
        viewBox="0 0 340 320"
        className={svgClasses}
        onPointerDown={() => setIsPointerPainting(true)}
        onPointerUp={() => setIsPointerPainting(false)}
        onPointerCancel={() => setIsPointerPainting(false)}
        onPointerMove={handleSvgPointerMove}
      >
        {/* Flame */}
        <path d="M140 244 Q170 314 200 244 Z" strokeWidth="5" {...partProps('flameOuter')} />
        <path d="M154 246 Q170 290 186 246 Z" strokeWidth="4" {...partProps('flameInner')} />

        {/* Side Fins */}
        <path d="M126 178 C86 196, 76 232, 92 254 L132 228 Z" strokeWidth="5.5" {...partProps('finLeft')} />
        <path d="M214 178 C254 196, 264 232, 248 254 L208 228 Z" strokeWidth="5.5" {...partProps('finRight')} />

        {/* Booster Nozzle */}
        <path d="M140 228 L200 228 L192 248 L148 248 Z" strokeWidth="5" {...partProps('nozzle')} />

        {/* Rocket Hull 3 Stripes */}
        <path d="M170 20 C142 46, 128 72, 124 94 L216 94 C212 72, 198 46, 170 20 Z" strokeWidth="5.5" {...partProps('nose')} />
        <path d="M124 94 C118 122, 118 150, 122 174 L218 174 C222 150, 222 122, 216 94 Z" strokeWidth="5.5" {...partProps('hullTop')} />
        <path d="M122 174 C124 196, 130 214, 136 228 L204 228 C210 214, 216 196, 218 174 Z" strokeWidth="5.5" {...partProps('hullBottom')} />

        {/* Center Fin */}
        <rect x="160" y="188" width="20" height="44" rx="10" strokeWidth="4.5" {...partProps('finCenter')} />

        {/* Porthole Window */}
        <circle cx="170" cy="136" r="32" strokeWidth="5.5" {...partProps('windowRing')} />
        <circle cx="170" cy="136" r="20" strokeWidth="4.5" {...partProps('windowGlass')} />
      </svg>
    );
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto px-3 sm:px-6 py-2 sm:py-3 overflow-hidden">
      {/* Top Bar: Template Switcher (Butterfly, Bird, Balloon, Rocket) + Replay Voice */}
      <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2.5 bg-white/90 rounded-2xl sm:rounded-3xl p-1.5 border-2 sm:border-4 border-sky-200 shadow-sm">
          {TEMPLATES.map((t) => {
            const active = template === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTemplate(t.id)}
                className={`kid-btn flex items-center gap-1.5 rounded-xl sm:rounded-2xl px-3 py-1.5 sm:px-4 sm:py-2 font-black text-sm sm:text-lg border-2 cursor-pointer transition-all ${
                  active
                    ? 'bg-sky-500 text-white border-sky-600 scale-105'
                    : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                }`}
              >
                <span className="text-xl sm:text-2xl">{t.emoji}</span>
                <span className="hidden sm:inline">{t.label[lang]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => speak('butterfly_intro', true)}
          className="kid-btn flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* Huge Coloring Stage */}
      <div className="relative flex-1 flex items-center justify-center w-full min-h-0 my-1">
        <div className="pointer-events-none absolute top-3 left-6 text-4xl opacity-60 animate-float-slow">☁️</div>
        <div
          className="pointer-events-none absolute top-6 right-8 text-4xl opacity-60 animate-float-slow"
          style={{ animationDelay: '1.1s' }}
        >
          ☁️
        </div>
        <div className="pointer-events-none absolute bottom-2 left-8 text-3xl opacity-70">🌸</div>
        <div className="pointer-events-none absolute bottom-3 right-10 text-3xl opacity-70">🌼</div>

        {phase !== 'flown' ? (
          <div className={phase === 'flying' ? 'animate-butterfly-fly' : 'animate-float-slow'}>
            {renderSvg()}
          </div>
        ) : (
          <div className="animate-pop-in flex flex-col items-center gap-4 bg-white/95 rounded-[2.5rem] border-4 border-sky-300 shadow-xl p-6 text-center max-w-md">
            <span className="text-6xl animate-bounce">{activeTemplateEmoji}✨</span>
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

      {/* Huge, Easy-to-Tap Paint Palette + Clear + Done! Fly! */}
      {phase === 'painting' && (
        <div className="w-full flex flex-col items-center gap-2.5 sm:gap-3 shrink-0 pb-1">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 bg-white/95 rounded-[2rem] px-3.5 py-2.5 sm:px-6 sm:py-3.5 border-4 border-sky-200 shadow-md">
            {PALETTE.map((c) => {
              const isSelected = selectedColor.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectColor(c)}
                  className={`kid-btn flex items-center justify-center w-14 h-14 sm:w-[70px] sm:h-[70px] md:w-20 md:h-20 rounded-full border-4 transition-transform cursor-pointer ${
                    isSelected
                      ? 'scale-115 ring-4 ring-amber-400 border-white'
                      : 'border-white hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  aria-label={tVoice(c.voiceClip, lang)}
                >
                  {isSelected && <Check className="w-8 h-8 sm:w-10 sm:h-10 text-white stroke-[4] drop-shadow" />}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-3 w-full max-w-lg">
            <button
              type="button"
              onClick={handleClear}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-black text-base sm:text-xl px-5 py-3.5 border-4 border-slate-300 cursor-pointer"
            >
              <Eraser className="w-5 h-5 sm:w-6 sm:h-6" />
              <span>{tUi('clearColors', lang)}</span>
            </button>

            <button
              type="button"
              onClick={handleDoneFly}
              className="kid-btn flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 text-emerald-950 font-black text-xl sm:text-2xl px-6 py-3.5 border-4 border-teal-500 cursor-pointer"
            >
              <Sparkles className="w-6 h-6 sm:w-7 sm:h-7" />
              <span>{tUi('doneFly', lang)}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
