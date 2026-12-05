import React from 'react';
import { MascotId } from '../storage/progressStore';
import { Language } from '../i18n/translations';

export type MascotMood = 'idle' | 'happy' | 'cheer' | 'encourage';

interface MascotProps {
  id: MascotId;
  mood?: MascotMood;
  size?: number;
  className?: string;
}

export const MASCOT_META: Record<
  MascotId,
  { name: Record<Language, string>; bg: string; ring: string; voiceId: 'mascot_finny' | 'mascot_mimi' | 'mascot_pip' }
> = {
  finny: {
    name: { yue: '小鯊魚芬尼', en: 'Finny Shark' },
    bg: 'from-sky-300 to-blue-400',
    ring: 'ring-sky-400',
    voiceId: 'mascot_finny',
  },
  mimi: {
    name: { yue: '米米兔', en: 'Mimi Bunny' },
    bg: 'from-purple-300 to-fuchsia-400',
    ring: 'ring-purple-400',
    voiceId: 'mascot_mimi',
  },
  pip: {
    name: { yue: '星星狐皮皮', en: 'Pip Fox' },
    bg: 'from-pink-300 to-rose-400',
    ring: 'ring-pink-400',
    voiceId: 'mascot_pip',
  },
};

export const MascotSvg: React.FC<MascotProps> = ({
  id,
  mood = 'idle',
  size = 110,
  className = '',
}) => {
  const animClass =
    mood === 'cheer'
      ? 'animate-cheer'
      : mood === 'encourage'
        ? 'animate-wiggle'
        : 'animate-float-slow';

  if (id === 'finny') {
    // Original friendly baby shark buddy (ocean blue with big happy smile & tiny crown)
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        className={`${animClass} ${className}`}
        aria-label="Finny the baby shark"
      >
        {/* Top dorsal fin */}
        <path d="M58 26 Q72 4 86 28 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" strokeLinejoin="round" />
        {/* Side fins */}
        <path d="M22 76 Q6 86 24 98 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" strokeLinejoin="round" />
        <path d="M118 76 Q134 86 116 98 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" strokeLinejoin="round" />
        {/* Round body */}
        <ellipse cx="70" cy="76" rx="48" ry="44" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" />
        {/* Cute cream belly */}
        <ellipse cx="70" cy="92" rx="34" ry="26" fill="#f0f9ff" />
        {/* Tiny golden star badge on head */}
        <path d="M70 28 l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#facc15" stroke="#eab308" strokeWidth="2" />
        {/* Eyes */}
        {mood === 'happy' || mood === 'cheer' ? (
          <>
            <path d="M44 68 Q51 60 58 68" fill="none" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
            <path d="M82 68 Q89 60 96 68" fill="none" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="51" cy="66" r="7" fill="#0f172a" />
            <circle cx="53.5" cy="63.5" r="2.5" fill="#ffffff" />
            <circle cx="89" cy="66" r="7" fill="#0f172a" />
            <circle cx="91.5" cy="63.5" r="2.5" fill="#ffffff" />
          </>
        )}
        {/* Rosy cheeks */}
        <ellipse cx="38" cy="78" rx="7" ry="4.5" fill="#fb7185" opacity="0.55" />
        <ellipse cx="102" cy="78" rx="7" ry="4.5" fill="#fb7185" opacity="0.55" />
        {/* Big smiling mouth with cute tiny rounded teeth */}
        <path d="M52 84 Q70 102 88 84 Z" fill="#fb7185" stroke="#0f172a" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M62 85 l4 6 4-6 M72 85 l4 6 4-6" fill="#ffffff" />
      </svg>
    );
  }

  if (id === 'mimi') {
    // Original cheeky pastel-purple bunny with a cute jester/bow hood
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        className={`${animClass} ${className}`}
        aria-label="Mimi the pastel bunny"
      >
        {/* Bunny ears with pastel hood tips */}
        <path d="M44 52 Q26 12 46 14 Q60 16 60 48 Z" fill="#a855f7" stroke="#6b21a8" strokeWidth="4" strokeLinejoin="round" />
        <path d="M96 52 Q114 12 94 14 Q80 16 80 48 Z" fill="#a855f7" stroke="#6b21a8" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="38" cy="18" r="6" fill="#f472b6" stroke="#be185d" strokeWidth="2.5" />
        <circle cx="102" cy="18" r="6" fill="#f472b6" stroke="#be185d" strokeWidth="2.5" />
        {/* Hood outer */}
        <ellipse cx="70" cy="80" rx="46" ry="42" fill="#a855f7" stroke="#6b21a8" strokeWidth="4" />
        {/* White face */}
        <ellipse cx="70" cy="86" rx="35" ry="30" fill="#ffffff" />
        {/* Cute pink heart emblem on forehead */}
        <path
          d="M70 57 c-3-5-10-4-10 2 c0 5 10 10 10 10 s10-5 10-10 c0-6-7-7-10-2z"
          fill="#f472b6"
          stroke="#db2777"
          strokeWidth="2"
        />
        {/* Eyes */}
        {mood === 'happy' || mood === 'cheer' ? (
          <>
            <path d="M47 82 Q54 74 61 82" fill="none" stroke="#1e1b4b" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M79 82 Q86 74 93 82" fill="none" stroke="#1e1b4b" strokeWidth="4.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="54" cy="82" r="6.5" fill="#1e1b4b" />
            <circle cx="56" cy="79.5" r="2.2" fill="#ffffff" />
            <circle cx="86" cy="82" r="6.5" fill="#1e1b4b" />
            <circle cx="88" cy="79.5" r="2.2" fill="#ffffff" />
          </>
        )}
        {/* Cute pink nose & smile */}
        <ellipse cx="70" cy="91" rx="4.5" ry="3" fill="#f472b6" />
        <path d="M62 96 Q70 104 78 96" fill="none" stroke="#1e1b4b" strokeWidth="3.5" strokeLinecap="round" />
        {/* Cheeks */}
        <ellipse cx="43" cy="92" rx="6.5" ry="4" fill="#f9a8d4" opacity="0.7" />
        <ellipse cx="97" cy="92" rx="6.5" ry="4" fill="#f9a8d4" opacity="0.7" />
      </svg>
    );
  }

  // Pip: Original playful coral-pink star fox with a little golden crown
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      className={`${animClass} ${className}`}
      aria-label="Pip the star fox"
    >
      {/* Fox ears */}
      <path d="M30 62 L24 22 L58 44 Z" fill="#fb7185" stroke="#be123c" strokeWidth="4" strokeLinejoin="round" />
      <path d="M34 52 L31 32 L49 45 Z" fill="#ffe4e6" />
      <path d="M110 62 L116 22 L82 44 Z" fill="#fb7185" stroke="#be123c" strokeWidth="4" strokeLinejoin="round" />
      <path d="M106 52 L109 32 L91 45 Z" fill="#ffe4e6" />
      {/* Tiny golden crown */}
      <path d="M54 38 L58 20 L70 30 L82 20 L86 38 Z" fill="#facc15" stroke="#ca8a04" strokeWidth="3.5" strokeLinejoin="round" />
      {/* Head */}
      <ellipse cx="70" cy="80" rx="46" ry="40" fill="#fb7185" stroke="#be123c" strokeWidth="4" />
      {/* Cream cheeks/muzzle */}
      <path d="M28 84 Q48 74 70 90 Q92 74 112 84 Q108 116 70 118 Q32 116 28 84 Z" fill="#fff1f2" />
      {/* Eyes */}
      {mood === 'happy' || mood === 'cheer' ? (
        <>
          <path d="M46 74 Q53 66 60 74" fill="none" stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M80 74 Q87 66 94 74" fill="none" stroke="#1e293b" strokeWidth="4.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="53" cy="74" r="6.5" fill="#1e293b" />
          <circle cx="55.5" cy="71.5" r="2.3" fill="#ffffff" />
          <circle cx="87" cy="74" r="6.5" fill="#1e293b" />
          <circle cx="89.5" cy="71.5" r="2.3" fill="#ffffff" />
        </>
      )}
      {/* Cute nose & smile */}
      <ellipse cx="70" cy="86" rx="5.5" ry="4" fill="#1e293b" />
      <path d="M60 95 Q70 105 80 95" fill="none" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
      {/* Cheeks */}
      <ellipse cx="42" cy="88" rx="6.5" ry="4" fill="#fda4af" opacity="0.7" />
      <ellipse cx="98" cy="88" rx="6.5" ry="4" fill="#fda4af" opacity="0.7" />
    </svg>
  );
};
