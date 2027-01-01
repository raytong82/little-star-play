import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, VoiceClipId, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playVoiceSequence } from '../audio/audioManager';

export type WeatherId = 'hot' | 'cold' | 'rainy';
export type WardrobeSlot = 'top' | 'bottom' | 'shoes' | 'accessory';

export const WARDROBE_SLOTS: WardrobeSlot[] = ['top', 'bottom', 'shoes', 'accessory'];

const SLOT_META: Record<WardrobeSlot, { emoji: string; labelKey: UiTextKey; stepClip: VoiceClipId }> = {
  top: { emoji: '👕', labelKey: 'weatherStepTop', stepClip: 'weather_step_top' },
  bottom: { emoji: '👖', labelKey: 'weatherStepBottom', stepClip: 'weather_step_bottom' },
  shoes: { emoji: '👟', labelKey: 'weatherStepShoes', stepClip: 'weather_step_shoes' },
  accessory: { emoji: '🎒', labelKey: 'weatherStepAccessory', stepClip: 'weather_step_accessory' },
};

export interface WeatherSceneDef {
  id: WeatherId;
  emoji: string;
  tempLabel: string;
  labelKey: UiTextKey;
  voiceClip: VoiceClipId;
  hintClip: VoiceClipId;
  readyClip: VoiceClipId;
  bgClass: string;
  particles: string[];
}

export const WEATHER_SCENES: WeatherSceneDef[] = [
  {
    id: 'hot',
    emoji: '☀️',
    tempLabel: '32°C',
    labelKey: 'weatherHot',
    voiceClip: 'weather_hot',
    hintClip: 'weather_hint_hot',
    readyClip: 'weather_ready_hot',
    bgClass: 'from-amber-200 via-yellow-100 to-sky-100',
    particles: ['☀️', '✨', '🌻', '🦋'],
  },
  {
    id: 'cold',
    emoji: '🧥',
    tempLabel: '12°C',
    labelKey: 'weatherCold',
    voiceClip: 'weather_cold',
    hintClip: 'weather_hint_cold',
    readyClip: 'weather_ready_cold',
    bgClass: 'from-sky-200 via-indigo-100 to-blue-100',
    particles: ['🌬️', '🍃', '☁️', '✨'],
  },
  {
    id: 'rainy',
    emoji: '🌧️',
    tempLabel: '22°C',
    labelKey: 'weatherRainy',
    voiceClip: 'weather_rainy',
    hintClip: 'weather_hint_rainy',
    readyClip: 'weather_ready_rainy',
    bgClass: 'from-slate-300 via-sky-200 to-blue-100',
    particles: ['💧', '🌧️', '💧', '☁️'],
  },
];

export interface WardrobeItemDef {
  id: string;
  slot: WardrobeSlot;
  weather: WeatherId;
  emoji: string;
  praiseClip: VoiceClipId;
  label: { yue: string; en: string };
}

export const WARDROBE_ITEMS: WardrobeItemDef[] = [
  // Top
  {
    id: 'tshirt',
    slot: 'top',
    weather: 'hot',
    emoji: '👕',
    praiseClip: 'weather_item_tshirt',
    label: { yue: '短袖衫', en: 'Short-Sleeve' },
  },
  {
    id: 'sweater',
    slot: 'top',
    weather: 'cold',
    emoji: '🧶',
    praiseClip: 'weather_item_sweater',
    label: { yue: '長袖冷衫', en: 'Long-Sleeve' },
  },
  {
    id: 'raincoat',
    slot: 'top',
    weather: 'rainy',
    emoji: '🧥',
    praiseClip: 'weather_item_raincoat',
    label: { yue: '防水雨衣', en: 'Raincoat' },
  },
  // Bottom
  {
    id: 'shorts',
    slot: 'bottom',
    weather: 'hot',
    emoji: '🩳',
    praiseClip: 'weather_item_shorts',
    label: { yue: '短褲仔', en: 'Shorts' },
  },
  {
    id: 'longpants',
    slot: 'bottom',
    weather: 'cold',
    emoji: '👖',
    praiseClip: 'weather_item_longpants',
    label: { yue: '長褲仔', en: 'Long Pants' },
  },
  {
    id: 'rainpants',
    slot: 'bottom',
    weather: 'rainy',
    emoji: '💧',
    praiseClip: 'weather_item_rainpants',
    label: { yue: '防水雨褲', en: 'Rain Pants' },
  },
  // Shoes
  {
    id: 'sandals',
    slot: 'shoes',
    weather: 'hot',
    emoji: '👡',
    praiseClip: 'weather_item_sandals',
    label: { yue: '涼鞋仔', en: 'Sandals' },
  },
  {
    id: 'sneakers',
    slot: 'shoes',
    weather: 'cold',
    emoji: '👟',
    praiseClip: 'weather_item_sneakers',
    label: { yue: '波鞋仔', en: 'Sneakers' },
  },
  {
    id: 'rainboots',
    slot: 'shoes',
    weather: 'rainy',
    emoji: '👢',
    praiseClip: 'weather_item_rainboots',
    label: { yue: '水鞋仔', en: 'Rain Boots' },
  },
  // Accessory
  {
    id: 'sunhat',
    slot: 'accessory',
    weather: 'hot',
    emoji: '👒',
    praiseClip: 'weather_item_sunhat',
    label: { yue: '太陽帽', en: 'Sun Hat' },
  },
  {
    id: 'scarf',
    slot: 'accessory',
    weather: 'cold',
    emoji: '🧣',
    praiseClip: 'weather_item_scarf',
    label: { yue: '暖頸巾', en: 'Scarf' },
  },
  {
    id: 'umbrella',
    slot: 'accessory',
    weather: 'rainy',
    emoji: '☂️',
    praiseClip: 'weather_item_umbrella',
    label: { yue: '雨遮仔', en: 'Umbrella' },
  },
];

export function makeStepChoices(slot: WardrobeSlot): WardrobeItemDef[] {
  return WARDROBE_ITEMS.filter((it) => it.slot === slot);
}

const WardrobeItemIconSvg: React.FC<{ itemId: string }> = ({ itemId }) => {
  switch (itemId) {
    case 'tshirt':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M24 12 L10 24 L18 36 L26 28 V60 H54 V28 L62 36 L70 24 L56 12 Q40 22 24 12 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="3" strokeLinejoin="round" />
          <path d="M28 14 Q40 25 52 14" fill="none" stroke="#e0f2fe" strokeWidth="3" />
          <circle cx="40" cy="36" r="5" fill="#fde047" />
        </svg>
      );
    case 'sweater':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M24 12 L6 48 L16 54 L26 30 V60 H54 V30 L64 54 L74 48 L56 12 Q40 20 24 12 Z" fill="#f472b6" stroke="#be185d" strokeWidth="3" strokeLinejoin="round" />
          <rect x="26" y="54" width="28" height="6" rx="2" fill="#fbcfe8" />
          <path d="M28 32 H52 M28 42 H52" stroke="#fbcfe8" strokeWidth="2.5" strokeDasharray="4 3" />
        </svg>
      );
    case 'raincoat':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M22 14 L6 48 L16 53 L26 30 L22 62 H58 L54 30 L64 53 L74 48 L58 14 Q40 22 22 14 Z" fill="#facc15" stroke="#b45309" strokeWidth="3" strokeLinejoin="round" />
          <line x1="40" y1="20" x2="40" y2="62" stroke="#b45309" strokeWidth="2.5" />
          <circle cx="35" cy="34" r="2.2" fill="#92400e" />
          <circle cx="35" cy="46" r="2.2" fill="#92400e" />
        </svg>
      );
    case 'shorts':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M20 16 H60 L64 54 H44 L40 38 L36 54 H16 Z" fill="#fb923c" stroke="#c2410c" strokeWidth="3" strokeLinejoin="round" />
          <rect x="20" y="14" width="40" height="7" rx="3" fill="#fdba74" stroke="#c2410c" strokeWidth="2" />
        </svg>
      );
    case 'longpants':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M22 10 H58 L62 64 H45 L40 32 L35 64 H18 Z" fill="#4f46e5" stroke="#312e81" strokeWidth="3" strokeLinejoin="round" />
          <rect x="22" y="8" width="36" height="7" rx="3" fill="#6366f1" stroke="#312e81" strokeWidth="2" />
        </svg>
      );
    case 'rainpants':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M22 10 H58 L62 64 H45 L40 32 L35 64 H18 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="3" strokeLinejoin="round" />
          <path d="M20 48 H37 M43 48 H60" stroke="#e0f2fe" strokeWidth="4" />
          <circle cx="30" cy="24" r="3" fill="#e0f2fe" />
          <circle cx="51" cy="36" r="2.5" fill="#e0f2fe" />
        </svg>
      );
    case 'sandals':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <ellipse cx="26" cy="48" rx="14" ry="8" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" />
          <path d="M16 44 Q26 28 36 44" fill="none" stroke="#fda4af" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="54" cy="48" rx="14" ry="8" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" />
          <path d="M44 44 Q54 28 64 44" fill="none" stroke="#fda4af" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case 'sneakers':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M10 48 L18 28 H32 L36 40 L46 44 V54 H10 Z" fill="#a855f7" stroke="#581c87" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="10" y="50" width="36" height="6" rx="3" fill="#ffffff" stroke="#581c87" strokeWidth="2" />
          <path d="M48 48 L52 30 H64 L68 42 L74 46 V54 H48 Z" fill="#a855f7" stroke="#581c87" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="48" y="50" width="26" height="6" rx="3" fill="#ffffff" stroke="#581c87" strokeWidth="2" />
        </svg>
      );
    case 'rainboots':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M16 14 H34 V46 L42 50 V58 H12 V46 L16 46 Z" fill="#facc15" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M46 14 H64 V46 L72 50 V58 H42 V46 L46 46 Z" fill="#facc15" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="15" y="14" width="20" height="6" rx="2" fill="#fde047" />
          <rect x="45" y="14" width="20" height="6" rx="2" fill="#fde047" />
        </svg>
      );
    case 'sunhat':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <ellipse cx="40" cy="48" rx="34" ry="11" fill="#fde047" stroke="#b45309" strokeWidth="3" />
          <path d="M22 44 Q22 18 40 18 Q58 18 58 44 Z" fill="#facc15" stroke="#b45309" strokeWidth="3" />
          <rect x="22" y="37" width="36" height="7" rx="3" fill="#fb7185" />
        </svg>
      );
    case 'scarf':
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <rect x="16" y="20" width="48" height="16" rx="8" fill="#ef4444" stroke="#991b1b" strokeWidth="3" />
          <rect x="46" y="32" width="14" height="30" rx="5" fill="#ef4444" stroke="#991b1b" strokeWidth="3" />
          <line x1="26" y1="22" x2="26" y2="34" stroke="#fef08a" strokeWidth="3" />
          <line x1="38" y1="22" x2="38" y2="34" stroke="#fef08a" strokeWidth="3" />
          <line x1="46" y1="44" x2="60" y2="44" stroke="#fef08a" strokeWidth="3" />
          <line x1="46" y1="54" x2="60" y2="54" stroke="#fef08a" strokeWidth="3" />
        </svg>
      );
    case 'umbrella':
    default:
      return (
        <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14">
          <path d="M10 38 Q40 4 70 38 Q60 32 50 38 Q40 32 30 38 Q20 32 10 38 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="3" strokeLinejoin="round" />
          <path d="M40 36 V58 A6 6 0 0 1 28 58" fill="none" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
};

interface VirtualGirlProps {
  worn: Partial<Record<WardrobeSlot, WardrobeItemDef>>;
  activeSlot: WardrobeSlot | null;
  ribbonColor: string;
  happy: boolean;
}

const VirtualGirlSvg: React.FC<VirtualGirlProps> = ({ worn, activeSlot, ribbonColor, happy }) => {
  const topId = worn.top?.id;
  const bottomId = worn.bottom?.id;
  const shoesId = worn.shoes?.id;
  const accId = worn.accessory?.id;

  return (
    <svg
      data-testid="weather-virtual-girl"
      viewBox="0 0 220 270"
      className="h-full max-h-[250px] sm:max-h-[280px] w-auto drop-shadow-md"
      role="img"
      aria-label="Virtual girl dressing stage"
    >
      {/* Ground shadow */}
      <ellipse cx="110" cy="248" rx="52" ry="11" fill="rgba(15,23,42,0.12)" />

      {/* Open Umbrella behind/above head when worn */}
      {accId === 'umbrella' && (
        <g data-testid="girl-worn-umbrella">
          <line x1="146" y1="62" x2="146" y2="150" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
          <path d="M146 148 Q146 158 136 156" fill="none" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M52 68 Q110 -8 188 68 Q166 56 146 68 Q128 56 110 68 Q92 56 72 68 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="3.5" strokeLinejoin="round" />
        </g>
      )}

      {/* Hair buns */}
      <circle cx="72" cy="54" r="18" fill="#5b3a29" />
      <circle cx="148" cy="54" r="18" fill="#5b3a29" />
      {/* Twin hair ribbons */}
      <circle cx="84" cy="60" r="6" fill={ribbonColor} stroke="#fff" strokeWidth="2" />
      <circle cx="136" cy="60" r="6" fill={ribbonColor} stroke="#fff" strokeWidth="2" />

      {/* Neck & arms (base skin) */}
      <rect x="102" y="102" width="16" height="16" rx="6" fill="#fde2c4" />
      {/* Left arm */}
      <path d="M80 120 L54 156" stroke="#fde2c4" strokeWidth="14" strokeLinecap="round" />
      {/* Right arm */}
      <path d="M140 120 L164 156" stroke="#fde2c4" strokeWidth="14" strokeLinecap="round" />

      {/* Legs (base skin) */}
      <rect x="86" y="182" width="16" height="52" rx="7" fill="#fde2c4" />
      <rect x="118" y="182" width="16" height="52" rx="7" fill="#fde2c4" />

      {/* Base undershirt & basic shorts */}
      <rect x="80" y="114" width="60" height="62" rx="14" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2.5" />
      <path d="M80 168 H140 L144 196 H115 L110 182 L105 196 H76 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />

      {/* Dressed Top layer */}
      {topId === 'tshirt' && (
        <g data-testid="girl-worn-tshirt">
          <path d="M80 114 L58 134 L69 148 L82 134 V176 H138 V134 L151 148 L162 134 L140 114 Q110 128 80 114 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="110" cy="144" r="9" fill="#fde047" />
        </g>
      )}
      {topId === 'sweater' && (
        <g data-testid="girl-worn-sweater">
          <path d="M80 114 L50 158 L62 164 L82 134 V178 H138 V134 L158 164 L170 158 L140 114 Q110 126 80 114 Z" fill="#f472b6" stroke="#be185d" strokeWidth="3" strokeLinejoin="round" />
          <rect x="80" y="170" width="60" height="8" rx="3" fill="#fbcfe8" />
          <path d="M84 140 H136 M84 154 H136" stroke="#fbcfe8" strokeWidth="3" strokeDasharray="6 4" />
        </g>
      )}
      {topId === 'raincoat' && (
        <g data-testid="girl-worn-raincoat">
          <path d="M78 114 L48 158 L60 165 L82 134 L72 190 H148 L138 134 L160 165 L172 158 L142 114 Q110 126 78 114 Z" fill="#facc15" stroke="#b45309" strokeWidth="3" strokeLinejoin="round" />
          <line x1="110" y1="122" x2="110" y2="190" stroke="#b45309" strokeWidth="2.5" />
          <circle cx="102" cy="144" r="3" fill="#92400e" />
          <circle cx="102" cy="162" r="3" fill="#92400e" />
        </g>
      )}

      {/* Dressed Bottom layer */}
      {bottomId === 'shorts' && (
        <g data-testid="girl-worn-shorts">
          <path d="M80 170 H140 L146 202 H116 L110 184 L104 202 H74 Z" fill="#fb923c" stroke="#c2410c" strokeWidth="3" strokeLinejoin="round" />
        </g>
      )}
      {bottomId === 'longpants' && (
        <g data-testid="girl-worn-longpants">
          <path d="M80 170 H140 L143 232 H116 L110 192 L104 232 H77 Z" fill="#4f46e5" stroke="#312e81" strokeWidth="3" strokeLinejoin="round" />
        </g>
      )}
      {bottomId === 'rainpants' && (
        <g data-testid="girl-worn-rainpants">
          <path d="M80 170 H140 L143 232 H116 L110 192 L104 232 H77 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="3" strokeLinejoin="round" />
          <path d="M79 216 H104 M116 216 H141" stroke="#e0f2fe" strokeWidth="4" />
        </g>
      )}

      {/* Base bare feet / Dressed Shoes layer */}
      {!shoesId && (
        <>
          <ellipse cx="94" cy="236" rx="12" ry="7" fill="#fde2c4" stroke="#e5b890" strokeWidth="1.5" />
          <ellipse cx="126" cy="236" rx="12" ry="7" fill="#fde2c4" stroke="#e5b890" strokeWidth="1.5" />
        </>
      )}
      {shoesId === 'sandals' && (
        <g data-testid="girl-worn-sandals">
          <ellipse cx="92" cy="238" rx="15" ry="8" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" />
          <path d="M82 234 Q92 223 102 234" fill="none" stroke="#fda4af" strokeWidth="4" />
          <ellipse cx="128" cy="238" rx="15" ry="8" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" />
          <path d="M118 234 Q128 223 138 234" fill="none" stroke="#fda4af" strokeWidth="4" />
        </g>
      )}
      {shoesId === 'sneakers' && (
        <g data-testid="girl-worn-sneakers">
          <path d="M76 238 L82 224 H102 L106 238 Z" fill="#a855f7" stroke="#581c87" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="76" y="236" width="30" height="7" rx="3" fill="#fff" stroke="#581c87" strokeWidth="2" />
          <path d="M114 238 L118 224 H138 L144 238 Z" fill="#a855f7" stroke="#581c87" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="114" y="236" width="30" height="7" rx="3" fill="#fff" stroke="#581c87" strokeWidth="2" />
        </g>
      )}
      {shoesId === 'rainboots' && (
        <g data-testid="girl-worn-rainboots">
          <path d="M82 214 H104 V234 L106 244 H76 V234 L82 234 Z" fill="#facc15" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M116 214 H138 V234 L144 234 V244 H114 L116 234 Z" fill="#facc15" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      )}

      {/* Girl Head & Hair */}
      <circle cx="110" cy="76" r="32" fill="#fde2c4" stroke="#e5b890" strokeWidth="2" />
      <path d="M78 72 Q82 38 110 38 Q138 38 142 72 Q128 54 110 58 Q92 54 78 72 Z" fill="#5b3a29" />
      {/* Eyes */}
      {happy ? (
        <>
          <path d="M92 78 Q98 70 104 78" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M116 78 Q122 70 128 78" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="98" cy="78" r="4" fill="#1e293b" />
          <circle cx="122" cy="78" r="4" fill="#1e293b" />
        </>
      )}
      {/* Rosy cheeks & smile */}
      <ellipse cx="90" cy="86" rx="6" ry="3.5" fill="#fda4af" opacity="0.7" />
      <ellipse cx="130" cy="86" rx="6" ry="3.5" fill="#fda4af" opacity="0.7" />
      <path d={happy ? 'M99 90 Q110 102 121 90' : 'M102 91 Q110 98 118 91'} fill="none" stroke="#be1239" strokeWidth="3" strokeLinecap="round" />

      {/* Sun hat on head when worn */}
      {accId === 'sunhat' && (
        <g data-testid="girl-worn-sunhat">
          <ellipse cx="110" cy="52" rx="46" ry="12" fill="#fde047" stroke="#b45309" strokeWidth="3" />
          <path d="M84 49 Q84 22 110 22 Q136 22 136 49 Z" fill="#facc15" stroke="#b45309" strokeWidth="3" />
          <rect x="84" y="42" width="52" height="7" rx="3" fill="#fb7185" />
        </g>
      )}

      {/* Cozy scarf on neck when worn */}
      {accId === 'scarf' && (
        <g data-testid="girl-worn-scarf">
          <rect x="86" y="102" width="48" height="16" rx="8" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
          <rect x="114" y="114" width="14" height="32" rx="5" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
          <line x1="98" y1="104" x2="98" y2="116" stroke="#fef08a" strokeWidth="3" />
          <line x1="114" y1="128" x2="128" y2="128" stroke="#fef08a" strokeWidth="3" />
        </g>
      )}

      {/* Pulsing dashed guide ring for active dressing slot */}
      {activeSlot === 'top' && (
        <rect x="52" y="110" width="116" height="74" rx="22" fill="none" stroke="#f59e0b" strokeWidth="4" strokeDasharray="8 6" className="animate-pulse" />
      )}
      {activeSlot === 'bottom' && (
        <rect x="68" y="168" width="84" height="64" rx="18" fill="none" stroke="#f59e0b" strokeWidth="4" strokeDasharray="8 6" className="animate-pulse" />
      )}
      {activeSlot === 'shoes' && (
        <rect x="68" y="214" width="84" height="36" rx="16" fill="none" stroke="#f59e0b" strokeWidth="4" strokeDasharray="8 6" className="animate-pulse" />
      )}
      {activeSlot === 'accessory' && (
        <circle cx="110" cy="64" r="52" fill="none" stroke="#f59e0b" strokeWidth="4" strokeDasharray="8 6" className="animate-pulse" />
      )}
    </svg>
  );
};

const TOTAL_WEATHER_ROUNDS = WEATHER_SCENES.length;

interface Props {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export const WeatherWardrobeGame: React.FC<Props> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [sceneIdx, setSceneIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [worn, setWorn] = useState<Partial<Record<WardrobeSlot, WardrobeItemDef>>>({});
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [complete, setComplete] = useState(false);
  const [celebratingScene, setCelebratingScene] = useState(false);

  const advanceTimerRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);

  const scene = WEATHER_SCENES[sceneIdx % WEATHER_SCENES.length];
  const activeSlot: WardrobeSlot | null =
    stepIdx < WARDROBE_SLOTS.length ? WARDROBE_SLOTS[stepIdx] : null;
  const choices = activeSlot ? makeStepChoices(activeSlot) : [];
  const ribbonColor = turnMode && activePlayer === 'yellow' ? '#facc15' : '#f472b6';

  useEffect(() => {
    void playVoiceSequence(['weatherdress_intro', WEATHER_SCENES[0].voiceClip, 'weather_step_top'], lang);
    return () => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadScene = (nextIdx: number) => {
    const nextScene = WEATHER_SCENES[nextIdx % WEATHER_SCENES.length];
    setSceneIdx(nextIdx);
    setStepIdx(0);
    setWorn({});
    setWrongId(null);
    setCelebratingScene(false);
    void playVoiceSequence([nextScene.voiceClip, 'weather_step_top'], lang);
  };

  const handleSpinWeather = () => {
    if (complete) return;
    playPop(3);
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    loadScene((sceneIdx + 1) % WEATHER_SCENES.length);
  };

  const handlePickItem = (item: WardrobeItemDef) => {
    if (complete || celebratingScene || !activeSlot || item.slot !== activeSlot) return;

    if (item.weather === scene.id) {
      playSuccessChime();
      setWrongId(null);
      const nextWorn = { ...worn, [activeSlot]: item };
      setWorn(nextWorn);
      confetti({ particleCount: 36, spread: 60, origin: { y: 0.52 } });

      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
        setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
      }

      const nextStepIdx = stepIdx + 1;
      setStepIdx(nextStepIdx);

      if (nextStepIdx < WARDROBE_SLOTS.length) {
        const nextSlot = WARDROBE_SLOTS[nextStepIdx];
        void playVoiceSequence([item.praiseClip, SLOT_META[nextSlot].stepClip], lang);
      } else {
        setCelebratingScene(true);
        void playVoiceSequence([item.praiseClip, scene.readyClip], lang);
        const nextRound = sceneIdx + 1;
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          if (nextRound >= TOTAL_WEATHER_ROUNDS) {
            if (!earnedRef.current) {
              earnedRef.current = true;
              setComplete(true);
              onEarnStar();
            }
          } else {
            loadScene(nextRound);
          }
        }, 1600);
      }
    } else {
      playGentleTryAgain();
      setWrongId(item.id);
      speak(scene.hintClip, true);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => setWrongId(null), 650);
    }
  };

  const handleRestart = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    playPop(2);
    earnedRef.current = false;
    setComplete(false);
    loadScene(0);
  };

  return (
    <div
      className={`relative h-full w-full flex flex-col items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-3 overflow-y-auto ${
        turnMode ? getTurnBgClass(activePlayer) : `bg-gradient-to-b ${scene.bgClass}`
      }`}
    >
      {turnMode ? (
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          onCheer={() => setCheerCount((c) => c + 1)}
          canSwap={sceneIdx === 0 && stepIdx === 0}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      ) : (
        <div className="w-full max-w-3xl flex items-center justify-between shrink-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border-2 border-sky-200 px-3.5 py-1 shadow-sm font-black text-sky-900">
            <span>{scene.emoji}</span>
            <span>{tUi(scene.labelKey, lang)}</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">
              {scene.tempLabel}
            </span>
            <span className="text-slate-400">·</span>
            <span>
              {Math.min(sceneIdx + 1, TOTAL_WEATHER_ROUNDS)} / {TOTAL_WEATHER_ROUNDS}
            </span>
          </div>
        </div>
      )}

      {/* Animated HK Weather Stage + Virtual Girl */}
      <div
        className={`relative flex-1 min-h-0 w-full max-w-2xl flex flex-col items-center justify-between rounded-3xl bg-gradient-to-b ${scene.bgClass} border-4 border-white shadow-xl p-2.5 sm:p-3 overflow-hidden`}
      >
        {/* Ambient weather particles */}
        <div
          className="pointer-events-none absolute inset-x-6 top-2 flex justify-between text-2xl sm:text-3xl opacity-80 animate-pulse"
          aria-hidden="true"
        >
          <span>{scene.particles[0]}</span>
          <span>{scene.particles[1]}</span>
          <span>{scene.particles[2]}</span>
          <span>{scene.particles[3]}</span>
        </div>

        {/* Weather badge & Next Weather button */}
        <div className="relative z-10 w-full flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 border-2 border-white shadow-sm">
            <span className="text-xl sm:text-2xl">{scene.emoji}</span>
            <span className="font-black text-sm sm:text-base text-slate-800">
              {tUi(scene.labelKey, lang)}
            </span>
            <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-xs font-black">
              {scene.tempLabel}
            </span>
          </div>

          <button
            type="button"
            data-testid="weather-spin-btn"
            onClick={handleSpinWeather}
            className="kid-btn inline-flex items-center gap-1 rounded-full bg-white/95 hover:bg-amber-50 border-2 border-amber-300 px-3 py-1 text-xs sm:text-sm font-black text-amber-900 shadow cursor-pointer"
          >
            <span>🎡</span>
            <span>{tUi('weatherSpinBtn', lang)}</span>
          </button>
        </div>

        {/* Layered Virtual Girl */}
        <div className="flex-1 min-h-0 flex items-center justify-center py-1">
          <VirtualGirlSvg
            worn={worn}
            activeSlot={activeSlot}
            ribbonColor={ribbonColor}
            happy={celebratingScene || stepIdx >= 2}
          />
        </div>

        {/* 4 Sequential Dressing Step Pills */}
        <div className="relative z-10 flex items-center justify-center gap-1.5 sm:gap-2">
          {WARDROBE_SLOTS.map((slot, idx) => {
            const done = Boolean(worn[slot]);
            const current = idx === stepIdx;
            const meta = SLOT_META[slot];
            return (
              <div
                key={slot}
                data-testid={`weather-step-${slot}`}
                data-active={current ? 'true' : 'false'}
                data-done={done ? 'true' : 'false'}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] sm:text-xs font-black border-2 transition-all ${
                  done
                    ? 'bg-emerald-400 border-emerald-600 text-emerald-950'
                    : current
                      ? 'bg-amber-300 border-amber-500 text-amber-950 scale-105 shadow'
                      : 'bg-white/75 border-slate-200 text-slate-500'
                }`}
              >
                <span>{done ? '✅' : meta.emoji}</span>
                <span className="hidden sm:inline">{tUi(meta.labelKey, lang)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3 Big Step Choices */}
      <div className="w-full max-w-3xl grid grid-cols-3 gap-2.5 sm:gap-4 shrink-0">
        {choices.map((item) => {
          const isWrong = wrongId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`wardrobe-item-${item.id}`}
              onClick={() => handlePickItem(item)}
              className={`kid-btn flex flex-col items-center justify-center rounded-3xl border-4 py-2.5 sm:py-3 px-2 shadow-md cursor-pointer transition-all ${
                isWrong
                  ? 'bg-rose-100 border-rose-400 animate-wiggle'
                  : 'bg-white hover:bg-amber-50 border-sky-200'
              }`}
            >
              <WardrobeItemIconSvg itemId={item.id} />
              <span className="font-black text-xs sm:text-base text-slate-800 mt-1 whitespace-nowrap">
                {item.label[lang]}
              </span>
            </button>
          );
        })}
        {celebratingScene && (
          <div className="col-span-3 flex items-center justify-center py-4 rounded-3xl bg-emerald-100 border-4 border-emerald-400 font-black text-xl sm:text-2xl text-emerald-900 animate-bounce">
            {scene.emoji} {tUi(scene.labelKey, lang)} ✨
          </div>
        )}
      </div>

      {complete && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('weatherDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
