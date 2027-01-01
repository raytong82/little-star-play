import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Check, Eraser, Home, RotateCw, Save, Sparkles, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { playFanfare, playPop, playSuccessChime } from '../audio/sfx';
import { savePhoto } from '../storage/photoDb';

interface ButterflyColorGameProps {
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type TemplateId =
  | 'butterfly'
  | 'balloon'
  | 'rocket'
  | 'finny'
  | 'mimi'
  | 'pip'
  | 'dino'
  | 'unicorn'
  | 'firetruck'
  | 'castle';

interface PaintColor {
  id: string;
  hex: string;
  voiceClip: VoiceClipId;
  previewBg?: string;
}

const PALETTE: PaintColor[] = [
  { id: 'red', hex: '#ef4444', voiceClip: 'color_red' },
  { id: 'orange', hex: '#f97316', voiceClip: 'color_orange' },
  { id: 'yellow', hex: '#facc15', voiceClip: 'color_yellow' },
  { id: 'green', hex: '#22c55e', voiceClip: 'color_green' },
  { id: 'blue', hex: '#38bdf8', voiceClip: 'color_blue' },
  { id: 'purple', hex: '#a855f7', voiceClip: 'color_purple' },
  { id: 'pink', hex: '#ec4899', voiceClip: 'color_pink' },
  {
    id: 'rainbow',
    hex: 'url(#coloring-rainbow-grad)',
    voiceClip: 'color_rainbow',
    previewBg: 'linear-gradient(135deg, #f43f5e, #facc15, #4ade80, #38bdf8, #a855f7)',
  },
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
  {
    id: 'dino',
    emoji: '🦕',
    label: { yue: '小恐龍', en: 'Dino' },
    introClip: 'coloring_intro_dino',
    flyClip: 'coloring_fly_dino',
  },
  {
    id: 'unicorn',
    emoji: '🦄',
    label: { yue: '獨角獸', en: 'Unicorn' },
    introClip: 'coloring_intro_unicorn',
    flyClip: 'coloring_fly_unicorn',
  },
  {
    id: 'firetruck',
    emoji: '🚒',
    label: { yue: '消防車', en: 'Fire Truck' },
    introClip: 'coloring_intro_firetruck',
    flyClip: 'coloring_fly_firetruck',
  },
  {
    id: 'castle',
    emoji: '🏰',
    label: { yue: '城堡', en: 'Castle' },
    introClip: 'coloring_intro_castle',
    flyClip: 'coloring_fly_castle',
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
  dino: {
    body: '#dcfce7',
    belly: '#fef9c3',
    neck: '#bbf7d0',
    head: '#dcfce7',
    tail: '#bbf7d0',
    leg1: '#86efac',
    leg2: '#86efac',
    spine1: '#fde047',
    spine2: '#fbcfe8',
    spine3: '#fde047',
    spine4: '#bae6fd',
    spot1: '#fef3c7',
    spot2: '#e0f2fe',
  },
  unicorn: {
    body: '#ffffff',
    head: '#fdf4ff',
    horn: '#fef08a',
    mane1: '#fbcfe8',
    mane2: '#e9d5ff',
    mane3: '#bae6fd',
    tail1: '#fbcfe8',
    tail2: '#fef08a',
    wing: '#e0f2fe',
    hoof1: '#fde68a',
    hoof2: '#fde68a',
    heart: '#fda4af',
  },
  firetruck: {
    body: '#fee2e2',
    cab: '#fecaca',
    window: '#e0f2fe',
    ladder1: '#fef9c3',
    ladder2: '#fef3c7',
    siren: '#fde047',
    stripe: '#ffffff',
    wheel1: '#e2e8f0',
    wheel2: '#e2e8f0',
    hub1: '#fde047',
    hub2: '#fde047',
    hose: '#bae6fd',
  },
  castle: {
    wall: '#fdf4ff',
    towerL: '#e0f2fe',
    towerR: '#fce7f3',
    roofL: '#fbcfe8',
    roofC: '#fde047',
    roofR: '#bae6fd',
    door: '#fef3c7',
    windowL: '#fef9c3',
    windowR: '#fef9c3',
    flagL: '#fda4af',
    flagC: '#facc15',
    flagR: '#a5f3fc',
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
  const [savedNotice, setSavedNotice] = useState(false);
  const timersRef = useRef<number[]>([]);
  const svgContainerRef = useRef<HTMLDivElement | null>(null);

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
    setSavedNotice(false);
    speak(nextMeta.introClip, true);
  };

  const paintPart = (part: string) => {
    if (phase !== 'painting') return;
    if (partColors[part] === selectedColor.hex) return;
    playPop(2 + (PALETTE.findIndex((c) => c.id === selectedColor.id) % 5));
    setPartColors((prev) => ({ ...prev, [part]: selectedColor.hex }));
  };

  const handleSaveToAlbum = async () => {
    const svgEl = svgContainerRef.current?.querySelector('svg');
    const serialized = svgEl
      ? new XMLSerializer().serializeToString(svgEl)
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280"><rect width="360" height="280" fill="#e0f2fe"/><text x="180" y="150" font-size="96" text-anchor="middle">${activeTemplate.emoji}</text></svg>`;
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
    let finalUrl = svgDataUrl;

    try {
      const img = new Image();
      const loaded = await new Promise<boolean>((resolve) => {
        const timer = window.setTimeout(() => resolve(false), 250);
        img.onload = () => {
          window.clearTimeout(timer);
          resolve(true);
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          resolve(false);
        };
        img.src = svgDataUrl;
      });
      if (loaded) {
        const canvas = document.createElement('canvas');
        canvas.width = 800;
        canvas.height = 600;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#f0f9ff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 40, 20, 720, 560);
          finalUrl = canvas.toDataURL('image/png');
        }
      }
    } catch {
      finalUrl = svgDataUrl;
    }

    try {
      await savePhoto({
        id: `art_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dataUrl: finalUrl,
        frameId: `coloring_${template}`,
        createdAt: Date.now(),
      });
    } catch {
      // Ignore IndexedDB unavailability in headless/private browsers
    }

    playSuccessChime();
    setSavedNotice(true);
    timersRef.current.push(
      window.setTimeout(() => {
        setSavedNotice(false);
      }, 2200),
    );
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

    if (template === 'dino') {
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
          {/* Spines along back & tail */}
          <polygon points="88,195 104,162 122,190" strokeWidth="4.5" {...partProps('spine1')} />
          <polygon points="122,174 140,136 160,168" strokeWidth="4.5" {...partProps('spine2')} />
          <polygon points="164,158 186,120 206,158" strokeWidth="4.5" {...partProps('spine3')} />
          <polygon points="210,152 232,118 244,152" strokeWidth="4.5" {...partProps('spine4')} />
          {/* Tail */}
          <path d="M116 218 C66 226, 36 196, 44 166 C66 192, 92 192, 126 190 Z" strokeWidth="5.5" {...partProps('tail')} />
          {/* Legs */}
          <rect x="142" y="226" width="38" height="52" rx="14" strokeWidth="5.5" {...partProps('leg1')} />
          <rect x="210" y="226" width="38" height="52" rx="14" strokeWidth="5.5" {...partProps('leg2')} />
          {/* Round body & belly */}
          <ellipse cx="188" cy="202" rx="76" ry="52" strokeWidth="6" {...partProps('body')} />
          <path d="M148 228 Q190 258 242 224 Q228 192 184 198 Z" strokeWidth="4.5" {...partProps('belly')} />
          <circle cx="164" cy="184" r="11" strokeWidth="4" {...partProps('spot1')} />
          <circle cx="206" cy="176" r="9" strokeWidth="4" {...partProps('spot2')} />
          {/* Neck & Head */}
          <path d="M236 184 C248 134, 248 92, 260 80 L292 84 C284 124, 278 158, 258 198 Z" strokeWidth="5.5" {...partProps('neck')} />
          <ellipse cx="294" cy="78" rx="52" ry="38" strokeWidth="6" {...partProps('head')} />
          <circle cx="308" cy="68" r="7" fill="#1e293b" className="pointer-events-none" />
          <circle cx="311" cy="65" r="2.6" fill="#ffffff" className="pointer-events-none" />
          <path d="M294 92 Q312 104 328 92" fill="none" stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round" className="pointer-events-none" />
          <ellipse cx="296" cy="84" rx="8" ry="5" fill="#fda4af" opacity="0.7" className="pointer-events-none" />
        </svg>
      );
    }

    if (template === 'unicorn') {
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
          {/* Tail */}
          <path d="M120 202 C68 188, 38 228, 68 258 C92 248, 114 232, 128 214 Z" strokeWidth="5" {...partProps('tail1')} />
          <path d="M98 222 C66 236, 56 266, 86 278 C110 264, 118 242, 118 224 Z" strokeWidth="4.5" {...partProps('tail2')} />
          {/* Wing */}
          <path d="M170 184 C124 128, 146 92, 200 132 C214 144, 212 172, 198 188 Z" strokeWidth="5" {...partProps('wing')} />
          {/* Legs & Hooves */}
          <rect x="138" y="218" width="30" height="62" rx="12" strokeWidth="5" {...partProps('hoof1')} />
          <rect x="208" y="218" width="30" height="62" rx="12" strokeWidth="5" {...partProps('hoof2')} />
          {/* Body */}
          <ellipse cx="184" cy="206" rx="70" ry="44" strokeWidth="6" {...partProps('body')} />
          <path d="M184 220 C172 204, 158 216, 174 232 C180 238, 184 240, 184 240 C184 240, 188 238, 194 232 C210 216, 196 204, 184 220 Z" strokeWidth="4" {...partProps('heart')} />
          {/* Mane tufts */}
          <circle cx="232" cy="120" r="22" strokeWidth="4.5" {...partProps('mane1')} />
          <circle cx="222" cy="148" r="20" strokeWidth="4.5" {...partProps('mane2')} />
          <circle cx="216" cy="174" r="18" strokeWidth="4.5" {...partProps('mane3')} />
          {/* Horn & Head */}
          <polygon points="274,78 294,18 308,82" strokeWidth="5" {...partProps('horn')} />
          <ellipse cx="278" cy="116" rx="52" ry="42" strokeWidth="6" {...partProps('head')} />
          <circle cx="294" cy="108" r="7" fill="#1e293b" className="pointer-events-none" />
          <circle cx="297" cy="105" r="2.6" fill="#ffffff" className="pointer-events-none" />
          <path d="M294 130 Q306 138 318 128" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" className="pointer-events-none" />
          <ellipse cx="278" cy="124" rx="9" ry="5" fill="#f9a8d4" opacity="0.7" className="pointer-events-none" />
        </svg>
      );
    }

    if (template === 'firetruck') {
      return (
        <svg
          viewBox="0 0 380 280"
          preserveAspectRatio="xMidYMid meet"
          className={svgClasses}
          onPointerDown={() => setIsPointerPainting(true)}
          onPointerUp={() => setIsPointerPainting(false)}
          onPointerCancel={() => setIsPointerPainting(false)}
          onPointerMove={handleSvgPointerMove}
        >
          {/* Flashing siren */}
          <rect x="260" y="64" width="32" height="24" rx="10" strokeWidth="5" {...partProps('siren')} />
          {/* Ladder */}
          <rect x="44" y="88" width="184" height="24" rx="6" strokeWidth="5" {...partProps('ladder1')} />
          <rect x="64" y="72" width="144" height="18" rx="5" strokeWidth="4.5" {...partProps('ladder2')} />
          {/* Body & Cab */}
          <rect x="34" y="114" width="194" height="106" rx="14" strokeWidth="6" {...partProps('body')} />
          <rect x="228" y="90" width="112" height="130" rx="18" strokeWidth="6" {...partProps('cab')} />
          <rect x="252" y="108" width="70" height="48" rx="10" strokeWidth="5" {...partProps('window')} />
          <rect x="42" y="158" width="178" height="20" rx="6" strokeWidth="4" {...partProps('stripe')} />
          {/* Rolled hose */}
          <circle cx="128" cy="168" r="24" strokeWidth="5" {...partProps('hose')} />
          {/* Big wheels */}
          <circle cx="96" cy="222" r="36" strokeWidth="6" {...partProps('wheel1')} />
          <circle cx="96" cy="222" r="16" strokeWidth="4.5" {...partProps('hub1')} />
          <circle cx="282" cy="222" r="36" strokeWidth="6" {...partProps('wheel2')} />
          <circle cx="282" cy="222" r="16" strokeWidth="4.5" {...partProps('hub2')} />
        </svg>
      );
    }

    if (template === 'castle') {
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
          {/* Flags */}
          <polygon points="78,34 114,48 78,60" strokeWidth="4.5" {...partProps('flagL')} />
          <line x1="78" y1="30" x2="78" y2="86" stroke="#334155" strokeWidth="5" strokeLinecap="round" className="pointer-events-none" />
          <polygon points="190,14 232,28 190,42" strokeWidth="4.5" {...partProps('flagC')} />
          <line x1="190" y1="12" x2="190" y2="74" stroke="#334155" strokeWidth="5" strokeLinecap="round" className="pointer-events-none" />
          <polygon points="302,34 338,48 302,60" strokeWidth="4.5" {...partProps('flagR')} />
          <line x1="302" y1="30" x2="302" y2="86" stroke="#334155" strokeWidth="5" strokeLinecap="round" className="pointer-events-none" />
          {/* Towers */}
          <rect x="44" y="132" width="68" height="156" rx="8" strokeWidth="5.5" {...partProps('towerL')} />
          <rect x="268" y="132" width="68" height="156" rx="8" strokeWidth="5.5" {...partProps('towerR')} />
          {/* Center Castle Wall */}
          <rect x="108" y="142" width="164" height="146" rx="10" strokeWidth="6" {...partProps('wall')} />
          {/* Roofs */}
          <polygon points="34,134 78,66 122,134" strokeWidth="5.5" {...partProps('roofL')} />
          <polygon points="130,144 190,58 250,144" strokeWidth="5.5" {...partProps('roofC')} />
          <polygon points="258,134 302,66 346,134" strokeWidth="5.5" {...partProps('roofR')} />
          {/* Arched door & windows */}
          <path d="M158 288 V228 A32 32 0 0 1 222 228 V288 Z" strokeWidth="5.5" {...partProps('door')} />
          <rect x="64" y="168" width="28" height="36" rx="14" strokeWidth="4.5" {...partProps('windowL')} />
          <rect x="288" y="168" width="28" height="36" rx="14" strokeWidth="4.5" {...partProps('windowR')} />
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
      {/* Shared gradient defs for Rainbow/Glitter paint swatch */}
      <svg aria-hidden="true" className="absolute w-0 h-0 overflow-hidden pointer-events-none">
        <defs>
          <linearGradient id="coloring-rainbow-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="25%" stopColor="#facc15" />
            <stop offset="50%" stopColor="#4ade80" />
            <stop offset="75%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
      </svg>

      {/* Top Bar: 10 Template Switcher + Replay Voice */}
      <div className="flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 w-full">
        <div className="flex items-center gap-1 sm:gap-1.5 bg-white/90 rounded-2xl sm:rounded-3xl p-1 sm:p-1.5 border-2 sm:border-4 border-sky-200 shadow-sm overflow-x-auto max-w-full">
          {TEMPLATES.map((t) => {
            const active = template === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`coloring-tpl-${t.id}`}
                onClick={() => switchTemplate(t.id)}
                className={`kid-btn flex items-center gap-1 rounded-xl sm:rounded-2xl px-2 py-1 sm:px-3 sm:py-1.5 font-black text-xs sm:text-base border-2 cursor-pointer transition-all shrink-0 ${
                  active
                    ? 'bg-sky-500 text-white border-sky-600 scale-105'
                    : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                }`}
              >
                <span className="text-xl sm:text-2xl">{t.emoji}</span>
                <span className="hidden lg:inline">{t.label[lang]}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => speak(activeTemplate.introClip, true)}
          className="kid-btn flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer shrink-0"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* Saved Toast */}
      {savedNotice && (
        <div
          data-testid="coloring-saved-toast"
          className="animate-pop-in rounded-full bg-emerald-500 text-white font-black text-sm px-4 py-1 shadow-md border-2 border-white shrink-0"
        >
          ✅ {tUi('savedToAlbum', lang)}
        </div>
      )}

      {/* Extra-Large Coloring Stage */}
      <div ref={svgContainerRef} className="relative flex-1 flex items-center justify-center w-full min-h-0 my-1">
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
              data-testid="coloring-save-album-btn"
              onClick={handleSaveToAlbum}
              className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-lg py-3.5 px-4 border-4 border-amber-500 cursor-pointer"
            >
              <Save className="w-6 h-6" />
              <span>{savedNotice ? tUi('savedToAlbum', lang) : tUi('saveToAlbum', lang)}</span>
            </button>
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

      {/* Huge, Easy-to-Tap Paint Palette + Save + Clear + Done! Fly! */}
      {phase === 'painting' && (
        <div className="w-full flex flex-col items-center gap-2 sm:gap-2.5 shrink-0 pb-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white/95 rounded-[2rem] px-3 py-2 sm:px-5 sm:py-2.5 border-4 border-sky-200 shadow-md">
            {PALETTE.map((c) => {
              const isSelected = selectedColor.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`coloring-swatch-${c.id}`}
                  onClick={() => handleSelectColor(c)}
                  className={`kid-btn flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full border-4 transition-transform cursor-pointer ${
                    isSelected
                      ? 'scale-110 ring-4 ring-amber-400 border-white'
                      : 'border-white hover:scale-105'
                  }`}
                  style={{ background: c.previewBg ?? c.hex }}
                  aria-label={tVoice(c.voiceClip, lang)}
                >
                  {isSelected ? (
                    <Check className="w-7 h-7 sm:w-8 sm:h-8 text-white stroke-[4] drop-shadow" />
                  ) : c.id === 'rainbow' ? (
                    <span className="text-xl drop-shadow">✨</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-3 w-full max-w-xl">
            <button
              type="button"
              onClick={handleClear}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-black text-sm sm:text-lg px-3.5 sm:px-5 py-2.5 sm:py-3 border-4 border-slate-300 cursor-pointer"
            >
              <Eraser className="w-5 h-5" />
              <span className="hidden sm:inline">{tUi('clearColors', lang)}</span>
            </button>

            <button
              type="button"
              data-testid="coloring-save-album-btn"
              onClick={handleSaveToAlbum}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-2xl bg-amber-300 hover:bg-amber-200 text-amber-950 font-black text-sm sm:text-lg px-3.5 sm:px-5 py-2.5 sm:py-3 border-4 border-amber-400 cursor-pointer"
            >
              <Save className="w-5 h-5" />
              <span>{savedNotice ? '✅' : tUi('saveToAlbum', lang)}</span>
            </button>

            <button
              type="button"
              onClick={handleDoneFly}
              className="kid-btn flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:brightness-105 text-emerald-950 font-black text-lg sm:text-2xl px-4 sm:px-6 py-2.5 sm:py-3 border-4 border-teal-500 cursor-pointer"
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
