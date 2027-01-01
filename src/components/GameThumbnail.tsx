import React from 'react';
import { GameId } from '../storage/progressStore';
import { DecorateThemeId } from '../data/decorateThemes';

interface GameThumbnailProps {
  gameId: GameId;
  decorateThemeId?: DecorateThemeId;
  className?: string;
}

function renderStarPoints(cx: number, cy: number, outerR: number, innerR: number, points = 5): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    coords.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return coords.join(' ');
}

function renderDecorateArt(themeId?: DecorateThemeId): React.ReactNode {
  if (themeId === 'xmas_tree') {
    return (
      <>
        <defs>
          <linearGradient id="gt-decorate-xmas-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#064e3b" />
          </linearGradient>
        </defs>
        <rect width="160" height="100" fill="url(#gt-decorate-xmas-bg)" />
        {/* Snowflakes */}
        <circle cx="24" cy="20" r="2.2" fill="#ffffff" opacity="0.8" />
        <circle cx="136" cy="18" r="2.5" fill="#ffffff" opacity="0.8" />
        <circle cx="42" cy="40" r="1.6" fill="#e0f2fe" opacity="0.7" />
        <circle cx="122" cy="42" r="1.8" fill="#e0f2fe" opacity="0.7" />
        <circle cx="22" cy="70" r="2" fill="#bae6fd" opacity="0.6" />
        <circle cx="138" cy="68" r="2" fill="#bae6fd" opacity="0.6" />
        {/* Snow base */}
        <ellipse cx="80" cy="92" rx="68" ry="14" fill="#f1f5f9" />
        {/* Trunk & pot */}
        <rect x="72" y="76" width="16" height="13" rx="2" fill="#78350f" />
        <rect x="66" y="83" width="28" height="9" rx="3" fill="#dc2626" />
        {/* Pine tiers */}
        <polygon points="80,22 44,58 116,58" fill="#15803d" stroke="#14532d" strokeWidth="2" />
        <polygon points="80,38 38,76 122,76" fill="#16a34a" stroke="#14532d" strokeWidth="2" />
        <polygon points="80,14 55,40 105,40" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
        {/* Garland */}
        <path d="M58 46 Q80 54 102 46" stroke="#fde047" strokeWidth="2.5" fill="none" strokeDasharray="4 3" />
        <path d="M48 66 Q80 76 112 66" stroke="#fde047" strokeWidth="2.5" fill="none" strokeDasharray="4 3" />
        {/* Ornaments */}
        <circle cx="68" cy="36" r="4.5" fill="#fb7185" stroke="#fff" strokeWidth="1" />
        <circle cx="92" cy="38" r="4.5" fill="#facc15" stroke="#fff" strokeWidth="1" />
        <circle cx="60" cy="56" r="5" fill="#38bdf8" stroke="#fff" strokeWidth="1" />
        <circle cx="80" cy="54" r="5" fill="#f472b6" stroke="#fff" strokeWidth="1" />
        <circle cx="100" cy="57" r="5" fill="#ef4444" stroke="#fff" strokeWidth="1" />
        <circle cx="52" cy="72" r="5" fill="#facc15" stroke="#fff" strokeWidth="1" />
        <circle cx="106" cy="72" r="5" fill="#a855f7" stroke="#fff" strokeWidth="1" />
        {/* Gift boxes */}
        <rect x="30" y="76" width="18" height="14" rx="2" fill="#f43f5e" />
        <rect x="37" y="76" width="4" height="14" fill="#fde047" />
        <rect x="112" y="77" width="16" height="13" rx="2" fill="#38bdf8" />
        <rect x="118" y="77" width="4" height="13" fill="#fff" />
        {/* Topper star */}
        <polygon points={renderStarPoints(80, 14, 10, 4.5)} fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
      </>
    );
  }

  if (themeId === 'birthday_cake') {
    return (
      <>
        <defs>
          <linearGradient id="gt-decorate-cake-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fdf2f8" />
            <stop offset="100%" stopColor="#fef3c7" />
          </linearGradient>
        </defs>
        <rect width="160" height="100" fill="url(#gt-decorate-cake-bg)" />
        {/* Confetti dots */}
        <circle cx="24" cy="20" r="4" fill="#f472b6" />
        <circle cx="136" cy="24" r="4" fill="#38bdf8" />
        <circle cx="34" cy="48" r="3" fill="#facc15" />
        <circle cx="128" cy="52" r="3.5" fill="#a78bfa" />
        {/* Plate */}
        <ellipse cx="80" cy="86" rx="58" ry="9" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.5" />
        {/* Bottom tier */}
        <rect x="38" y="56" width="84" height="28" rx="8" fill="#fbcfe8" stroke="#ec4899" strokeWidth="2" />
        {/* Bottom frosting */}
        <path d="M38 62 Q48 70 58 62 T78 62 T98 62 T122 62 L122 56 Q122 50 114 50 L46 50 Q38 50 38 56 Z" fill="#fff" />
        {/* Top tier */}
        <rect x="52" y="34" width="56" height="22" rx="7" fill="#fde68a" stroke="#f59e0b" strokeWidth="2" />
        <path d="M52 40 Q61 47 70 40 T88 40 T108 40 L108 35 Q108 29 101 29 L59 29 Q52 29 52 35 Z" fill="#fdf2f8" />
        {/* Strawberries */}
        <circle cx="62" cy="72" r="4.5" fill="#ef4444" />
        <circle cx="80" cy="74" r="4.5" fill="#f43f5e" />
        <circle cx="98" cy="72" r="4.5" fill="#ef4444" />
        {/* Candles */}
        <rect x="64" y="16" width="5" height="14" rx="1.5" fill="#38bdf8" />
        <rect x="77.5" y="12" width="5" height="18" rx="1.5" fill="#f472b6" />
        <rect x="91" y="16" width="5" height="14" rx="1.5" fill="#a78bfa" />
        <ellipse cx="66.5" cy="12" rx="3" ry="4.5" fill="#facc15" />
        <ellipse cx="80" cy="8" rx="3.2" ry="5" fill="#fb923c" />
        <ellipse cx="93.5" cy="12" rx="3" ry="4.5" fill="#facc15" />
      </>
    );
  }

  if (themeId === 'lantern') {
    return (
      <>
        <defs>
          <linearGradient id="gt-decorate-lantern-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#581c87" />
          </linearGradient>
          <radialGradient id="gt-decorate-lantern-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="70%" stopColor="#fb923c" />
            <stop offset="100%" stopColor="#ef4444" />
          </radialGradient>
        </defs>
        <rect width="160" height="100" fill="url(#gt-decorate-lantern-bg)" />
        {/* Moon & stars */}
        <circle cx="130" cy="24" r="14" fill="#fef08a" />
        <polygon points={renderStarPoints(28, 22, 6, 2.5)} fill="#fef08a" />
        <polygon points={renderStarPoints(114, 48, 4.5, 2)} fill="#fde68a" />
        {/* Hanging cord */}
        <line x1="80" y1="0" x2="80" y2="18" stroke="#fde047" strokeWidth="2.5" />
        {/* Lantern body */}
        <rect x="66" y="16" width="28" height="7" rx="3" fill="#f59e0b" />
        <ellipse cx="80" cy="50" rx="32" ry="27" fill="url(#gt-decorate-lantern-glow)" stroke="#fde047" strokeWidth="2" />
        <ellipse cx="80" cy="50" rx="18" ry="26" fill="none" stroke="#fef08a" strokeWidth="1.5" opacity="0.65" />
        <rect x="66" y="75" width="28" height="6" rx="2.5" fill="#f59e0b" />
        {/* Tassel */}
        <line x1="80" y1="81" x2="80" y2="96" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="75" y1="84" x2="72" y2="95" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
        <line x1="85" y1="84" x2="88" y2="95" stroke="#fb7185" strokeWidth="2" strokeLinecap="round" />
        {/* Festive charm star */}
        <polygon points={renderStarPoints(80, 50, 9, 4)} fill="#fff7ed" />
      </>
    );
  }

  // Multi-theme montage when multiple decorating themes are enabled
  return (
    <>
      <defs>
        <linearGradient id="gt-decorate-multi-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="55%" stopColor="#065f46" />
          <stop offset="100%" stopColor="#701a75" />
        </linearGradient>
      </defs>
      <rect width="160" height="100" fill="url(#gt-decorate-multi-bg)" />
      {/* Mini tree left */}
      <polygon points="34,26 14,56 54,56" fill="#16a34a" stroke="#bbf7d0" strokeWidth="1.5" />
      <polygon points="34,42 10,74 58,74" fill="#15803d" stroke="#bbf7d0" strokeWidth="1.5" />
      <rect x="29" y="74" width="10" height="10" fill="#78350f" />
      <polygon points={renderStarPoints(34, 24, 6.5, 3)} fill="#fde047" />
      <circle cx="28" cy="52" r="3" fill="#fb7185" />
      <circle cx="42" cy="64" r="3" fill="#38bdf8" />
      {/* Mini cake center */}
      <ellipse cx="80" cy="84" rx="26" ry="5" fill="#e2e8f0" />
      <rect x="60" y="60" width="40" height="22" rx="5" fill="#fbcfe8" stroke="#ec4899" strokeWidth="1.5" />
      <rect x="66" y="46" width="28" height="16" rx="4" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.5" />
      <rect x="78" y="34" width="4" height="12" fill="#38bdf8" />
      <ellipse cx="80" cy="31" rx="2.5" ry="4" fill="#fb923c" />
      {/* Mini lantern right */}
      <line x1="126" y1="0" x2="126" y2="28" stroke="#fde047" strokeWidth="2" />
      <ellipse cx="126" cy="48" rx="18" ry="18" fill="#fb923c" stroke="#fde047" strokeWidth="1.8" />
      <rect x="118" y="27" width="16" height="5" rx="2" fill="#f59e0b" />
      <rect x="118" y="64" width="16" height="5" rx="2" fill="#f59e0b" />
      <line x1="126" y1="69" x2="126" y2="85" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
      {/* Sparkles */}
      <polygon points={renderStarPoints(80, 16, 6, 2.5)} fill="#fef08a" />
      <circle cx="58" cy="22" r="2.2" fill="#fde047" />
      <circle cx="102" cy="20" r="2.2" fill="#fde047" />
    </>
  );
}

export const GameThumbnail: React.FC<GameThumbnailProps> = ({
  gameId,
  decorateThemeId,
  className = '',
}) => {
  const renderScene = (): React.ReactNode => {
    switch (gameId) {
      case 'queueslide':
        return (
          <>
            <defs>
              <linearGradient id="gt-queueslide-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#fef9c3" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-queueslide-bg)" />
            <rect y="78" width="160" height="22" fill="#86efac" />
            {/* Slide ladder & chute */}
            <rect x="64" y="26" width="8" height="54" rx="2" fill="#0284c7" />
            <path d="M72 30 Q108 32 132 78 L146 78 Q122 24 72 22 Z" fill="#f472b6" stroke="#be185d" strokeWidth="2" />
            <path d="M68 24 H84" stroke="#0284c7" strokeWidth="4" strokeLinecap="round" />
            {/* Kid #1 (Pink) */}
            <circle cx="48" cy="54" r="10" fill="#fde68a" stroke="#ec4899" strokeWidth="2" />
            <circle cx="45" cy="53" r="1.4" fill="#1e293b" />
            <circle cx="51" cy="53" r="1.4" fill="#1e293b" />
            <path d="M44 58 Q48 61 52 58" stroke="#be123c" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <rect x="40" y="64" width="16" height="18" rx="6" fill="#ec4899" />
            <circle cx="48" cy="34" r="8.5" fill="#ec4899" stroke="#fff" strokeWidth="1.5" />
            <text x="48" y="38" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="900">1</text>
            {/* Kid #2 (Yellow) */}
            <circle cx="22" cy="56" r="10" fill="#fde68a" stroke="#eab308" strokeWidth="2" />
            <circle cx="19" cy="55" r="1.4" fill="#1e293b" />
            <circle cx="25" cy="55" r="1.4" fill="#1e293b" />
            <path d="M18 60 Q22 63 26 60" stroke="#92400e" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <rect x="14" y="66" width="16" height="17" rx="6" fill="#eab308" />
            <circle cx="22" cy="36" r="8.5" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
            <text x="22" y="40" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="900">2</text>
            {/* Star sparkles */}
            <polygon points={renderStarPoints(124, 24, 7, 3)} fill="#fde047" />
            <polygon points={renderStarPoints(142, 42, 5, 2)} fill="#f472b6" />
          </>
        );

      case 'sharepicnic':
        return (
          <>
            <rect width="160" height="100" fill="#bbf7d0" />
            {/* Picnic checkered blanket */}
            <rect x="14" y="30" width="132" height="58" rx="10" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2.5" />
            <rect x="14" y="30" width="132" height="14" rx="4" fill="#fca5a5" opacity="0.45" />
            <rect x="14" y="58" width="132" height="14" fill="#fca5a5" opacity="0.45" />
            <rect x="44" y="30" width="18" height="58" fill="#fca5a5" opacity="0.35" />
            <rect x="98" y="30" width="18" height="58" fill="#fca5a5" opacity="0.35" />
            {/* Basket top */}
            <path d="M62 28 Q80 6 98 28" stroke="#92400e" strokeWidth="4" fill="none" />
            <rect x="56" y="24" width="48" height="18" rx="5" fill="#d97706" stroke="#78350f" strokeWidth="1.8" />
            {/* Pink plate left */}
            <circle cx="46" cy="64" r="20" fill="#fff" stroke="#ec4899" strokeWidth="4" />
            {/* Strawberry on pink plate */}
            <path d="M46 54 C38 54 38 68 46 74 C54 68 54 54 46 54 Z" fill="#ef4444" />
            <path d="M41 55 Q46 51 51 55" stroke="#16a34a" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* Yellow plate right */}
            <circle cx="114" cy="64" r="20" fill="#fff" stroke="#eab308" strokeWidth="4" />
            {/* Strawberry on yellow plate */}
            <path d="M114 54 C106 54 106 68 114 74 C122 68 122 54 114 54 Z" fill="#ef4444" />
            <path d="M109 55 Q114 51 119 55" stroke="#16a34a" strokeWidth="3" fill="none" strokeLinecap="round" />
            {/* Heart share */}
            <path d="M80 68 C80 68 70 60 70 53 C70 49 75 47 80 52 C85 47 90 49 90 53 C90 60 80 68 80 68 Z" fill="#fb7185" />
          </>
        );

      case 'twinstars':
        return (
          <>
            <defs>
              <linearGradient id="gt-twinstars-bg" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f472b6" />
                <stop offset="50%" stopColor="#fde68a" />
                <stop offset="100%" stopColor="#facc15" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-twinstars-bg)" />
            <line x1="80" y1="10" x2="80" y2="90" stroke="#fff" strokeWidth="2.5" strokeDasharray="5 5" opacity="0.8" />
            {/* Big twin stars */}
            <polygon points={renderStarPoints(42, 46, 22, 10)} fill="#fef08a" stroke="#ec4899" strokeWidth="3" />
            <polygon points={renderStarPoints(118, 46, 22, 10)} fill="#fef08a" stroke="#d97706" strokeWidth="3" />
            {/* Cute eyes */}
            <circle cx="38" cy="44" r="2" fill="#1e293b" />
            <circle cx="46" cy="44" r="2" fill="#1e293b" />
            <path d="M38 50 Q42 54 46 50" stroke="#be123c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <circle cx="114" cy="44" r="2" fill="#1e293b" />
            <circle cx="122" cy="44" r="2" fill="#1e293b" />
            <path d="M114 50 Q118 54 122 50" stroke="#92400e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            {/* Center heart */}
            <path d="M80 62 C80 62 67 52 67 43 C67 38 73 36 80 42 C87 36 93 38 93 43 C93 52 80 62 80 62 Z" fill="#fb7185" stroke="#fff" strokeWidth="2" />
            {/* Small sparkles */}
            <polygon points={renderStarPoints(22, 20, 6, 2.5)} fill="#fff" />
            <polygon points={renderStarPoints(138, 22, 6, 2.5)} fill="#fff" />
            <rect x="44" y="78" width="72" height="10" rx="5" fill="#fff" opacity="0.85" />
            <rect x="46" y="80" width="44" height="6" rx="3" fill="#f59e0b" />
          </>
        );

      case 'decorate':
        return renderDecorateArt(decorateThemeId);

      case 'numbers':
        return (
          <>
            <rect width="160" height="100" fill="#fef3c7" />
            {/* Number blocks 1 2 3 */}
            <rect x="14" y="42" width="38" height="44" rx="8" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" />
            <text x="33" y="73" textAnchor="middle" fill="#fff" fontSize="28" fontWeight="900">1</text>
            <rect x="61" y="34" width="38" height="52" rx="8" fill="#38bdf8" stroke="#0284c7" strokeWidth="2.5" />
            <text x="80" y="69" textAnchor="middle" fill="#fff" fontSize="28" fontWeight="900">2</text>
            <rect x="108" y="42" width="38" height="44" rx="8" fill="#4ade80" stroke="#15803d" strokeWidth="2.5" />
            <text x="127" y="73" textAnchor="middle" fill="#fff" fontSize="28" fontWeight="900">3</text>
            {/* Countable red apples */}
            <circle cx="33" cy="24" r="9" fill="#ef4444" />
            <rect x="31.5" y="12" width="3" height="6" rx="1" fill="#78350f" />
            <circle cx="71" cy="18" r="8" fill="#ef4444" />
            <circle cx="89" cy="18" r="8" fill="#ef4444" />
            <circle cx="115" cy="24" r="7" fill="#f97316" />
            <circle cx="127" cy="16" r="7" fill="#f97316" />
            <circle cx="139" cy="24" r="7" fill="#f97316" />
          </>
        );

      case 'colors':
        return (
          <>
            <rect width="160" height="100" fill="#fce7f3" />
            {/* Paint splashes */}
            <circle cx="28" cy="24" r="10" fill="#ef4444" opacity="0.85" />
            <circle cx="136" cy="22" r="11" fill="#38bdf8" opacity="0.85" />
            <circle cx="138" cy="76" r="9" fill="#facc15" opacity="0.9" />
            {/* Painter palette */}
            <path d="M80 18 C46 18 26 36 28 58 C30 78 52 86 72 82 C82 80 86 72 82 64 C78 56 88 52 100 56 C116 60 132 52 132 38 C132 24 108 18 80 18 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="3" />
            {/* Color swatches */}
            <circle cx="52" cy="40" r="8" fill="#ef4444" />
            <circle cx="74" cy="30" r="8" fill="#facc15" />
            <circle cx="98" cy="32" r="8" fill="#22c55e" />
            <circle cx="116" cy="42" r="7" fill="#3b82f6" />
            <circle cx="48" cy="60" r="8" fill="#a855f7" />
            <circle cx="68" cy="68" r="7" fill="#f472b6" />
            {/* Brush */}
            <rect x="94" y="54" width="38" height="8" rx="4" transform="rotate(28 113 58)" fill="#92400e" />
            <ellipse cx="96" cy="50" rx="6" ry="9" transform="rotate(28 96 50)" fill="#3b82f6" />
          </>
        );

      case 'shapes':
        return (
          <>
            <rect width="160" height="100" fill="#ccfbf1" />
            {/* Circle */}
            <circle cx="38" cy="36" r="19" fill="#fb7185" stroke="#fff" strokeWidth="3" />
            <circle cx="33" cy="34" r="2" fill="#1e293b" />
            <circle cx="43" cy="34" r="2" fill="#1e293b" />
            <path d="M33 41 Q38 45 43 41" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Triangle */}
            <polygon points="84,14 60,54 108,54" fill="#facc15" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="79" cy="39" r="2" fill="#1e293b" />
            <circle cx="89" cy="39" r="2" fill="#1e293b" />
            {/* Square */}
            <rect x="104" y="52" width="36" height="36" rx="6" fill="#38bdf8" stroke="#fff" strokeWidth="3" />
            <circle cx="116" cy="67" r="2" fill="#1e293b" />
            <circle cx="128" cy="67" r="2" fill="#1e293b" />
            <path d="M116 74 Q122 79 128 74" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Star */}
            <polygon points={renderStarPoints(54, 72, 20, 9.5)} fill="#a78bfa" stroke="#fff" strokeWidth="2.5" />
          </>
        );

      case 'comparison':
        return (
          <>
            <rect width="160" height="100" fill="#ede9fe" />
            <rect y="82" width="160" height="18" fill="#c4b5fd" />
            {/* Big blue elephant */}
            <circle cx="52" cy="48" r="24" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="2" />
            <ellipse cx="28" cy="46" rx="13" ry="18" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="2" />
            <ellipse cx="76" cy="46" rx="11" ry="16" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="2" />
            <circle cx="52" cy="50" r="17" fill="#60a5fa" />
            <path d="M56 54 Q68 62 66 74 Q65 78 60 76" stroke="#2563eb" strokeWidth="9" fill="none" strokeLinecap="round" />
            <circle cx="46" cy="45" r="2.6" fill="#0f172a" />
            <circle cx="59" cy="45" r="2.6" fill="#0f172a" />
            <rect x="34" y="68" width="10" height="16" rx="4" fill="#3b82f6" />
            <rect x="52" y="68" width="10" height="16" rx="4" fill="#3b82f6" />
            {/* Tiny pink mouse */}
            <circle cx="118" cy="68" r="7" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.5" />
            <circle cx="132" cy="68" r="7" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.5" />
            <circle cx="125" cy="75" r="10" fill="#f472b6" stroke="#be185d" strokeWidth="1.5" />
            <circle cx="122" cy="74" r="1.5" fill="#0f172a" />
            <circle cx="128" cy="74" r="1.5" fill="#0f172a" />
            <circle cx="125" cy="78" r="1.8" fill="#be123c" />
            {/* Scale arrows */}
            <path d="M90 36 L98 28 L106 36" stroke="#7c3aed" strokeWidth="3" fill="none" strokeLinecap="round" />
            <text x="98" y="50" textAnchor="middle" fill="#6d28d9" fontSize="14" fontWeight="900">?</text>
          </>
        );

      case 'animals':
        return (
          <>
            <rect width="160" height="100" fill="#dbeafe" />
            <rect y="78" width="160" height="22" fill="#86efac" />
            {/* Puppy left */}
            <ellipse cx="32" cy="48" rx="9" ry="18" fill="#b45309" transform="rotate(-14 32 48)" />
            <ellipse cx="70" cy="48" rx="9" ry="18" fill="#b45309" transform="rotate(14 70 48)" />
            <circle cx="51" cy="52" r="20" fill="#fcd34d" stroke="#b45309" strokeWidth="2" />
            <circle cx="44" cy="49" r="2.8" fill="#1e293b" />
            <circle cx="58" cy="49" r="2.8" fill="#1e293b" />
            <ellipse cx="51" cy="57" rx="5" ry="3.5" fill="#78350f" />
            <path d="M46 63 Q51 67 56 63" stroke="#78350f" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Cute duckling right */}
            <ellipse cx="116" cy="68" rx="18" ry="14" fill="#fde047" stroke="#eab308" strokeWidth="2" />
            <circle cx="110" cy="48" r="14" fill="#fde047" stroke="#eab308" strokeWidth="2" />
            <circle cx="107" cy="45" r="2.3" fill="#1e293b" />
            <polygon points="122,47 134,51 122,55" fill="#f97316" />
            {/* Sound waves */}
            <path d="M78 24 Q86 32 78 40" stroke="#0284c7" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M86 18 Q98 32 86 46" stroke="#38bdf8" strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        );

      case 'butterfly':
        return (
          <>
            <rect width="160" height="100" fill="#e0f2fe" />
            {/* Coloring paper sheet */}
            <rect x="20" y="12" width="120" height="76" rx="10" fill="#fff" stroke="#6366f1" strokeWidth="3" />
            {/* Butterfly left wing colored */}
            <ellipse cx="64" cy="42" rx="19" ry="15" fill="#f472b6" stroke="#334155" strokeWidth="2" />
            <ellipse cx="66" cy="62" rx="13" ry="11" fill="#fde047" stroke="#334155" strokeWidth="2" />
            {/* Butterfly right wing outline ready to color */}
            <ellipse cx="96" cy="42" rx="19" ry="15" fill="#f1f5f9" stroke="#334155" strokeWidth="2" strokeDasharray="4 2" />
            <ellipse cx="94" cy="62" rx="13" ry="11" fill="#e0f2fe" stroke="#334155" strokeWidth="2" strokeDasharray="4 2" />
            {/* Body */}
            <rect x="76" y="30" width="8" height="44" rx="4" fill="#4f46e5" />
            {/* Rainbow crayon */}
            <rect x="106" y="42" width="38" height="10" rx="3" transform="rotate(-38 125 47)" fill="#fb7185" stroke="#be123c" strokeWidth="1.5" />
            <polygon points="103,64 111,55 117,62" fill="#fde68a" stroke="#be123c" strokeWidth="1.5" />
            {/* Color dots bottom */}
            <circle cx="36" cy="78" r="5" fill="#ef4444" />
            <circle cx="50" cy="78" r="5" fill="#facc15" />
            <circle cx="64" cy="78" r="5" fill="#22c55e" />
            <circle cx="78" cy="78" r="5" fill="#3b82f6" />
          </>
        );

      case 'party':
        return (
          <>
            <defs>
              <linearGradient id="gt-party-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fdf4ff" />
                <stop offset="50%" stopColor="#e0f2fe" />
                <stop offset="100%" stopColor="#fef9c3" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-party-bg)" />
            {/* Big iridescent bubbles */}
            <circle cx="40" cy="36" r="20" fill="#f472b6" opacity="0.5" stroke="#fff" strokeWidth="2.5" />
            <circle cx="33" cy="29" r="5" fill="#fff" opacity="0.8" />
            <circle cx="116" cy="38" r="23" fill="#38bdf8" opacity="0.5" stroke="#fff" strokeWidth="2.5" />
            <circle cx="108" cy="30" r="6" fill="#fff" opacity="0.8" />
            <circle cx="80" cy="62" r="24" fill="#a855f7" opacity="0.45" stroke="#fff" strokeWidth="2.5" />
            <circle cx="72" cy="53" r="6" fill="#fff" opacity="0.8" />
            <circle cx="128" cy="78" r="13" fill="#facc15" opacity="0.65" stroke="#fff" strokeWidth="2" />
            <circle cx="28" cy="76" r="14" fill="#4ade80" opacity="0.55" stroke="#fff" strokeWidth="2" />
            {/* Tap ripples */}
            <circle cx="80" cy="62" r="30" fill="none" stroke="#ec4899" strokeWidth="2" strokeDasharray="4 4" />
            <polygon points={renderStarPoints(80, 62, 10, 4.5)} fill="#fde047" />
          </>
        );

      case 'memory':
        return (
          <>
            <rect width="160" height="100" fill="#e0e7ff" />
            {/* 2x2 grid of cards */}
            <rect x="26" y="10" width="48" height="36" rx="8" fill="#6366f1" stroke="#312e81" strokeWidth="2" />
            <polygon points={renderStarPoints(50, 28, 10, 4.5)} fill="#fde047" />
            <rect x="86" y="10" width="48" height="36" rx="8" fill="#fff" stroke="#ec4899" strokeWidth="2.5" />
            <path d="M110 38 C110 38 98 29 98 22 C98 18 104 16 110 21 C116 16 122 18 122 22 C122 29 110 38 110 38 Z" fill="#f43f5e" />
            <rect x="26" y="54" width="48" height="36" rx="8" fill="#fff" stroke="#ec4899" strokeWidth="2.5" />
            <path d="M50 82 C50 82 38 73 38 66 C38 62 44 60 50 65 C56 60 62 62 62 66 C62 73 50 82 50 82 Z" fill="#f43f5e" />
            <rect x="86" y="54" width="48" height="36" rx="8" fill="#6366f1" stroke="#312e81" strokeWidth="2" />
            <polygon points={renderStarPoints(110, 72, 10, 4.5)} fill="#fde047" />
          </>
        );

      case 'whack':
        return (
          <>
            <rect width="160" height="100" fill="#dcfce7" />
            <rect y="58" width="160" height="42" fill="#4ade80" />
            {/* Holes */}
            <ellipse cx="38" cy="76" rx="22" ry="9" fill="#78350f" />
            <ellipse cx="122" cy="76" rx="22" ry="9" fill="#78350f" />
            <ellipse cx="80" cy="64" rx="26" ry="10" fill="#78350f" />
            {/* Happy mole popping up center */}
            <path d="M60 64 Q60 28 80 28 Q100 28 100 64 Z" fill="#a16207" stroke="#713f12" strokeWidth="2" />
            <circle cx="72" cy="44" r="2.8" fill="#1e293b" />
            <circle cx="88" cy="44" r="2.8" fill="#1e293b" />
            <ellipse cx="80" cy="51" rx="6" ry="4" fill="#fbcfe8" />
            <circle cx="80" cy="49.5" r="2.2" fill="#be123c" />
            {/* Soft mallet */}
            <rect x="108" y="28" width="32" height="8" rx="4" transform="rotate(-32 124 32)" fill="#f59e0b" />
            <rect x="95" y="14" width="22" height="15" rx="5" transform="rotate(-32 106 21)" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
            {/* Pop stars */}
            <polygon points={renderStarPoints(52, 26, 7, 3)} fill="#facc15" />
          </>
        );

      case 'spotdiff':
        return (
          <>
            <rect width="160" height="100" fill="#fef9c3" />
            {/* Left frame */}
            <rect x="12" y="14" width="62" height="72" rx="8" fill="#bae6fd" stroke="#0284c7" strokeWidth="2.5" />
            <rect x="12" y="64" width="62" height="22" rx="6" fill="#86efac" />
            <circle cx="42" cy="36" r="10" fill="#facc15" />
            <circle cx="30" cy="64" r="8" fill="#fb7185" />
            <circle cx="54" cy="64" r="8" fill="#38bdf8" />
            {/* Right frame with 1 difference (extra star!) */}
            <rect x="86" y="14" width="62" height="72" rx="8" fill="#bae6fd" stroke="#0284c7" strokeWidth="2.5" />
            <rect x="86" y="64" width="62" height="22" rx="6" fill="#86efac" />
            <circle cx="116" cy="36" r="10" fill="#facc15" />
            <polygon points={renderStarPoints(104, 64, 9, 4)} fill="#a855f7" />
            <circle cx="128" cy="64" r="8" fill="#38bdf8" />
            {/* Magnifying glass */}
            <circle cx="104" cy="64" r="16" fill="none" stroke="#ef4444" strokeWidth="4" />
            <line x1="115" y1="75" x2="128" y2="88" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
          </>
        );

      case 'talkplace':
        return (
          <>
            <rect width="160" height="100" fill="#ccfbf1" />
            {/* Speech bubble */}
            <rect x="14" y="12" width="68" height="34" rx="12" fill="#fff" stroke="#0d9488" strokeWidth="2.5" />
            <polygon points="38,46 48,46 34,56" fill="#fff" stroke="#0d9488" strokeWidth="2" />
            {/* Sound wave inside speech bubble */}
            <path d="M30 29 Q36 22 42 29 T54 29 T66 29" stroke="#14b8a6" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            {/* Arrow guiding placement */}
            <path d="M84 36 Q106 36 112 52" stroke="#f59e0b" strokeWidth="4" fill="none" strokeDasharray="5 4" strokeLinecap="round" />
            {/* Plate / recipient target */}
            <ellipse cx="114" cy="76" rx="30" ry="12" fill="#fff" stroke="#0284c7" strokeWidth="3" />
            {/* Cute red apple placed */}
            <circle cx="114" cy="62" r="14" fill="#ef4444" />
            <rect x="112" y="43" width="4" height="8" rx="2" fill="#78350f" />
            <ellipse cx="122" cy="46" rx="6" ry="3.5" fill="#22c55e" transform="rotate(-25 122 46)" />
            {/* Little teddy head left */}
            <circle cx="24" cy="68" r="6" fill="#d97706" />
            <circle cx="46" cy="68" r="6" fill="#d97706" />
            <circle cx="35" cy="76" r="14" fill="#f59e0b" />
            <circle cx="30" cy="74" r="2" fill="#1e293b" />
            <circle cx="40" cy="74" r="2" fill="#1e293b" />
            <ellipse cx="35" cy="80" rx="5" ry="3.5" fill="#fef3c7" />
          </>
        );

      case 'soundcards':
        return (
          <>
            <rect width="160" height="100" fill="#ffedd5" />
            {/* Card */}
            <rect x="24" y="14" width="76" height="72" rx="12" fill="#fff" stroke="#f43f5e" strokeWidth="3" />
            <circle cx="62" cy="44" r="18" fill="#fde047" />
            <circle cx="56" cy="42" r="2.2" fill="#1e293b" />
            <circle cx="68" cy="42" r="2.2" fill="#1e293b" />
            <path d="M56 50 Q62 55 68 50" stroke="#be123c" strokeWidth="2" fill="none" strokeLinecap="round" />
            <rect x="38" y="68" width="48" height="8" rx="4" fill="#fda4af" />
            {/* Speaker icon & waves */}
            <polygon points="108,42 118,42 128,32 128,68 118,58 108,58" fill="#f43f5e" />
            <path d="M134 40 Q142 50 134 60" stroke="#fb923c" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M142 32 Q154 50 142 68" stroke="#f43f5e" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          </>
        );

      case 'singalong':
        return (
          <>
            <defs>
              <linearGradient id="gt-singalong-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fbcfe8" />
                <stop offset="100%" stopColor="#e9d5ff" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-singalong-bg)" />
            {/* Microphone */}
            <g transform="rotate(-24 72 56)">
              <rect x="65" y="42" width="14" height="44" rx="6" fill="#ec4899" stroke="#9d174d" strokeWidth="2" />
              <circle cx="72" cy="34" r="18" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
              <line x1="56" y1="34" x2="88" y2="34" stroke="#64748b" strokeWidth="2" />
              <line x1="60" y1="26" x2="84" y2="26" stroke="#64748b" strokeWidth="1.5" />
              <line x1="60" y1="42" x2="84" y2="42" stroke="#64748b" strokeWidth="1.5" />
            </g>
            {/* Musical notes */}
            <text x="108" y="38" fill="#9333ea" fontSize="28" fontWeight="900">♪</text>
            <text x="128" y="64" fill="#db2777" fontSize="24" fontWeight="900">♫</text>
            <text x="26" y="42" fill="#f59e0b" fontSize="22" fontWeight="900">♪</text>
            <polygon points={renderStarPoints(34, 72, 8, 3.5)} fill="#fde047" />
          </>
        );

      case 'magicblow':
        return (
          <>
            <rect width="160" height="100" fill="#e0f2fe" />
            {/* Wind swirls left */}
            <path d="M12 40 H54 Q66 40 66 30 Q66 22 56 22" stroke="#0284c7" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <path d="M16 54 H68 Q78 54 78 64 Q78 72 68 72" stroke="#38bdf8" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <path d="M10 68 H46" stroke="#06b6d4" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            {/* Pinwheel right */}
            <line x1="120" y1="48" x2="120" y2="90" stroke="#78350f" strokeWidth="5" strokeLinecap="round" />
            <path d="M120 48 L120 20 Q138 24 136 40 Z" fill="#ef4444" />
            <path d="M120 48 L148 48 Q144 66 128 64 Z" fill="#facc15" />
            <path d="M120 48 L120 76 Q102 72 104 56 Z" fill="#22c55e" />
            <path d="M120 48 L92 48 Q96 30 112 32 Z" fill="#a855f7" />
            <circle cx="120" cy="48" r="5" fill="#fff" stroke="#334155" strokeWidth="1.5" />
          </>
        );

      case 'brushteeth':
        return (
          <>
            <rect width="160" height="100" fill="#cffafe" />
            {/* Cute sparkling tooth */}
            <path d="M44 26 Q44 12 62 14 Q74 16 80 22 Q86 16 98 14 Q116 12 116 26 Q116 48 106 72 Q102 86 92 84 Q84 82 80 62 Q76 82 68 84 Q58 86 54 72 Q44 48 44 26 Z" fill="#fff" stroke="#06b6d4" strokeWidth="3" />
            <circle cx="68" cy="42" r="3" fill="#0f172a" />
            <circle cx="92" cy="42" r="3" fill="#0f172a" />
            <path d="M72 52 Q80 59 88 52" stroke="#0891b2" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Toothbrush */}
            <rect x="64" y="62" width="76" height="9" rx="4.5" transform="rotate(-22 102 66)" fill="#f43f5e" />
            <rect x="64" y="50" width="22" height="11" rx="3" transform="rotate(-22 75 55)" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
            {/* Sparkles & foam */}
            <circle cx="34" cy="30" r="8" fill="#fff" stroke="#38bdf8" strokeWidth="1.5" />
            <circle cx="24" cy="46" r="5" fill="#fff" stroke="#38bdf8" strokeWidth="1.5" />
            <polygon points={renderStarPoints(126, 24, 9, 3.5)} fill="#fde047" />
            <polygon points={renderStarPoints(134, 48, 6, 2.5)} fill="#38bdf8" />
          </>
        );

      case 'fingermatch':
        return (
          <>
            <rect width="160" height="100" fill="#ffedd5" />
            {/* Camera frame brackets */}
            <path d="M18 28 V14 H34 M126 14 H142 V28 M18 72 V86 H34 M126 86 H142 V72" stroke="#f97316" strokeWidth="4" fill="none" strokeLinecap="round" />
            {/* Hand holding up 3 fingers */}
            <rect x="58" y="48" width="44" height="36" rx="16" fill="#fed7aa" stroke="#ea580c" strokeWidth="2.5" />
            <rect x="62" y="20" width="10" height="32" rx="5" fill="#fed7aa" stroke="#ea580c" strokeWidth="2" />
            <rect x="75" y="14" width="10" height="38" rx="5" fill="#fed7aa" stroke="#ea580c" strokeWidth="2" />
            <rect x="88" y="22" width="10" height="30" rx="5" fill="#fed7aa" stroke="#ea580c" strokeWidth="2" />
            {/* Number badge */}
            <circle cx="122" cy="30" r="14" fill="#f97316" stroke="#fff" strokeWidth="2" />
            <text x="122" y="36" textAnchor="middle" fill="#fff" fontSize="18" fontWeight="900">3</text>
          </>
        );

      case 'posematch':
        return (
          <>
            <rect width="160" height="100" fill="#e0f2fe" />
            <path d="M18 26 V12 H34 M126 12 H142 V26 M18 74 V88 H34 M126 88 H142 V74" stroke="#4f46e5" strokeWidth="4" fill="none" strokeLinecap="round" />
            {/* Star-jump kid figure */}
            <circle cx="80" cy="24" r="11" fill="#fde047" stroke="#312e81" strokeWidth="2" />
            <line x1="80" y1="35" x2="80" y2="62" stroke="#4f46e5" strokeWidth="10" strokeLinecap="round" />
            <line x1="80" y1="42" x2="48" y2="24" stroke="#ec4899" strokeWidth="8" strokeLinecap="round" />
            <line x1="80" y1="42" x2="112" y2="24" stroke="#ec4899" strokeWidth="8" strokeLinecap="round" />
            <line x1="80" y1="62" x2="54" y2="86" stroke="#0284c7" strokeWidth="8" strokeLinecap="round" />
            <line x1="80" y1="62" x2="106" y2="86" stroke="#0284c7" strokeWidth="8" strokeLinecap="round" />
            {/* Motion arcs */}
            <path d="M36 32 Q32 20 44 16" stroke="#f59e0b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M124 32 Q128 20 116 16" stroke="#f59e0b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        );

      case 'airbubbles':
        return (
          <>
            <rect width="160" height="100" fill="#fae8ff" />
            {/* Bubbles floating */}
            <circle cx="40" cy="30" r="16" fill="#38bdf8" opacity="0.55" stroke="#fff" strokeWidth="2.5" />
            <circle cx="96" cy="26" r="18" fill="#f472b6" opacity="0.55" stroke="#fff" strokeWidth="2.5" />
            <circle cx="132" cy="52" r="14" fill="#a855f7" opacity="0.5" stroke="#fff" strokeWidth="2.5" />
            <circle cx="58" cy="60" r="12" fill="#facc15" opacity="0.6" stroke="#fff" strokeWidth="2" />
            {/* Pop burst */}
            <polygon points={renderStarPoints(96, 26, 8, 3.5)} fill="#fde047" />
            {/* Waving cartoon hand reaching up */}
            <rect x="64" y="64" width="32" height="26" rx="12" fill="#fed7aa" stroke="#9333ea" strokeWidth="2" />
            <rect x="68" y="44" width="7" height="22" rx="3.5" fill="#fed7aa" stroke="#9333ea" strokeWidth="1.8" />
            <rect x="78" y="40" width="7" height="26" rx="3.5" fill="#fed7aa" stroke="#9333ea" strokeWidth="1.8" />
            <rect x="88" y="46" width="7" height="20" rx="3.5" fill="#fed7aa" stroke="#9333ea" strokeWidth="1.8" />
          </>
        );

      case 'colorhunt':
        return (
          <>
            <rect width="160" height="100" fill="#d1fae5" />
            {/* Colorful toy blocks in background */}
            <rect x="20" y="54" width="26" height="26" rx="5" fill="#ef4444" />
            <circle cx="128" cy="36" r="14" fill="#facc15" />
            <polygon points="122,82 106,58 138,58" fill="#3b82f6" />
            {/* Camera reticle center */}
            <rect x="44" y="16" width="72" height="68" rx="12" fill="#fff" opacity="0.55" stroke="#0d9488" strokeWidth="3" />
            <circle cx="80" cy="50" r="22" fill="none" stroke="#ef4444" strokeWidth="4" />
            <circle cx="80" cy="50" r="12" fill="#ef4444" />
            <line x1="80" y1="22" x2="80" y2="34" stroke="#0f766e" strokeWidth="3" />
            <line x1="80" y1="66" x2="80" y2="78" stroke="#0f766e" strokeWidth="3" />
            <line x1="52" y1="50" x2="64" y2="50" stroke="#0f766e" strokeWidth="3" />
            <line x1="96" y1="50" x2="108" y2="50" stroke="#0f766e" strokeWidth="3" />
          </>
        );

      case 'facematch':
        return (
          <>
            <rect width="160" height="100" fill="#fce7f3" />
            {/* Camera frame */}
            <path d="M16 26 V12 H32 M128 12 H144 V26 M16 74 V88 H32 M128 88 H144 V74" stroke="#db2777" strokeWidth="4" fill="none" strokeLinecap="round" />
            {/* Happy silly face left */}
            <circle cx="54" cy="50" r="24" fill="#fde047" stroke="#db2777" strokeWidth="2.5" />
            <circle cx="46" cy="44" r="3.2" fill="#1e293b" />
            <circle cx="62" cy="44" r="3.2" fill="#1e293b" />
            <path d="M43 56 Q54 68 65 56 Z" fill="#f43f5e" />
            {/* Surprised face right */}
            <circle cx="106" cy="50" r="24" fill="#93c5fd" stroke="#7c3aed" strokeWidth="2.5" />
            <circle cx="98" cy="43" r="3.5" fill="#1e293b" />
            <circle cx="114" cy="43" r="3.5" fill="#1e293b" />
            <ellipse cx="106" cy="59" rx="7" ry="8" fill="#1e293b" />
            <polygon points={renderStarPoints(80, 20, 7, 3)} fill="#f472b6" />
          </>
        );

      case 'freezedance':
        return (
          <>
            <rect width="160" height="100" fill="#ecfccb" />
            {/* Traffic light */}
            <rect x="20" y="14" width="38" height="72" rx="12" fill="#1e293b" />
            <circle cx="39" cy="30" r="9" fill="#ef4444" />
            <circle cx="39" cy="50" r="9" fill="#facc15" opacity="0.45" />
            <circle cx="39" cy="70" r="9" fill="#22c55e" />
            {/* Dancing joyful figure */}
            <circle cx="108" cy="26" r="11" fill="#fde047" stroke="#15803d" strokeWidth="2" />
            <line x1="108" y1="37" x2="104" y2="62" stroke="#16a34a" strokeWidth="9" strokeLinecap="round" />
            <line x1="106" y1="43" x2="80" y2="28" stroke="#ec4899" strokeWidth="7" strokeLinecap="round" />
            <line x1="106" y1="43" x2="136" y2="30" stroke="#ec4899" strokeWidth="7" strokeLinecap="round" />
            <line x1="104" y1="62" x2="82" y2="82" stroke="#0284c7" strokeWidth="7" strokeLinecap="round" />
            <line x1="104" y1="62" x2="128" y2="84" stroke="#0284c7" strokeWidth="7" strokeLinecap="round" />
            <text x="132" y="24" fill="#16a34a" fontSize="20" fontWeight="900">♪</text>
            <text x="72" y="24" fill="#ec4899" fontSize="18" fontWeight="900">♫</text>
          </>
        );

      case 'airxylophone':
        return (
          <>
            <rect width="160" height="100" fill="#f3e8ff" />
            {/* 5 rainbow xylophone bars */}
            <rect x="18" y="24" width="21" height="60" rx="6" fill="#ef4444" stroke="#fff" strokeWidth="2" />
            <rect x="44" y="28" width="21" height="54" rx="6" fill="#f97316" stroke="#fff" strokeWidth="2" />
            <rect x="70" y="32" width="21" height="48" rx="6" fill="#facc15" stroke="#fff" strokeWidth="2" />
            <rect x="96" y="36" width="21" height="42" rx="6" fill="#22c55e" stroke="#fff" strokeWidth="2" />
            <rect x="122" y="40" width="21" height="36" rx="6" fill="#3b82f6" stroke="#fff" strokeWidth="2" />
            {/* Mallet & notes */}
            <line x1="90" y1="16" x2="138" y2="44" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
            <circle cx="88" cy="16" r="7" fill="#ec4899" stroke="#fff" strokeWidth="1.5" />
            <text x="30" y="18" fill="#7c3aed" fontSize="18" fontWeight="900">♪</text>
            <text x="128" y="22" fill="#ec4899" fontSize="20" fontWeight="900">♫</text>
          </>
        );

      case 'feedmascot':
        return (
          <>
            <rect width="160" height="100" fill="#ffedd5" />
            {/* Cute dino/mascot face opening wide */}
            <circle cx="62" cy="54" r="30" fill="#4ade80" stroke="#15803d" strokeWidth="2.5" />
            <circle cx="52" cy="40" r="4" fill="#fff" />
            <circle cx="52" cy="40" r="2" fill="#0f172a" />
            <circle cx="72" cy="40" r="4" fill="#fff" />
            <circle cx="72" cy="40" r="2" fill="#0f172a" />
            <ellipse cx="62" cy="64" rx="16" ry="12" fill="#991b1b" />
            <path d="M50 70 Q62 78 74 70" fill="#fb7185" />
            {/* Juicy flying apple & strawberry */}
            <circle cx="122" cy="38" r="14" fill="#ef4444" />
            <rect x="120" y="19" width="4" height="8" rx="1.5" fill="#78350f" />
            <ellipse cx="130" cy="22" rx="6" ry="3.5" fill="#22c55e" transform="rotate(-25 130 22)" />
            <path d="M104 48 L92 54" stroke="#f97316" strokeWidth="3.5" strokeDasharray="4 3" strokeLinecap="round" />
            <circle cx="126" cy="74" r="10" fill="#f43f5e" />
            <polygon points={renderStarPoints(102, 22, 6, 2.5)} fill="#facc15" />
          </>
        );

      case 'balloonpong':
        return (
          <>
            <defs>
              <linearGradient id="gt-balloonpong-bg" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#fbcfe8" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-balloonpong-bg)" />
            <line x1="80" y1="12" x2="80" y2="88" stroke="#fff" strokeWidth="2.5" strokeDasharray="5 5" />
            {/* Left blue hand aura */}
            <circle cx="30" cy="54" r="18" fill="#38bdf8" stroke="#fff" strokeWidth="3" />
            {/* Right pink hand aura */}
            <circle cx="130" cy="54" r="18" fill="#ec4899" stroke="#fff" strokeWidth="3" />
            {/* Floating balloon */}
            <path d="M80 62 Q74 74 82 86" stroke="#be123c" strokeWidth="2" fill="none" />
            <ellipse cx="80" cy="40" rx="17" ry="21" fill="#f43f5e" stroke="#fff" strokeWidth="2.5" />
            <ellipse cx="73" cy="32" rx="4.5" ry="7" fill="#fff" opacity="0.55" transform="rotate(-18 73 32)" />
            {/* Bounce arc */}
            <path d="M46 42 Q64 20 76 32" stroke="#0284c7" strokeWidth="2.5" fill="none" strokeDasharray="4 3" />
          </>
        );

      case 'highfive':
        return (
          <>
            <rect width="160" height="100" fill="#fef3c7" />
            {/* Golden starburst center */}
            <polygon points={renderStarPoints(80, 44, 34, 15, 8)} fill="#fde047" opacity="0.9" />
            {/* Left blue palm */}
            <g transform="rotate(-16 62 56)">
              <rect x="46" y="42" width="26" height="32" rx="10" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
              <rect x="48" y="24" width="6" height="20" rx="3" fill="#38bdf8" />
              <rect x="56" y="20" width="6" height="24" rx="3" fill="#38bdf8" />
              <rect x="64" y="24" width="6" height="20" rx="3" fill="#38bdf8" />
            </g>
            {/* Right pink palm */}
            <g transform="rotate(16 98 56)">
              <rect x="88" y="42" width="26" height="32" rx="10" fill="#f472b6" stroke="#be185d" strokeWidth="2" />
              <rect x="90" y="24" width="6" height="20" rx="3" fill="#f472b6" />
              <rect x="98" y="20" width="6" height="24" rx="3" fill="#f472b6" />
              <rect x="106" y="24" width="6" height="20" rx="3" fill="#f472b6" />
            </g>
            <polygon points={renderStarPoints(80, 32, 8, 3.5)} fill="#fff" />
          </>
        );

      case 'bubblewash':
        return (
          <>
            <rect width="160" height="100" fill="#cffafe" />
            {/* Baby elephant getting washed */}
            <circle cx="80" cy="56" r="24" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
            <ellipse cx="52" cy="54" rx="12" ry="15" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
            <ellipse cx="108" cy="54" rx="12" ry="15" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
            <circle cx="80" cy="56" r="19" fill="#94a3b8" />
            <circle cx="73" cy="52" r="2.5" fill="#0f172a" />
            <circle cx="87" cy="52" r="2.5" fill="#0f172a" />
            <path d="M74 62 Q80 68 86 62" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Lots of foamy bubbles */}
            <circle cx="62" cy="36" r="10" fill="#fff" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="78" cy="30" r="12" fill="#fff" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="96" cy="36" r="9" fill="#fff" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="34" cy="28" r="7" fill="#fff" stroke="#06b6d4" strokeWidth="1.5" />
            <circle cx="128" cy="30" r="8" fill="#fff" stroke="#06b6d4" strokeWidth="1.5" />
            <polygon points={renderStarPoints(126, 70, 8, 3.5)} fill="#fde047" />
          </>
        );

      case 'twinpeekaboo':
        return (
          <>
            <rect width="160" height="100" fill="#ffe4e6" />
            {/* Cute face peeking */}
            <circle cx="80" cy="50" r="28" fill="#fde68a" stroke="#f43f5e" strokeWidth="2.5" />
            <circle cx="70" cy="44" r="3.5" fill="#1e293b" />
            <circle cx="90" cy="44" r="3.5" fill="#1e293b" />
            <path d="M70 58 Q80 66 90 58" stroke="#be123c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Two playful hands parting */}
            <rect x="26" y="42" width="32" height="40" rx="14" fill="#fb7185" stroke="#fff" strokeWidth="2.5" transform="rotate(-12 42 62)" />
            <rect x="102" y="42" width="32" height="40" rx="14" fill="#fbbf24" stroke="#fff" strokeWidth="2.5" transform="rotate(12 118 62)" />
            {/* Peek sparkles */}
            <polygon points={renderStarPoints(48, 22, 7, 3)} fill="#f43f5e" />
            <polygon points={renderStarPoints(112, 22, 7, 3)} fill="#f59e0b" />
          </>
        );

      case 'rowboat':
        return (
          <>
            <rect width="160" height="100" fill="#bae6fd" />
            {/* Water waves */}
            <rect y="60" width="160" height="40" fill="#0ea5e9" />
            <path d="M0 64 Q20 56 40 64 T80 64 T120 64 T160 64" stroke="#e0f2fe" strokeWidth="4" fill="none" />
            <path d="M0 80 Q20 72 40 80 T80 80 T120 80 T160 80" stroke="#7dd3fc" strokeWidth="3" fill="none" />
            {/* Two passengers (Pink & Yellow) */}
            <circle cx="62" cy="42" r="10" fill="#f472b6" stroke="#fff" strokeWidth="2" />
            <circle cx="98" cy="42" r="10" fill="#facc15" stroke="#fff" strokeWidth="2" />
            {/* Wooden rowboat */}
            <path d="M28 54 H132 L116 74 H44 Z" fill="#b45309" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
            {/* Oars */}
            <line x1="60" y1="54" x2="26" y2="82" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
            <line x1="100" y1="54" x2="134" y2="82" stroke="#fde68a" strokeWidth="4" strokeLinecap="round" />
            {/* Sun */}
            <circle cx="132" cy="22" r="11" fill="#fde047" />
          </>
        );

      case 'hatstack':
        return (
          <>
            <rect width="160" height="100" fill="#fdf2f8" />
            {/* Smiling head base */}
            <circle cx="80" cy="78" r="18" fill="#fde68a" stroke="#ec4899" strokeWidth="2" />
            <circle cx="74" cy="76" r="2.2" fill="#1e293b" />
            <circle cx="86" cy="76" r="2.2" fill="#1e293b" />
            <path d="M75 83 Q80 87 85 83" stroke="#be123c" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Hat / Scoop stack tower */}
            <rect x="54" y="54" width="52" height="10" rx="5" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.5" />
            <rect x="64" y="42" width="32" height="14" rx="4" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.5" />
            <circle cx="80" cy="30" r="14" fill="#f472b6" stroke="#db2777" strokeWidth="1.5" />
            <polygon points={renderStarPoints(80, 12, 10, 4.5)} fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
            {/* Wobbly balance lines */}
            <path d="M40 34 Q36 28 42 22" stroke="#f472b6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M120 34 Q124 28 118 22" stroke="#38bdf8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        );

      case 'butterflyland':
        return (
          <>
            <rect width="160" height="100" fill="#dcfce7" />
            {/* Flowers bottom */}
            <rect y="78" width="160" height="22" fill="#4ade80" />
            <circle cx="34" cy="78" r="9" fill="#fb7185" />
            <circle cx="34" cy="78" r="4" fill="#fde047" />
            <circle cx="80" cy="76" r="10" fill="#a78bfa" />
            <circle cx="80" cy="76" r="4.5" fill="#fde047" />
            <circle cx="126" cy="78" r="9" fill="#38bdf8" />
            <circle cx="126" cy="78" r="4" fill="#fde047" />
            {/* Pink butterfly left */}
            <ellipse cx="42" cy="32" rx="14" ry="11" fill="#f472b6" />
            <ellipse cx="64" cy="32" rx="14" ry="11" fill="#f472b6" />
            <ellipse cx="45" cy="46" rx="9" ry="8" fill="#fde047" />
            <ellipse cx="61" cy="46" rx="9" ry="8" fill="#fde047" />
            <rect x="50" y="24" width="6" height="30" rx="3" fill="#4c1d95" />
            {/* Blue butterfly right */}
            <ellipse cx="102" cy="36" rx="12" ry="9" fill="#38bdf8" />
            <ellipse cx="122" cy="36" rx="12" ry="9" fill="#38bdf8" />
            <ellipse cx="105" cy="48" rx="8" ry="6" fill="#6ee7b7" />
            <ellipse cx="119" cy="48" rx="8" ry="6" fill="#6ee7b7" />
            <rect x="109" y="28" width="6" height="26" rx="3" fill="#1e3a8a" />
          </>
        );

      case 'reachfireworks':
        return (
          <>
            <defs>
              <linearGradient id="gt-reachfireworks-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e1b4b" />
                <stop offset="100%" stopColor="#4c1d95" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-reachfireworks-bg)" />
            {/* Firework burst 1 */}
            <polygon points={renderStarPoints(48, 32, 22, 6, 8)} fill="#fb7185" />
            <circle cx="48" cy="32" r="5" fill="#fef08a" />
            {/* Firework burst 2 */}
            <polygon points={renderStarPoints(112, 28, 24, 6, 8)} fill="#38bdf8" />
            <circle cx="112" cy="28" r="5" fill="#fff" />
            {/* Sparkles */}
            <circle cx="80" cy="48" r="3" fill="#fde047" />
            <circle cx="24" cy="56" r="2.5" fill="#f472b6" />
            <circle cx="136" cy="56" r="2.5" fill="#4ade80" />
            {/* Two reaching hands */}
            <rect x="44" y="68" width="14" height="32" rx="7" fill="#f472b6" />
            <rect x="102" y="68" width="14" height="32" rx="7" fill="#fde047" />
          </>
        );

      case 'catchstars':
        return (
          <>
            <defs>
              <linearGradient id="gt-catchstars-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#312e81" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-catchstars-bg)" />
            {/* Shooting stars falling */}
            <line x1="20" y1="6" x2="46" y2="28" stroke="#fef08a" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
            <polygon points={renderStarPoints(48, 30, 12, 5.5)} fill="#fde047" />
            <line x1="128" y1="6" x2="108" y2="34" stroke="#fef08a" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
            <polygon points={renderStarPoints(106, 36, 11, 5)} fill="#fbbf24" />
            <polygon points={renderStarPoints(78, 18, 8, 3.5)} fill="#fff" />
            {/* Smiling basket / star jar */}
            <path d="M44 58 H116 L104 88 H56 Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="3" strokeLinejoin="round" />
            <circle cx="70" cy="72" r="2.6" fill="#78350f" />
            <circle cx="90" cy="72" r="2.6" fill="#78350f" />
            <path d="M72 79 Q80 85 88 79" stroke="#78350f" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <polygon points={renderStarPoints(80, 56, 9, 4)} fill="#fde047" />
          </>
        );

      case 'fingertrace':
        return (
          <>
            <defs>
              <linearGradient id="gt-fingertrace-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="55%" stopColor="#fce7f3" />
                <stop offset="100%" stopColor="#ede9fe" />
              </linearGradient>
              <linearGradient id="gt-fingertrace-line" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="50%" stopColor="#ec4899" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-fingertrace-bg)" />
            <path
              d="M22 68 Q48 18 80 54 T138 36"
              stroke="url(#gt-fingertrace-line)"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              opacity="0.32"
            />
            <path
              d="M22 68 Q48 18 80 54 T138 36"
              stroke="url(#gt-fingertrace-line)"
              strokeWidth="4.5"
              strokeDasharray="6 9"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="22" cy="68" r="9" fill="#f59e0b" stroke="#fff" strokeWidth="2.5" />
            <circle cx="52" cy="36" r="6" fill="#f472b6" stroke="#fff" strokeWidth="2" />
            <circle cx="80" cy="54" r="6" fill="#a855f7" stroke="#fff" strokeWidth="2" />
            <polygon points={renderStarPoints(138, 36, 12, 5.5)} fill="#fde047" stroke="#f59e0b" strokeWidth="1.5" />
            {/* Cute pencil */}
            <g transform="translate(88 46) rotate(-35)">
              <rect x="0" y="0" width="34" height="12" rx="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1.8" />
              <polygon points="0,0 -10,6 0,12" fill="#fed7aa" stroke="#92400e" strokeWidth="1.5" />
              <polygon points="-7,4 -10,6 -7,8" fill="#1e293b" />
              <rect x="28" y="0" width="8" height="12" rx="2" fill="#f472b6" stroke="#92400e" strokeWidth="1.5" />
            </g>
          </>
        );

      case 'twinpuzzle':
        return (
          <>
            <rect width="160" height="100" fill="#e0f2fe" />
            {/* Puzzle board */}
            <rect x="34" y="14" width="44" height="34" rx="6" fill="#38bdf8" stroke="#fff" strokeWidth="2.5" />
            <rect x="82" y="14" width="44" height="34" rx="6" fill="#fbbf24" stroke="#fff" strokeWidth="2.5" />
            <rect x="34" y="52" width="44" height="34" rx="6" fill="#f472b6" stroke="#fff" strokeWidth="2.5" />
            <rect x="82" y="52" width="44" height="34" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
            {/* Knobs */}
            <circle cx="80" cy="31" r="7" fill="#38bdf8" />
            <circle cx="56" cy="50" r="7" fill="#38bdf8" />
            <circle cx="104" cy="50" r="7" fill="#fbbf24" />
            {/* Floating green piece snapping in */}
            <g transform="translate(100 50) rotate(10)">
              <rect x="-12" y="-10" width="40" height="30" rx="6" fill="#4ade80" stroke="#15803d" strokeWidth="2.2" />
              <circle cx="8" cy="-10" r="6" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
              <polygon points={renderStarPoints(8, 5, 7, 3)} fill="#fef08a" />
            </g>
            {/* Sun inside top-right */}
            <circle cx="104" cy="31" r="8" fill="#fef08a" />
            <circle cx="56" cy="31" r="6" fill="#e0f2fe" />
            <circle cx="56" cy="69" r="7" fill="#fce7f3" />
          </>
        );

      case 'pizzachef':
        return (
          <>
            <defs>
              <linearGradient id="gt-pizzachef-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffedd5" />
                <stop offset="100%" stopColor="#fecaca" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-pizzachef-bg)" />
            {/* Wood board */}
            <ellipse cx="80" cy="54" rx="54" ry="38" fill="#d97706" stroke="#92400e" strokeWidth="2.5" />
            {/* Pizza crust & cheese */}
            <ellipse cx="80" cy="52" rx="46" ry="32" fill="#f59e0b" />
            <ellipse cx="80" cy="52" rx="38" ry="25" fill="#ef4444" />
            <ellipse cx="80" cy="52" rx="34" ry="22" fill="#fde047" />
            {/* 4 fair-share slice cuts */}
            <line x1="80" y1="20" x2="80" y2="84" stroke="#b45309" strokeWidth="2" opacity="0.65" />
            <line x1="34" y1="52" x2="126" y2="52" stroke="#b45309" strokeWidth="2" opacity="0.65" />
            {/* Toppings */}
            <circle cx="63" cy="41" r="5.5" fill="#dc2626" />
            <circle cx="98" cy="42" r="5.5" fill="#dc2626" />
            <circle cx="66" cy="63" r="5.5" fill="#dc2626" />
            <circle cx="96" cy="62" r="5.5" fill="#dc2626" />
            <circle cx="52" cy="50" r="3.5" fill="#22c55e" />
            <circle cx="108" cy="50" r="3.5" fill="#22c55e" />
            <circle cx="88" cy="36" r="3" fill="#f97316" />
            <circle cx="74" cy="55" r="3" fill="#f97316" />
            {/* Pink & Yellow chef hats */}
            <circle cx="22" cy="24" r="10" fill="#f472b6" stroke="#fff" strokeWidth="2" />
            <circle cx="138" cy="24" r="10" fill="#facc15" stroke="#fff" strokeWidth="2" />
            <polygon points={renderStarPoints(80, 11, 7, 3)} fill="#fff" stroke="#f59e0b" strokeWidth="1" />
          </>
        );

      case 'sorttrain':
        return (
          <>
            <rect width="160" height="100" fill="#dbeafe" />
            {/* Track */}
            <rect y="78" width="160" height="22" fill="#86efac" />
            <line x1="0" y1="78" x2="160" y2="78" stroke="#475569" strokeWidth="4" />
            {/* Puff of steam */}
            <circle cx="34" cy="22" r="8" fill="#fff" opacity="0.9" />
            <circle cx="48" cy="16" r="6" fill="#fff" opacity="0.8" />
            {/* Engine */}
            <rect x="14" y="42" width="38" height="28" rx="6" fill="#0284c7" stroke="#0c4a6e" strokeWidth="2" />
            <rect x="16" y="28" width="16" height="16" rx="3" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.5" />
            <rect x="40" y="30" width="8" height="14" rx="2" fill="#f59e0b" />
            {/* Car 1 (pink) */}
            <rect x="60" y="44" width="42" height="26" rx="5" fill="#f472b6" stroke="#9d174d" strokeWidth="2" />
            <circle cx="81" cy="36" r="9" fill="#ef4444" />
            <ellipse cx="85" cy="26" rx="4" ry="2.2" fill="#22c55e" />
            {/* Car 2 (amber) */}
            <rect x="108" y="44" width="42" height="26" rx="5" fill="#fbbf24" stroke="#92400e" strokeWidth="2" />
            <polygon points={renderStarPoints(129, 34, 9, 4)} fill="#38bdf8" stroke="#0369a1" strokeWidth="1.5" />
            {/* Connectors */}
            <line x1="52" y1="62" x2="60" y2="62" stroke="#334155" strokeWidth="4" />
            <line x1="102" y1="62" x2="108" y2="62" stroke="#334155" strokeWidth="4" />
            {/* Wheels */}
            {[24, 42, 70, 92, 118, 140].map((cx) => (
              <circle key={cx} cx={cx} cy="73" r="6" fill="#1e293b" stroke="#cbd5e1" strokeWidth="2" />
            ))}
          </>
        );

      case 'flashlight':
        return (
          <>
            <defs>
              <linearGradient id="gt-flashlight-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1e1b4b" />
                <stop offset="100%" stopColor="#312e81" />
              </linearGradient>
              <radialGradient id="gt-flashlight-beam" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.98" />
                <stop offset="70%" stopColor="#fde047" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-flashlight-bg)" />
            {/* Twinkly stars */}
            <circle cx="24" cy="20" r="2" fill="#e0e7ff" opacity="0.7" />
            <circle cx="140" cy="24" r="2.2" fill="#fef08a" opacity="0.8" />
            <circle cx="30" cy="82" r="1.8" fill="#c7d2fe" opacity="0.6" />
            {/* Spotlight beam */}
            <polygon points="46,72 104,16 132,76" fill="#fde047" opacity="0.26" />
            <circle cx="102" cy="48" r="34" fill="url(#gt-flashlight-beam)" />
            {/* Cute smiling bunny inside beam */}
            <ellipse cx="95" cy="26" rx="5.5" ry="13" fill="#fff" stroke="#f59e0b" strokeWidth="1.5" />
            <ellipse cx="109" cy="26" rx="5.5" ry="13" fill="#fff" stroke="#f59e0b" strokeWidth="1.5" />
            <circle cx="102" cy="50" r="18" fill="#fff" stroke="#f59e0b" strokeWidth="2" />
            <circle cx="96" cy="47" r="2.5" fill="#1e293b" />
            <circle cx="108" cy="47" r="2.5" fill="#1e293b" />
            <path d="M97 55 Q102 60 107 55" stroke="#ec4899" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Flashlight body */}
            <g transform="translate(22 68) rotate(-28)">
              <rect x="0" y="0" width="28" height="14" rx="4" fill="#f97316" stroke="#fff" strokeWidth="2" />
              <rect x="24" y="-3" width="8" height="20" rx="2" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
            </g>
          </>
        );

      case 'airpinch':
        return (
          <>
            <defs>
              <linearGradient id="gt-airpinch-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffedd5" />
                <stop offset="100%" stopColor="#fce7f3" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-airpinch-bg)" />
            {/* Two sorting baskets */}
            <path d="M18 64 H62 L56 90 H24 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M98 64 H142 L136 90 H104 Z" fill="#f472b6" stroke="#9d174d" strokeWidth="2.5" strokeLinejoin="round" />
            {/* Floating star being pinched */}
            <polygon points={renderStarPoints(80, 38, 13, 5.5)} fill="#fde047" stroke="#f59e0b" strokeWidth="2" />
            {/* Pinch ring glow */}
            <circle cx="80" cy="38" r="18" fill="none" stroke="#f97316" strokeWidth="2.5" strokeDasharray="4 4" />
            {/* Stylized pinching fingers */}
            <path d="M60 12 Q70 28 73 34" stroke="#fb7185" strokeWidth="7" strokeLinecap="round" fill="none" />
            <path d="M100 12 Q90 28 87 34" stroke="#fb7185" strokeWidth="7" strokeLinecap="round" fill="none" />
            {/* Basket dots */}
            <circle cx="40" cy="77" r="6" fill="#e0f2fe" />
            <circle cx="120" cy="77" r="6" fill="#fce7f3" />
          </>
        );

      case 'rainbowbridge':
        return (
          <>
            <rect width="160" height="100" fill="#bae6fd" />
            {/* Water */}
            <rect y="64" width="160" height="36" fill="#0ea5e9" />
            <path d="M0 78 Q20 72 40 78 T80 78 T120 78 T160 78" stroke="#e0f2fe" strokeWidth="3" fill="none" />
            {/* Rainbow arch bridge */}
            <path d="M22 68 Q80 6 138 68" stroke="#ef4444" strokeWidth="7" fill="none" strokeLinecap="round" />
            <path d="M26 70 Q80 14 134 70" stroke="#f97316" strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d="M30 72 Q80 22 130 72" stroke="#facc15" strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d="M34 74 Q80 30 126 74" stroke="#22c55e" strokeWidth="6" fill="none" strokeLinecap="round" />
            <path d="M38 76 Q80 38 122 76" stroke="#38bdf8" strokeWidth="6" fill="none" strokeLinecap="round" />
            {/* Riverbanks */}
            <ellipse cx="18" cy="74" rx="28" ry="20" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            <ellipse cx="142" cy="74" rx="28" ry="20" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            {/* Cute chick crossing middle */}
            <circle cx="80" cy="36" r="10" fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
            <circle cx="77" cy="34" r="1.8" fill="#1e293b" />
            <circle cx="84" cy="34" r="1.8" fill="#1e293b" />
            <polygon points="80,38 76,41 84,41" fill="#f97316" />
            {/* Pink & Blue glow hands */}
            <circle cx="20" cy="54" r="7" fill="#38bdf8" stroke="#fff" strokeWidth="2" />
            <circle cx="140" cy="54" r="7" fill="#f472b6" stroke="#fff" strokeWidth="2" />
          </>
        );

      case 'umbrella':
        return (
          <>
            <defs>
              <linearGradient id="gt-umbrella-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#7dd3fc" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-umbrella-bg)" />
            {/* Raindrops */}
            <line x1="22" y1="12" x2="18" y2="24" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round" />
            <line x1="68" y1="8" x2="64" y2="20" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round" />
            <line x1="138" y1="12" x2="134" y2="24" stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round" />
            {/* Golden star */}
            <polygon points={renderStarPoints(82, 22, 10, 4.5)} fill="#fde047" stroke="#fff" strokeWidth="1.2" />
            {/* Left blue umbrella */}
            <line x1="48" y1="48" x2="48" y2="70" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M18 52 Q48 20 78 52 Z" fill="#38bdf8" stroke="#fff" strokeWidth="2" />
            {/* Right pink umbrella */}
            <line x1="112" y1="48" x2="112" y2="70" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M82 52 Q112 20 142 52 Z" fill="#f472b6" stroke="#fff" strokeWidth="2" />
            {/* Safe dry grass & baby chicks */}
            <rect y="82" width="160" height="18" fill="#4ade80" />
            <circle cx="48" cy="76" r="10" fill="#fde047" stroke="#ca8a04" strokeWidth="1.8" />
            <circle cx="112" cy="76" r="10" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.8" />
            <circle cx="45" cy="74" r="1.6" fill="#1e293b" />
            <circle cx="51" cy="74" r="1.6" fill="#1e293b" />
            <circle cx="109" cy="74" r="1.6" fill="#1e293b" />
            <circle cx="115" cy="74" r="1.6" fill="#1e293b" />
          </>
        );

      case 'bugswat':
        return (
          <>
            <defs>
              <linearGradient id="gt-bugswat-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d9f99d" />
                <stop offset="100%" stopColor="#fef08a" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-bugswat-bg)" />
            {/* Buzzing flight trail */}
            <path
              d="M16 74 Q42 20 74 52 T116 38"
              stroke="#65a30d"
              strokeWidth="3.5"
              strokeDasharray="6 6"
              fill="none"
              strokeLinecap="round"
            />
            {/* Starburst behind mosquito */}
            <polygon points={renderStarPoints(78, 44, 24, 9, 7)} fill="#fb923c" opacity="0.65" />
            {/* Cute cartoon mosquito */}
            <ellipse cx="64" cy="28" rx="14" ry="8" transform="rotate(-25 64 28)" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
            <ellipse cx="90" cy="28" rx="14" ry="8" transform="rotate(25 90 28)" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
            <circle cx="72" cy="48" r="13" fill="#475569" stroke="#0f172a" strokeWidth="2" />
            <ellipse cx="92" cy="54" rx="12" ry="8" fill="#64748b" stroke="#0f172a" strokeWidth="2" />
            <line x1="60" y1="50" x2="46" y2="56" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="67" cy="45" r="3.5" fill="#fff" />
            <circle cx="67" cy="45" r="1.6" fill="#0f172a" />
            <circle cx="77" cy="45" r="3.5" fill="#fff" />
            <circle cx="77" cy="45" r="1.6" fill="#0f172a" />
            {/* Comic fly swatter */}
            <g transform="translate(106 30) rotate(28)">
              <rect x="0" y="0" width="26" height="28" rx="5" fill="#f43f5e" stroke="#9f1239" strokeWidth="2" />
              <line x1="7" y1="4" x2="7" y2="24" stroke="#fecdd3" strokeWidth="1.8" />
              <line x1="13" y1="4" x2="13" y2="24" stroke="#fecdd3" strokeWidth="1.8" />
              <line x1="19" y1="4" x2="19" y2="24" stroke="#fecdd3" strokeWidth="1.8" />
              <line x1="4" y1="10" x2="22" y2="10" stroke="#fecdd3" strokeWidth="1.8" />
              <line x1="4" y1="18" x2="22" y2="18" stroke="#fecdd3" strokeWidth="1.8" />
              <rect x="10" y="28" width="6" height="32" rx="3" fill="#be123c" />
            </g>
            {/* Dizzy sparkle */}
            <polygon points={renderStarPoints(34, 28, 7, 3)} fill="#fde047" stroke="#f59e0b" strokeWidth="1" />
          </>
        );

      case 'nightflyers':
        return (
          <>
            <defs>
              <linearGradient id="gt-nightflyers-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1e1b4b" />
                <stop offset="60%" stopColor="#4c1d95" />
                <stop offset="100%" stopColor="#312e81" />
              </linearGradient>
              <radialGradient id="gt-nightflyers-beam" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.96" />
                <stop offset="68%" stopColor="#fde047" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-nightflyers-bg)" />
            {/* Crescent moon */}
            <circle cx="28" cy="22" r="11" fill="#fef08a" />
            <circle cx="33" cy="19" r="9.5" fill="#1e1b4b" />
            {/* Twinkling stars */}
            <circle cx="56" cy="16" r="1.8" fill="#fef9c3" opacity="0.85" />
            <circle cx="144" cy="18" r="2.2" fill="#fde047" opacity="0.9" />
            <circle cx="18" cy="52" r="1.6" fill="#e0e7ff" opacity="0.75" />
            <circle cx="142" cy="80" r="1.8" fill="#ddd6fe" opacity="0.7" />
            {/* Dashed swooping flight trail */}
            <path
              d="M22 44 Q52 14 78 38 T104 42"
              stroke="#fde68a"
              strokeWidth="2.5"
              strokeDasharray="4 4"
              fill="none"
              strokeLinecap="round"
              opacity="0.75"
            />
            {/* Warm spotlight beam cone and glow */}
            <polygon points="44,74 96,12 138,74" fill="#fde047" opacity="0.24" />
            <circle cx="104" cy="44" r="34" fill="url(#gt-nightflyers-beam)" />
            {/* Cute purple bat inside the beam */}
            <g transform="translate(88 30)">
              <path d="M-2 10 Q-14 0 -18 14 Q-10 14 -6 18 Q-3 13 -1 14 Z" fill="#6d28d9" stroke="#2e1065" strokeWidth="1.5" />
              <path d="M22 10 Q34 0 38 14 Q30 14 26 18 Q23 13 21 14 Z" fill="#6d28d9" stroke="#2e1065" strokeWidth="1.5" />
              <polygon points="3,6 1,-2 8,4" fill="#7c3aed" stroke="#2e1065" strokeWidth="1.2" />
              <polygon points="17,6 19,-2 12,4" fill="#7c3aed" stroke="#2e1065" strokeWidth="1.2" />
              <circle cx="10" cy="12" r="9.5" fill="#7c3aed" stroke="#2e1065" strokeWidth="1.6" />
              <circle cx="7" cy="11" r="2" fill="#fff" />
              <circle cx="7.4" cy="11" r="1" fill="#0f172a" />
              <circle cx="13" cy="11" r="2" fill="#fff" />
              <circle cx="13.4" cy="11" r="1" fill="#0f172a" />
              <path d="M7 15.5 Q10 18 13 15.5" stroke="#fef08a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </g>
            {/* Colorful little butterfly near the beam edge */}
            <g transform="translate(119 54) rotate(-14)">
              <ellipse cx="-6" cy="-4" rx="6.5" ry="4.5" fill="#f472b6" stroke="#be185d" strokeWidth="1.2" />
              <ellipse cx="6" cy="-4" rx="6.5" ry="4.5" fill="#f472b6" stroke="#be185d" strokeWidth="1.2" />
              <ellipse cx="-5" cy="3" rx="4.5" ry="3.5" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.1" />
              <ellipse cx="5" cy="3" rx="4.5" ry="3.5" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.1" />
              <ellipse cx="0" cy="0" rx="2.2" ry="6" fill="#1e293b" />
            </g>
            {/* Orange flashlight body in bottom-left */}
            <g transform="translate(18 70) rotate(-30)">
              <rect x="0" y="0" width="28" height="14" rx="4" fill="#f97316" stroke="#fff" strokeWidth="2" />
              <rect x="24" y="-3" width="8" height="20" rx="2" fill="#fde047" stroke="#b45309" strokeWidth="1.5" />
            </g>
          </>
        );

      case 'armasks':
        return (
          <>
            <defs>
              <linearGradient id="gt-armasks-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a21caf" />
                <stop offset="55%" stopColor="#7c3aed" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <radialGradient id="gt-armasks-glow" cx="50%" cy="46%" r="50%">
                <stop offset="0%" stopColor="#fef08a" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-armasks-bg)" />
            <circle cx="80" cy="48" r="44" fill="url(#gt-armasks-glow)" />
            {/* Rainbow magic rays */}
            <line x1="20" y1="18" x2="42" y2="34" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
            <line x1="140" y1="18" x2="118" y2="34" stroke="#fbcfe8" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
            <polygon points={renderStarPoints(28, 72, 8, 3.5)} fill="#fde047" />
            <polygon points={renderStarPoints(134, 70, 9, 4)} fill="#67e8f9" />
            {/* Cute floppy bunny ears behind mask */}
            <ellipse cx="62" cy="24" rx="8" ry="18" transform="rotate(-14 62 24)" fill="#fdf2f8" stroke="#db2777" strokeWidth="2" />
            <ellipse cx="62" cy="24" rx="4" ry="12" transform="rotate(-14 62 24)" fill="#f472b6" />
            <ellipse cx="98" cy="24" rx="8" ry="18" transform="rotate(14 98 24)" fill="#fdf2f8" stroke="#db2777" strokeWidth="2" />
            <ellipse cx="98" cy="24" rx="4" ry="12" transform="rotate(14 98 24)" fill="#f472b6" />
            {/* Smiling face */}
            <circle cx="80" cy="56" r="28" fill="#fde68a" stroke="#fff" strokeWidth="2.5" />
            {/* Purple & gold theater mask across eyes */}
            <path
              d="M46 46 Q60 32 80 42 Q100 32 114 46 Q116 62 96 60 Q85 59 80 54 Q75 59 64 60 Q44 62 46 46 Z"
              fill="#7e22ce"
              stroke="#fde047"
              strokeWidth="2.5"
            />
            <ellipse cx="64" cy="49" rx="7" ry="5" fill="#fff" />
            <ellipse cx="96" cy="49" rx="7" ry="5" fill="#fff" />
            <circle cx="65" cy="49" r="2.6" fill="#1e1b4b" />
            <circle cx="95" cy="49" r="2.6" fill="#1e1b4b" />
            {/* Happy open mouth + sparkles */}
            <path d="M68 68 Q80 80 92 68 Z" fill="#ec4899" stroke="#9d174d" strokeWidth="1.6" />
            <circle cx="118" cy="30" r="4.5" fill="#a5f3fc" stroke="#fff" strokeWidth="1.5" opacity="0.85" />
            <circle cx="42" cy="36" r="3.5" fill="#fbcfe8" stroke="#fff" strokeWidth="1.2" opacity="0.85" />
          </>
        );

      case 'frogtongue':
        return (
          <>
            <defs>
              <linearGradient id="gt-frogtongue-bg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#bae6fd" />
                <stop offset="48%" stopColor="#6ee7b7" />
                <stop offset="100%" stopColor="#0ea5e9" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-frogtongue-bg)" />
            {/* Lily pads */}
            <ellipse cx="32" cy="64" rx="22" ry="9" fill="#22c55e" stroke="#15803d" strokeWidth="1.8" />
            <polygon points="32,64 52,60 52,68" fill="#38bdf8" opacity="0.7" />
            <ellipse cx="128" cy="58" rx="20" ry="8" fill="#4ade80" stroke="#15803d" strokeWidth="1.8" />
            {/* Water ripple */}
            <ellipse cx="64" cy="84" rx="34" ry="8" fill="none" stroke="#e0f2fe" strokeWidth="2" opacity="0.7" />
            {/* Elastic pink tongue shooting toward hovering bug */}
            <path
              d="M62 72 Q88 58 110 36"
              stroke="#ec4899"
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="110" cy="36" r="7" fill="#f472b6" stroke="#be185d" strokeWidth="1.5" />
            {/* Cute hovering bee/fly target */}
            <ellipse cx="106" cy="21" rx="8" ry="5" transform="rotate(-24 106 21)" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.2" />
            <ellipse cx="122" cy="22" rx="8" ry="5" transform="rotate(24 122 22)" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.2" />
            <ellipse cx="114" cy="32" rx="9" ry="7" fill="#facc15" stroke="#92400e" strokeWidth="1.6" />
            <line x1="111" y1="26" x2="111" y2="38" stroke="#1e293b" strokeWidth="2.2" />
            {/* Smiling green frog */}
            <circle cx="48" cy="60" r="8" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            <circle cx="72" cy="60" r="8" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            <circle cx="48" cy="59" r="4" fill="#fff" />
            <circle cx="72" cy="59" r="4" fill="#fff" />
            <circle cx="49" cy="59" r="2" fill="#0f172a" />
            <circle cx="73" cy="59" r="2" fill="#0f172a" />
            <ellipse cx="60" cy="76" rx="24" ry="17" fill="#4ade80" stroke="#15803d" strokeWidth="2.2" />
            <circle cx="43" cy="77" r="4.5" fill="#fbcfe8" opacity="0.9" />
            <circle cx="77" cy="77" r="4.5" fill="#fbcfe8" opacity="0.9" />
            <path d="M50 75 Q60 82 70 75" stroke="#14532d" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {/* Sparkle burst */}
            <polygon points={renderStarPoints(132, 24, 6.5, 2.8)} fill="#fde047" />
          </>
        );

      case 'peeklens':
        return (
          <>
            <defs>
              <linearGradient id="gt-peeklens-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ede9fe" />
                <stop offset="100%" stopColor="#bae6fd" />
              </linearGradient>
              <radialGradient id="gt-peeklens-xray" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.98" />
                <stop offset="68%" stopColor="#38bdf8" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.88" />
              </radialGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-peeklens-bg)" />
            {/* Closed gift boxes left & top-right */}
            <g transform="translate(18 42)">
              <rect width="34" height="32" rx="5" fill="#fb7185" stroke="#be1239" strokeWidth="2" />
              <rect x="13" y="0" width="8" height="32" fill="#fde047" />
              <rect x="0" y="12" width="34" height="7" fill="#fde047" />
            </g>
            <g transform="translate(114 54)">
              <rect width="30" height="28" rx="5" fill="#34d399" stroke="#047857" strokeWidth="2" />
              <rect x="12" y="0" width="6" height="28" fill="#fef08a" />
              <rect x="0" y="11" width="30" height="6" fill="#fef08a" />
            </g>
            {/* Magnifying glass handle */}
            <line x1="106" y1="68" x2="128" y2="90" stroke="#7c3aed" strokeWidth="10" strokeLinecap="round" />
            <line x1="106" y1="68" x2="128" y2="90" stroke="#a78bfa" strokeWidth="5" strokeLinecap="round" />
            {/* Glowing X-ray lens */}
            <circle cx="84" cy="46" r="30" fill="url(#gt-peeklens-xray)" stroke="#fde047" strokeWidth="4.5" />
            <circle cx="84" cy="46" r="33" fill="none" stroke="#7c3aed" strokeWidth="2.5" />
            {/* Cute hidden bunny peeking inside the X-ray lens */}
            <ellipse cx="76" cy="30" rx="5" ry="12" fill="#fff" stroke="#6366f1" strokeWidth="1.6" />
            <ellipse cx="92" cy="30" rx="5" ry="12" fill="#fff" stroke="#6366f1" strokeWidth="1.6" />
            <circle cx="84" cy="49" r="16" fill="#fff" stroke="#6366f1" strokeWidth="1.8" />
            <circle cx="78" cy="47" r="2.4" fill="#1e293b" />
            <circle cx="90" cy="47" r="2.4" fill="#1e293b" />
            <path d="M79 54 Q84 58 89 54" stroke="#ec4899" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Twinkling stars */}
            <polygon points={renderStarPoints(34, 22, 6, 2.5)} fill="#fbbf24" />
            <polygon points={renderStarPoints(134, 22, 7, 3)} fill="#f472b6" />
          </>
        );

      case 'careerplay':
        return (
          <>
            <defs>
              <linearGradient id="gt-careerplay-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="52%" stopColor="#fb7185" />
                <stop offset="100%" stopColor="#fbbf24" />
              </linearGradient>
              <radialGradient id="gt-careerplay-glow" cx="50%" cy="48%" r="50%">
                <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#fef9c3" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-careerplay-bg)" />
            <circle cx="80" cy="52" r="44" fill="url(#gt-careerplay-glow)" />
            {/* Hero stars */}
            <polygon points={renderStarPoints(24, 22, 7, 3)} fill="#fef08a" />
            <polygon points={renderStarPoints(138, 22, 8, 3.5)} fill="#fde047" />
            {/* Left crisp stethoscope icon */}
            <g transform="translate(22 50)">
              <path d="M4 4 V16 A10 10 0 0 0 24 16 V4" stroke="#0f766e" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M14 26 V32 A6 6 0 0 0 26 32" stroke="#14b8a6" strokeWidth="3.5" fill="none" strokeLinecap="round" />
              <circle cx="28" cy="30" r="5" fill="#e2e8f0" stroke="#0f766e" strokeWidth="2" />
            </g>
            {/* Right police gold badge + mini rocket spark */}
            <g transform="translate(128 60)">
              <polygon points={renderStarPoints(0, 0, 14, 6.5, 6)} fill="#facc15" stroke="#b45309" strokeWidth="2" />
              <circle cx="0" cy="0" r="4.5" fill="#38bdf8" stroke="#fff" strokeWidth="1.2" />
            </g>
            {/* Smiling hero child face */}
            <circle cx="80" cy="60" r="24" fill="#fde68a" stroke="#fff" strokeWidth="2.5" />
            <circle cx="72" cy="57" r="2.8" fill="#1e293b" />
            <circle cx="88" cy="57" r="2.8" fill="#1e293b" />
            <ellipse cx="66" cy="64" rx="4" ry="2.6" fill="#fda4af" opacity="0.85" />
            <ellipse cx="94" cy="64" rx="4" ry="2.6" fill="#fda4af" opacity="0.85" />
            <path d="M71 66 Q80 76 89 66" stroke="#be1239" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            {/* Bright red firefighter helmet with gold shield */}
            <path d="M52 46 Q52 16 80 16 Q108 16 108 46 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
            <ellipse cx="80" cy="46" rx="34" ry="7" fill="#dc2626" stroke="#991b1b" strokeWidth="2" />
            <rect x="74" y="10" width="12" height="10" rx="3" fill="#b91c1c" />
            <polygon points="80,22 89,28 86,40 74,40 71,28" fill="#facc15" stroke="#b45309" strokeWidth="1.6" />
          </>
        );

      case 'voiceecho':
        return (
          <>
            <defs>
              <linearGradient id="gt-voiceecho-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6ee7b7" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-voiceecho-bg)" />
            {/* Sound wave arcs */}
            <path d="M104 34 Q118 50 104 66" stroke="#fef08a" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M116 24 Q136 50 116 76" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.9" />
            {/* Cute parrot body */}
            <ellipse cx="66" cy="58" rx="22" ry="28" fill="#10b981" stroke="#065f46" strokeWidth="2.5" />
            <ellipse cx="60" cy="64" rx="11" ry="18" fill="#34d399" />
            {/* Wing */}
            <path d="M44 50 Q30 62 46 78 Q56 68 54 52 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2" />
            {/* Head crest */}
            <path d="M58 28 Q54 14 66 20 Q72 10 76 24 Z" fill="#ef4444" />
            {/* Eye & beak */}
            <circle cx="72" cy="44" r="6" fill="#fff" />
            <circle cx="74" cy="44" r="3" fill="#0f172a" />
            <path d="M84 44 Q98 48 90 60 Q82 56 82 48 Z" fill="#facc15" stroke="#b45309" strokeWidth="2" />
            {/* Musical note */}
            <text x="128" y="34" fill="#fef08a" fontSize="22" fontWeight="900">♪</text>
          </>
        );

      case 'icecream':
        return (
          <>
            <defs>
              <linearGradient id="gt-icecream-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fbcfe8" />
                <stop offset="55%" stopColor="#fef3c7" />
                <stop offset="100%" stopColor="#bae6fd" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-icecream-bg)" />
            {/* Counter plate */}
            <ellipse cx="80" cy="90" rx="54" ry="8" fill="#fde68a" stroke="#f59e0b" strokeWidth="2" />
            {/* Waffle cone */}
            <polygon points="62,56 98,56 80,92" fill="#f59e0b" stroke="#b45309" strokeWidth="2.5" strokeLinejoin="round" />
            <line x1="68" y1="67" x2="92" y2="67" stroke="#fef3c7" strokeWidth="2" opacity="0.7" />
            <line x1="73" y1="78" x2="87" y2="78" stroke="#fef3c7" strokeWidth="2" opacity="0.7" />
            {/* Bottom mint scoop */}
            <circle cx="80" cy="48" r="19" fill="#86efac" stroke="#16a34a" strokeWidth="2.2" />
            {/* Top strawberry scoop */}
            <circle cx="80" cy="27" r="16" fill="#fb7185" stroke="#be123c" strokeWidth="2.2" />
            {/* Cherry */}
            <circle cx="80" cy="11" r="6" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
            <path d="M80 6 Q88 2 94 7" stroke="#15803d" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Rainbow sprinkles & sparkles */}
            <rect x="72" y="22" width="6" height="2.6" rx="1.3" fill="#fde047" transform="rotate(20 72 22)" />
            <rect x="86" y="28" width="6" height="2.6" rx="1.3" fill="#38bdf8" transform="rotate(-20 86 28)" />
            <polygon points={renderStarPoints(34, 34, 7, 3)} fill="#facc15" />
            <polygon points={renderStarPoints(126, 30, 8, 3.5)} fill="#f472b6" />
          </>
        );

      case 'rhythmband':
        return (
          <>
            <defs>
              <linearGradient id="gt-rhythmband-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#fda4af" />
                <stop offset="100%" stopColor="#c4b5fd" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-rhythmband-bg)" />
            {/* Colorful stage pads */}
            <rect x="18" y="34" width="38" height="46" rx="12" fill="#f43f5e" stroke="#fff" strokeWidth="2.5" />
            <rect x="61" y="28" width="38" height="52" rx="12" fill="#facc15" stroke="#fff" strokeWidth="2.5" />
            <rect x="104" y="34" width="38" height="46" rx="12" fill="#38bdf8" stroke="#fff" strokeWidth="2.5" />
            {/* Drum center */}
            <ellipse cx="80" cy="54" rx="15" ry="9" fill="#fff" stroke="#b45309" strokeWidth="2.5" />
            <line x1="68" y1="40" x2="77" y2="52" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="92" y1="40" x2="83" y2="52" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
            {/* Mini piano keys on left */}
            <rect x="26" y="48" width="22" height="20" rx="3" fill="#fff" />
            <rect x="31" y="48" width="4" height="11" fill="#1e293b" />
            <rect x="39" y="48" width="4" height="11" fill="#1e293b" />
            {/* Bell on right */}
            <circle cx="123" cy="57" r="10" fill="#fde047" stroke="#0369a1" strokeWidth="2" />
            {/* Floating music notes */}
            <text x="26" y="24" fill="#be1239" fontSize="20" fontWeight="900">♪</text>
            <text x="122" y="24" fill="#4f46e5" fontSize="22" fontWeight="900">♫</text>
          </>
        );

      case 'tidyup':
        return (
          <>
            <defs>
              <linearGradient id="gt-tidyup-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="100%" stopColor="#a7f3d0" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-tidyup-bg)" />
            {/* Toy box */}
            <rect x="38" y="44" width="84" height="44" rx="10" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
            <rect x="34" y="38" width="92" height="12" rx="6" fill="#fbbf24" stroke="#b45309" strokeWidth="2.5" />
            <rect x="66" y="58" width="28" height="12" rx="5" fill="#fef3c7" />
            {/* Cute items neatly landing in the box */}
            <rect x="48" y="20" width="20" height="22" rx="4" fill="#38bdf8" stroke="#0369a1" strokeWidth="2" />
            <circle cx="84" cy="24" r="12" fill="#fb7185" stroke="#be123c" strokeWidth="2" />
            <circle cx="75" cy="14" r="5" fill="#fb7185" />
            <circle cx="93" cy="14" r="5" fill="#fb7185" />
            <polygon points="108,42 98,22 118,22" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
            {/* Sparkles */}
            <polygon points={renderStarPoints(24, 30, 7, 3)} fill="#facc15" />
            <polygon points={renderStarPoints(136, 26, 7, 3)} fill="#34d399" />
          </>
        );

      case 'headboop':
        return (
          <>
            <defs>
              <linearGradient id="gt-headboop-bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#818cf8" />
                <stop offset="52%" stopColor="#f472b6" />
                <stop offset="100%" stopColor="#fde047" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-headboop-bg)" />
            {/* Floating balloons above */}
            <ellipse cx="44" cy="28" rx="15" ry="18" fill="#38bdf8" stroke="#fff" strokeWidth="2.5" />
            <ellipse cx="84" cy="22" rx="16" ry="19" fill="#fb7185" stroke="#fff" strokeWidth="2.5" />
            <ellipse cx="122" cy="30" rx="14" ry="17" fill="#4ade80" stroke="#fff" strokeWidth="2.5" />
            {/* Happy kid head with glowing headband bumper */}
            <circle cx="80" cy="70" r="24" fill="#fde68a" stroke="#fff" strokeWidth="2.5" />
            <path d="M56 64 A26 26 0 0 1 104 64" fill="none" stroke="#facc15" strokeWidth="7" strokeLinecap="round" />
            <circle cx="72" cy="68" r="2.8" fill="#1e293b" />
            <circle cx="88" cy="68" r="2.8" fill="#1e293b" />
            <path d="M72 78 Q80 86 88 78" stroke="#be1239" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Boop impact stars */}
            <polygon points={renderStarPoints(80, 44, 8, 3.5)} fill="#fef08a" />
          </>
        );

      case 'weatherdress':
        return (
          <>
            <defs>
              <linearGradient id="gt-weatherdress-bg" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#e0e7ff" />
              </linearGradient>
            </defs>
            <rect width="160" height="100" fill="url(#gt-weatherdress-bg)" />
            {/* Sun left */}
            <circle cx="38" cy="28" r="14" fill="#facc15" stroke="#f59e0b" strokeWidth="2" />
            {/* Cloud & rain right */}
            <path d="M104 34 Q104 20 118 20 Q126 12 138 22 Q148 24 146 36 Z" fill="#fff" stroke="#94a3b8" strokeWidth="2" />
            <line x1="116" y1="40" x2="112" y2="50" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="130" y1="40" x2="126" y2="50" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />
            {/* Cute raincoat / scarf outfit center */}
            <path d="M62 48 L72 40 H88 L98 48 L108 62 L98 68 L94 60 V88 H66 V60 L62 68 L52 62 Z" fill="#fb7185" stroke="#be123c" strokeWidth="2.5" strokeLinejoin="round" />
            <rect x="68" y="42" width="24" height="10" rx="5" fill="#facc15" stroke="#b45309" strokeWidth="1.8" />
            <circle cx="80" cy="64" r="3.5" fill="#fef08a" />
            <circle cx="80" cy="76" r="3.5" fill="#fef08a" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 160 100"
      role="img"
      aria-hidden="true"
      data-testid={`game-thumb-${gameId}`}
      data-thumb-theme={decorateThemeId ?? ''}
      className={className}
    >
      {renderScene()}
    </svg>
  );
};
