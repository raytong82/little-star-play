import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Check, Eraser, Home, RotateCw, Sparkles, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { playFanfare, playPop } from '../audio/sfx';

interface ButterflyColorGameProps {
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type TemplateId = 'butterfly' | 'balloon' | 'rocket' | 'finny' | 'mimi' | 'pip';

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

const TEMPLATES: {
  id: TemplateId;
  emoji: string;
  label: Record<Language, string>;
  introClip: VoiceClipId;
  flyClip: VoiceClipId;
}[] = [
  {
    id: 'butterfly',
    emoji: '🦋',
    label: { yue: '蝴蝶', en: 'Butterfly' },
    introClip: 'butterfly_intro',
    flyClip: 'butterfly_fly',
  },
  {
    id: 'balloon',
    emoji: '🎈',
    label: { yue: '熱氣球', en: 'Balloon' },
    introClip: 'coloring_intro_balloon',
    flyClip: 'coloring_fly_balloon',
  },
  {
    id: 'rocket',
    emoji: '🚀',
    label: { yue: '火箭', en: 'Rocket' },
    introClip: 'coloring_intro_rocket',
    flyClip: 'coloring_fly_rocket',
  },
  {
    id: 'finny',
    emoji: '🦈',
    label: { yue: '小鯊魚', en: 'Finny' },
    introClip: 'coloring_intro_finny',
    flyClip: 'coloring_fly_finny',
  },
  {
    id: 'mimi',
    emoji: '🐰',
    label: { yue: '米米兔', en: 'Mimi' },
    introClip: 'coloring_intro_mimi',
    flyClip: 'coloring_fly_mimi',
  },
  {
    id: 'pip',
    emoji: '🦊',
    label: { yue: '星星狐', en: 'Pip' },
    introClip: 'coloring_intro_pip',
    flyClip: 'coloring_fly_pip',
  },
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
  finny: {
    dorsalFin: '#e0f2fe',
    leftFin: '#e0f2fe',
    rightFin: '#e0f2fe',
    tailTop: '#bae6fd',
    tailBottom: '#bae6fd',
    body: '#ffffff',
    belly: '#f8fafc',
    starBadge: '#fef08a',
    mouth: '#fce7f3',
    bubble1: '#e0f2fe',
    bubble2: '#fef9c3',
    bubble3: '#fce7f3',
  },
  mimi: {
    leftEar: '#f3e8ff',
    rightEar: '#f3e8ff',
    leftEarBall: '#fce7f3',
    rightEarBall: '#fce7f3',
    hood: '#f3e8ff',
    face: '#ffffff',
    foreheadHeart: '#fce7f3',
    bowLeft: '#fef9c3',
    bowRight: '#fef9c3',
    bowCenter: '#fce7f3',
    tummyOuter: '#f8fafc',
    tummyHeart: '#fce7f3',
  },
  pip: {
    leftEarOuter: '#ffe4e6',
    leftEarInner: '#ffffff',
    rightEarOuter: '#ffe4e6',
    rightEarInner: '#ffffff',
    crown: '#fef08a',
    crownGem: '#e0f2fe',
    head: '#ffffff',
    muzzle: '#fff1f2',
    body: '#ffe4e6',
    belly: '#ffffff',
    starEmblem: '#fef08a',
    tail: '#ffe4e6',
    tailTip: '#ffffff',
  },
};

const FLY_DURATION_MS = 7200;

export const ButterflyColorGame: React.FC<ButterflyColorGameProps> = ({
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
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

  const activeTemplate = TEMPLATES.find((t) => t.id === template) || TEMPLATES[0];

  useEffect(() => {
    speak(TEMPLATES[0].introClip, true);
    return clearTimers;
  }, [speak]);

  const switchTemplate = (next: TemplateId) => {
    if (phase === 'flying') return;
    clearTimers();
    playPop(2);
    const nextMeta = TEMPLATES.find((t) => t.id === next) || TEMPLATES[0];
    setTemplate(next);
    setPartColors({ ...INITIAL_COLORS[next] });
    setPhase('painting');
    speak(nextMeta.introClip, true);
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
    speak(activeTemplate.flyClip, false);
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
    speak(activeTemplate.introClip, true);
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

  const activeTemplateEmoji = activeTemplate.emoji;
  const shouldFlap = phase === 'flying' && template === 'butterfly';

  // Extra-large responsive SVG sizing so targets fill tablet screens generously!
  const svgClasses = `w-[96vw] sm:w-[88vw] max-w-[740px] h-[48dvh] sm:h-[58dvh] md:h-[62dvh] drop-shadow-xl touch-none ${
    shouldFlap ? 'animate-butterfly-flap' : ''
  }`;

  const renderSvg = () => {
    if (template === 'butterfly') {
      return (
        <svg
          viewBox="0 0 380 300"
          preserveAspectRatio="xMidYMid meet"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          <path d="M178 86 Q156 38 130 44" fill="none" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
          <circle cx="126" cy="45" r="11" strokeWidth="4.5" {...partProps('leftAntennaTip')} />
          <path d="M202 86 Q224 38 250 44" fill="none" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
          <circle cx="254" cy="45" r="11" strokeWidth="4.5" {...partProps('rightAntennaTip')} />

          <path d="M175 130 C125 36, 18 36, 20 122 C22 174, 96 188, 170 162 Z" strokeWidth="6" {...partProps('leftUpperOuter')} />
          <path d="M172 135 C140 88, 92 92, 92 134 C92 162, 134 166, 168 156 Z" strokeWidth="5" {...partProps('leftUpperInner')} />
          <ellipse cx="52" cy="84" rx="22" ry="16" transform="rotate(-28 52 84)" strokeWidth="4.5" {...partProps('leftUpperTip')} />
          <circle cx="80" cy="128" r="22" strokeWidth="4.5" {...partProps('leftUpperSpot')} />
          <circle cx="122" cy="82" r="14" strokeWidth="4.5" {...partProps('leftUpperMiniSpot')} />

          <path d="M205 130 C255 36, 362 36, 360 122 C358 174, 284 188, 210 162 Z" strokeWidth="6" {...partProps('rightUpperOuter')} />
          <path d="M208 135 C240 88, 288 92, 288 134 C288 162, 246 166, 212 156 Z" strokeWidth="5" {...partProps('rightUpperInner')} />
          <ellipse cx="328" cy="84" rx="22" ry="16" transform="rotate(28 328 84)" strokeWidth="4.5" {...partProps('rightUpperTip')} />
          <circle cx="300" cy="128" r="22" strokeWidth="4.5" {...partProps('rightUpperSpot')} />
          <circle cx="258" cy="82" r="14" strokeWidth="4.5" {...partProps('rightUpperMiniSpot')} />

          <path d="M172 168 C108 168, 44 192, 58 244 C72 288, 146 272, 178 214 Z" strokeWidth="6" {...partProps('leftLowerOuter')} />
          <path d="M170 176 C136 180, 108 198, 114 224 C120 246, 152 238, 172 208 Z" strokeWidth="5" {...partProps('leftLowerInner')} />
          <circle cx="94" cy="230" r="20" strokeWidth="4.5" {...partProps('leftLowerSpot')} />
          <circle cx="136" cy="248" r="13" strokeWidth="4.5" {...partProps('leftLowerMiniSpot')} />

          <path d="M208 168 C272 168, 336 192, 322 244 C308 288, 234 272, 202 214 Z" strokeWidth="6" {...partProps('rightLowerOuter')} />
          <path d="M210 176 C244 180, 272 198, 266 224 C260 246, 228 238, 208 208 Z" strokeWidth="5" {...partProps('rightLowerInner')} />
          <circle cx="286" cy="230" r="20" strokeWidth="4.5" {...partProps('rightLowerSpot')} />
          <circle cx="244" cy="248" r="13" strokeWidth="4.5" {...partProps('rightLowerMiniSpot')} />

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

    if (template === 'balloon') {
      return (
        <svg
          viewBox="0 0 340 320"
          preserveAspectRatio="xMidYMid meet"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          <line x1="138" y1="216" x2="144" y2="250" stroke="#334155" strokeWidth="5" />
          <line x1="202" y1="216" x2="196" y2="250" stroke="#334155" strokeWidth="5" />

          <path d="M170 24 C96 24, 52 78, 62 138 C70 182, 110 206, 134 216 L152 216 C126 186, 106 150, 108 106 C110 66, 136 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel1')} />
          <path d="M170 24 C136 34, 110 66, 108 106 C106 150, 126 186, 152 216 L166 216 C152 178, 146 138, 148 96 C150 58, 158 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel2')} />
          <path d="M170 24 C158 34, 150 58, 148 96 C146 138, 152 178, 166 216 L174 216 C188 178, 194 138, 192 96 C190 58, 182 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel3')} />
          <path d="M170 24 C182 34, 190 58, 192 96 C194 138, 188 178, 174 216 L188 216 C214 186, 234 150, 232 106 C230 66, 204 34, 170 24 Z" strokeWidth="5.5" {...partProps('panel4')} />
          <path d="M170 24 C204 34, 230 66, 232 106 C234 150, 214 186, 188 216 L206 216 C230 206, 270 182, 278 138 C288 78, 244 24, 170 24 Z" strokeWidth="5.5" {...partProps('panel5')} />

          <ellipse cx="170" cy="26" rx="26" ry="10" strokeWidth="4.5" {...partProps('topCap')} />
          <circle cx="96" cy="116" r="18" strokeWidth="4.5" {...partProps('spotLeft')} />
          <circle cx="170" cy="112" r="22" strokeWidth="4.5" {...partProps('spotCenter')} />
          <circle cx="244" cy="116" r="18" strokeWidth="4.5" {...partProps('spotRight')} />

          <rect x="130" y="210" width="80" height="16" rx="8" strokeWidth="5" {...partProps('collar')} />
          <rect x="132" y="246" width="76" height="14" rx="6" strokeWidth="5" {...partProps('basketRim')} />
          <rect x="136" y="260" width="22" height="42" rx="4" strokeWidth="4.5" {...partProps('basketLeft')} />
          <rect x="158" y="260" width="24" height="42" rx="4" strokeWidth="4.5" {...partProps('basketCenter')} />
          <rect x="182" y="260" width="22" height="42" rx="4" strokeWidth="4.5" {...partProps('basketRight')} />
        </svg>
      );
    }

    if (template === 'rocket') {
      return (
        <svg
          viewBox="0 0 340 320"
          preserveAspectRatio="xMidYMid meet"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          <path d="M140 244 Q170 314 200 244 Z" strokeWidth="5" {...partProps('flameOuter')} />
          <path d="M154 246 Q170 290 186 246 Z" strokeWidth="4" {...partProps('flameInner')} />
          <path d="M126 178 C86 196, 76 232, 92 254 L132 228 Z" strokeWidth="5.5" {...partProps('finLeft')} />
          <path d="M214 178 C254 196, 264 232, 248 254 L208 228 Z" strokeWidth="5.5" {...partProps('finRight')} />
          <path d="M140 228 L200 228 L192 248 L148 248 Z" strokeWidth="5" {...partProps('nozzle')} />
          <path d="M170 20 C142 46, 128 72, 124 94 L216 94 C212 72, 198 46, 170 20 Z" strokeWidth="5.5" {...partProps('nose')} />
          <path d="M124 94 C118 122, 118 150, 122 174 L218 174 C222 150, 222 122, 216 94 Z" strokeWidth="5.5" {...partProps('hullTop')} />
          <path d="M122 174 C124 196, 130 214, 136 228 L204 228 C210 214, 216 196, 218 174 Z" strokeWidth="5.5" {...partProps('hullBottom')} />
          <rect x="160" y="188" width="20" height="44" rx="10" strokeWidth="4.5" {...partProps('finCenter')} />
          <circle cx="170" cy="136" r="32" strokeWidth="5.5" {...partProps('windowRing')} />
          <circle cx="170" cy="136" r="20" strokeWidth="4.5" {...partProps('windowGlass')} />
        </svg>
      );
    }

    if (template === 'finny') {
      // Paintable Finny Baby Shark Buddy (12 parts)
      return (
        <svg
          viewBox="0 0 380 310"
          preserveAspectRatio="xMidYMid meet"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          {/* Floating Paintable Bubbles */}
          <circle cx="52" cy="70" r="18" strokeWidth="4.5" {...partProps('bubble1')} />
          <circle cx="328" cy="64" r="22" strokeWidth="4.5" {...partProps('bubble2')} />
          <circle cx="342" cy="116" r="13" strokeWidth="4" {...partProps('bubble3')} />

          {/* Tail Fin */}
          <path d="M188 240 L132 292 Q168 296 190 264 Z" strokeWidth="5.5" {...partProps('tailTop')} />
          <path d="M192 240 L248 292 Q212 296 190 264 Z" strokeWidth="5.5" {...partProps('tailBottom')} />

          {/* Dorsal Fin */}
          <path d="M156 76 Q190 12 224 78 Z" strokeWidth="6" {...partProps('dorsalFin')} />

          {/* Side Fins */}
          <path d="M88 164 Q26 184 74 220 Z" strokeWidth="6" {...partProps('leftFin')} />
          <path d="M292 164 Q354 184 306 220 Z" strokeWidth="6" {...partProps('rightFin')} />

          {/* Round Shark Body */}
          <ellipse cx="190" cy="166" rx="112" ry="96" strokeWidth="6" {...partProps('body')} />

          {/* Belly */}
          <ellipse cx="190" cy="204" rx="78" ry="56" strokeWidth="5" {...partProps('belly')} />

          {/* Star Badge on Forehead */}
          <polygon
            points="190,78 197,95 216,97 202,109 206,127 190,118 174,127 178,109 164,97 183,95"
            strokeWidth="4.5"
            {...partProps('starBadge')}
          />

          {/* Eyes & Rosy Cheeks */}
          <circle cx="144" cy="154" r="13" fill="#0f172a" className="pointer-events-none" />
          <circle cx="148" cy="149" r="4.5" fill="#ffffff" className="pointer-events-none" />
          <circle cx="236" cy="154" r="13" fill="#0f172a" className="pointer-events-none" />
          <circle cx="240" cy="149" r="4.5" fill="#ffffff" className="pointer-events-none" />
          <ellipse cx="114" cy="176" rx="14" ry="8" fill="#fb7185" opacity="0.55" className="pointer-events-none" />
          <ellipse cx="266" cy="176" rx="14" ry="8" fill="#fb7185" opacity="0.55" className="pointer-events-none" />

          {/* Big Happy Smiling Mouth */}
          <path d="M148 188 Q190 232 232 188 Z" strokeWidth="5" {...partProps('mouth')} />
          <path d="M168 190 L176 202 L184 190 M196 190 L204 202 L212 190" fill="#ffffff" className="pointer-events-none" />
        </svg>
      );
    }

    if (template === 'mimi') {
      // Paintable Mimi Pastel Bunny Buddy (12 parts)
      return (
        <svg
          viewBox="0 0 360 320"
          preserveAspectRatio="xMidYMid meet"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          {/* Bunny Ears & Pom-Pom Balls */}
          <path d="M126 112 Q84 22 128 24 Q162 28 160 102 Z" strokeWidth="6" {...partProps('leftEar')} />
          <path d="M234 112 Q276 22 232 24 Q198 28 200 102 Z" strokeWidth="6" {...partProps('rightEar')} />
          <circle cx="110" cy="30" r="16" strokeWidth="4.5" {...partProps('leftEarBall')} />
          <circle cx="250" cy="30" r="16" strokeWidth="4.5" {...partProps('rightEarBall')} />

          {/* Cute Body Tummy */}
          <ellipse cx="180" cy="264" rx="64" ry="44" strokeWidth="6" {...partProps('tummyOuter')} />
          <path
            d="M180 250 c-6-10-20-8-20 4 c0 10 20 20 20 20 s20-10 20-20 c0-12-14-14-20-4z"
            strokeWidth="4"
            {...partProps('tummyHeart')}
          />

          {/* Hood & Face */}
          <ellipse cx="180" cy="160" rx="102" ry="86" strokeWidth="6" {...partProps('hood')} />
          <ellipse cx="180" cy="176" rx="76" ry="62" strokeWidth="5" {...partProps('face')} />

          {/* Forehead Heart Emblem */}
          <path
            d="M180 102 c-7-12-24-9-24 5 c0 12 24 24 24 24 s24-12 24-24 c0-14-17-17-24-5z"
            strokeWidth="4.5"
            {...partProps('foreheadHeart')}
          />

          {/* Neck Bow */}
          <path d="M180 236 L138 218 L138 254 Z" strokeWidth="4.5" {...partProps('bowLeft')} />
          <path d="M180 236 L222 218 L222 254 Z" strokeWidth="4.5" {...partProps('bowRight')} />
          <circle cx="180" cy="236" r="12" strokeWidth="4.5" {...partProps('bowCenter')} />

          {/* Eyes, Nose & Smile */}
          <circle cx="144" cy="168" r="11" fill="#1e1b4b" className="pointer-events-none" />
          <circle cx="148" cy="164" r="4" fill="#ffffff" className="pointer-events-none" />
          <circle cx="216" cy="168" r="11" fill="#1e1b4b" className="pointer-events-none" />
          <circle cx="220" cy="164" r="4" fill="#ffffff" className="pointer-events-none" />
          <ellipse cx="180" cy="186" rx="8" ry="5.5" fill="#f472b6" className="pointer-events-none" />
          <path d="M164 198 Q180 212 196 198" fill="none" stroke="#1e1b4b" strokeWidth="5" strokeLinecap="round" className="pointer-events-none" />
          <ellipse cx="122" cy="186" rx="12" ry="7" fill="#f9a8d4" opacity="0.7" className="pointer-events-none" />
          <ellipse cx="238" cy="186" rx="12" ry="7" fill="#f9a8d4" opacity="0.7" className="pointer-events-none" />
        </svg>
      );
    }

    // Pip Star Fox Buddy (13 parts)
    return (
      <svg
        viewBox="0 0 380 320"
        preserveAspectRatio="xMidYMid meet"
        className={svgClasses}
        onPointerDown={() => setIsPointerPainting(true)}
        onPointerUp={() => setIsPointerPainting(false)}
        onPointerCancel={() => setIsPointerPainting(false)}
        onPointerMove={handleSvgPointerMove}
      >
        {/* Fluffy Fox Tail */}
        <path d="M242 250 C310 250, 356 210, 344 166 C332 134, 286 154, 266 204 Z" strokeWidth="5.5" {...partProps('tail')} />
        <path d="M312 152 C336 146, 352 162, 344 188 C332 184, 316 172, 312 152 Z" strokeWidth="4.5" {...partProps('tailTip')} />

        {/* Body & Belly */}
        <ellipse cx="180" cy="252" rx="68" ry="52" strokeWidth="6" {...partProps('body')} />
        <ellipse cx="180" cy="260" rx="44" ry="38" strokeWidth="4.5" {...partProps('belly')} />
        <polygon
          points="180,236 186,250 202,252 190,262 193,276 180,268 167,276 170,262 158,252 174,250"
          strokeWidth="4"
          {...partProps('starEmblem')}
        />

        {/* Big Fox Ears */}
        <path d="M96 132 L78 44 L152 94 Z" strokeWidth="6" {...partProps('leftEarOuter')} />
        <path d="M104 114 L96 68 L136 98 Z" strokeWidth="4.5" {...partProps('leftEarInner')} />
        <path d="M264 132 L282 44 L208 94 Z" strokeWidth="6" {...partProps('rightEarOuter')} />
        <path d="M256 114 L264 68 L224 98 Z" strokeWidth="4.5" {...partProps('rightEarInner')} />

        {/* Golden Crown & Gem */}
        <path d="M142 86 L152 38 L180 62 L208 38 L218 86 Z" strokeWidth="5.5" {...partProps('crown')} />
        <circle cx="180" cy="70" r="9" strokeWidth="4" {...partProps('crownGem')} />

        {/* Fox Head & Cheek Muzzle */}
        <ellipse cx="180" cy="154" rx="98" ry="80" strokeWidth="6" {...partProps('head')} />
        <path d="M88 162 Q132 142 180 174 Q228 142 272 162 Q264 228 180 232 Q96 228 88 162 Z" strokeWidth="5" {...partProps('muzzle')} />

        {/* Eyes, Nose & Smile */}
        <circle cx="144" cy="144" r="11" fill="#1e293b" className="pointer-events-none" />
        <circle cx="148" cy="140" r="4" fill="#ffffff" className="pointer-events-none" />
        <circle cx="216" cy="144" r="11" fill="#1e293b" className="pointer-events-none" />
        <circle cx="220" cy="140" r="4" fill="#ffffff" className="pointer-events-none" />
        <ellipse cx="180" cy="172" rx="10" ry="7" fill="#1e293b" className="pointer-events-none" />
        <path d="M162 188 Q180 204 198 188" fill="none" stroke="#1e293b" strokeWidth="5" strokeLinecap="round" className="pointer-events-none" />
        <ellipse cx="118" cy="174" rx="12" ry="7" fill="#fda4af" opacity="0.7" className="pointer-events-none" />
        <ellipse cx="242" cy="174" rx="12" ry="7" fill="#fda4af" opacity="0.7" className="pointer-events-none" />
      </svg>
    );
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-5xl mx-auto px-2 sm:px-6 py-1.5 sm:py-3 overflow-hidden">
      {/* Top Bar: 6 Template Switcher (Butterfly, Balloon, Rocket, Finny, Mimi, Pip) + Replay Voice */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 shrink-0">
        <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 bg-white/90 rounded-2xl sm:rounded-3xl p-1 sm:p-1.5 border-2 sm:border-4 border-sky-200 shadow-sm">
          {TEMPLATES.map((t) => {
            const active = template === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTemplate(t.id)}
                className={`kid-btn flex items-center gap-1 rounded-xl sm:rounded-2xl px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-black text-xs sm:text-base border-2 cursor-pointer transition-all ${
                  active
                    ? 'bg-sky-500 text-white border-sky-600 scale-105'
                    : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                }`}
              >
                <span className="text-xl sm:text-2xl">{t.emoji}</span>
                <span className="hidden md:inline">{t.label[lang]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => speak(activeTemplate.introClip, true)}
          className="kid-btn flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* Extra-Large Coloring Stage */}
      <div className="relative flex-1 flex items-center justify-center w-full min-h-0 my-1">
        <div className="pointer-events-none absolute top-2 left-5 text-4xl opacity-60 animate-float-slow">☁️</div>
        <div
          className="pointer-events-none absolute top-5 right-7 text-4xl opacity-60 animate-float-slow"
          style={{ animationDelay: '1.1s' }}
        >
          ☁️
        </div>
        <div className="pointer-events-none absolute bottom-1 left-7 text-3xl opacity-70">🌸</div>
        <div className="pointer-events-none absolute bottom-2 right-9 text-3xl opacity-70">🌼</div>

        {phase !== 'flown' ? (
          <div className={phase === 'flying' ? 'animate-butterfly-fly' : 'animate-float-slow'}>
            {renderSvg()}
          </div>
        ) : (
          <div className="animate-pop-in flex flex-col items-center gap-4 bg-white/95 rounded-[2.5rem] border-4 border-sky-300 shadow-xl p-6 text-center max-w-md w-full">
            <span className="text-6xl animate-bounce">{activeTemplateEmoji}✨</span>
            <h2 className="text-2xl sm:text-3xl font-black text-sky-800">
              {tVoice(activeTemplate.flyClip, lang)}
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
            <button
              type="button"
              onClick={() => {
                playPop(1);
                onGoHome();
              }}
              className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 text-white font-black text-lg py-3.5 px-4 border-4 border-sky-500 cursor-pointer"
            >
              <Home className="w-6 h-6" />
              <span>{tUi('backToMain', lang)}</span>
            </button>
          </div>
        )}
      </div>

      {/* Huge, Easy-to-Tap Paint Palette + Clear + Done! Fly! */}
      {phase === 'painting' && (
        <div className="w-full flex flex-col items-center gap-2 sm:gap-2.5 shrink-0 pb-1">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 bg-white/95 rounded-[2rem] px-3.5 py-2 sm:px-6 sm:py-3 border-4 border-sky-200 shadow-md">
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
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-black text-base sm:text-xl px-5 py-3 border-4 border-slate-300 cursor-pointer"
            >
              <Eraser className="w-5 h-5 sm:w-6 sm:h-6" />
              <span>{tUi('clearColors', lang)}</span>
            </button>

            <button
              type="button"
              onClick={handleDoneFly}
              className="kid-btn flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 text-emerald-950 font-black text-xl sm:text-2xl px-6 py-3 border-4 border-teal-500 cursor-pointer"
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
