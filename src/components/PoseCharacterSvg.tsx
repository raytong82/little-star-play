import React from 'react';
import { MascotId } from '../storage/progressStore';
import { PoseId } from '../vision/poseMatcher';

interface PoseCharacterSvgProps {
  mascot: MascotId;
  pose: PoseId;
  celebrating?: boolean;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

interface Palette {
  main: string;
  stroke: string;
  belly: string;
  accent: string;
  glove: string;
}

const PALETTES: Record<MascotId, Palette> = {
  finny: {
    main: '#38bdf8',
    stroke: '#0284c7',
    belly: '#f0f9ff',
    accent: '#facc15',
    glove: '#fef08a',
  },
  mimi: {
    main: '#a855f7',
    stroke: '#6b21a8',
    belly: '#faf5ff',
    accent: '#f472b6',
    glove: '#fbcfe8',
  },
  pip: {
    main: '#fb7185',
    stroke: '#be123c',
    belly: '#fff1f2',
    accent: '#facc15',
    glove: '#fde68a',
  },
};

interface LimbGeometry {
  leftArm: string;
  rightArm: string;
  leftHand: [number, number];
  rightHand: [number, number];
  frontArms?: boolean;
  hugOverlay?: boolean;
}

const POSE_ARMS: Record<PoseId, LimbGeometry> = {
  hands_up: {
    leftArm: 'M82 122 Q64 78 66 34',
    rightArm: 'M138 122 Q156 78 154 34',
    leftHand: [66, 32],
    rightHand: [154, 32],
  },
  airplane: {
    leftArm: 'M82 122 L22 120',
    rightArm: 'M138 122 L198 120',
    leftHand: [20, 120],
    rightHand: [200, 120],
  },
  hands_on_head: {
    leftArm: 'M82 122 Q40 94 74 44',
    rightArm: 'M138 122 Q180 94 146 44',
    leftHand: [76, 44],
    rightHand: [144, 44],
    frontArms: true,
  },
  wave_one_hand: {
    leftArm: 'M82 122 Q54 78 52 38',
    rightArm: 'M138 122 Q158 148 152 172',
    leftHand: [52, 36],
    rightHand: [152, 174],
  },
  strong_flex: {
    leftArm: 'M82 122 L44 116 L46 74',
    rightArm: 'M138 122 L176 116 L174 74',
    leftHand: [46, 72],
    rightHand: [174, 72],
  },
  big_hug: {
    leftArm: 'M82 122 Q104 146 134 134',
    rightArm: 'M138 122 Q116 146 86 134',
    leftHand: [134, 134],
    rightHand: [86, 134],
    frontArms: true,
    hugOverlay: true,
  },
};

export const PoseCharacterSvg: React.FC<PoseCharacterSvgProps> = ({
  mascot,
  pose,
  celebrating = false,
  size,
  className = '',
  style,
}) => {
  const p = PALETTES[mascot];
  const geom = POSE_ARMS[pose];

  const renderArms = () => (
    <g>
      <path
        d={geom.leftArm}
        fill="none"
        stroke={p.stroke}
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={geom.leftArm}
        fill="none"
        stroke={p.main}
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={geom.rightArm}
        fill="none"
        stroke={p.stroke}
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={geom.rightArm}
        fill="none"
        stroke={p.main}
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={geom.leftHand[0]}
        cy={geom.leftHand[1]}
        r="11"
        fill={p.glove}
        stroke={p.stroke}
        strokeWidth="3.5"
      />
      <circle
        cx={geom.rightHand[0]}
        cy={geom.rightHand[1]}
        r="11"
        fill={p.glove}
        stroke={p.stroke}
        strokeWidth="3.5"
      />
      {geom.hugOverlay && (
        <path
          d="M110 112 c-4-6-12-5-12 2 c0 6 12 13 12 13 s12-7 12-13 c0-7-8-8-12-2z"
          fill="#fb7185"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
      )}
    </g>
  );

  const renderHead = () => {
    if (mascot === 'finny') {
      return (
        <g>
          {/* Dorsal fin */}
          <path
            d="M100 36 Q110 14 120 36 Z"
            fill={p.main}
            stroke={p.stroke}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Head */}
          <ellipse cx="110" cy="68" rx="34" ry="30" fill={p.main} stroke={p.stroke} strokeWidth="4" />
          <ellipse cx="110" cy="79" rx="24" ry="18" fill={p.belly} />
          <path
            d="M110 38 l2.5 5 5.5 0.8-4 3.8 1 5.5-5-2.6-5 2.6 1-5.5-4-3.8 5.5-0.8z"
            fill="#facc15"
            stroke="#eab308"
            strokeWidth="1.5"
          />
        </g>
      );
    }

    if (mascot === 'mimi') {
      return (
        <g>
          {/* Bunny ears */}
          <path
            d="M90 48 Q78 14 94 16 Q104 18 103 44 Z"
            fill={p.main}
            stroke={p.stroke}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M130 48 Q142 14 126 16 Q116 18 117 44 Z"
            fill={p.main}
            stroke={p.stroke}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="88" cy="20" r="4.5" fill={p.accent} stroke="#be185d" strokeWidth="2" />
          <circle cx="132" cy="20" r="4.5" fill={p.accent} stroke="#be185d" strokeWidth="2" />
          {/* Head */}
          <ellipse cx="110" cy="68" rx="33" ry="30" fill={p.main} stroke={p.stroke} strokeWidth="4" />
          <ellipse cx="110" cy="73" rx="25" ry="22" fill="#ffffff" />
          <path
            d="M110 51 c-2-3.5-7-3-7 1.5 c0 3.5 7 7 7 7 s7-3.5 7-7 c0-4.5-5-5-7-1.5z"
            fill={p.accent}
          />
        </g>
      );
    }

    // Pip fox
    return (
      <g>
        <path
          d="M82 54 L76 22 L100 40 Z"
          fill={p.main}
          stroke={p.stroke}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path d="M85 48 L82 30 L95 41 Z" fill="#ffe4e6" />
        <path
          d="M138 54 L144 22 L120 40 Z"
          fill={p.main}
          stroke={p.stroke}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path d="M135 48 L138 30 L125 41 Z" fill="#ffe4e6" />
        <path
          d="M98 38 L101 25 L110 33 L119 25 L122 38 Z"
          fill="#facc15"
          stroke="#ca8a04"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <ellipse cx="110" cy="68" rx="34" ry="29" fill={p.main} stroke={p.stroke} strokeWidth="4" />
        <path d="M80 71 Q94 64 110 76 Q126 64 140 71 Q136 95 110 96 Q84 95 80 71 Z" fill="#fff1f2" />
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 220 220"
      style={style}
      className={`${celebrating ? 'animate-cheer' : 'animate-float-slow'} ${className}`}
      aria-label={`Pose: ${pose}`}
    >
      {/* Background stage circle */}
      <circle
        cx="110"
        cy="115"
        r="96"
        fill={celebrating ? '#dcfce7' : '#e0f2fe'}
        opacity="0.75"
      />
      {/* Shadow on ground */}
      <ellipse cx="110" cy="200" rx="46" ry="9" fill="#0f172a" opacity="0.1" />

      {/* Arms behind torso unless frontArms is set */}
      {!geom.frontArms && renderArms()}

      {/* Stubby legs & feet */}
      <rect x="86" y="162" width="18" height="32" rx="9" fill={p.main} stroke={p.stroke} strokeWidth="4" />
      <rect x="116" y="162" width="18" height="32" rx="9" fill={p.main} stroke={p.stroke} strokeWidth="4" />
      <ellipse cx="93" cy="193" rx="13" ry="7" fill={p.glove} stroke={p.stroke} strokeWidth="3.5" />
      <ellipse cx="127" cy="193" rx="13" ry="7" fill={p.glove} stroke={p.stroke} strokeWidth="3.5" />

      {/* Torso */}
      <rect x="78" y="96" width="64" height="72" rx="30" fill={p.main} stroke={p.stroke} strokeWidth="4" />
      <ellipse cx="110" cy="134" rx="22" ry="24" fill={p.belly} />

      {/* Head */}
      {renderHead()}

      {/* Face expression */}
      {celebrating ? (
        <>
          <path d="M93 64 Q98 58 103 64" fill="none" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M117 64 Q122 58 127 64" fill="none" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="97" cy="64" r="4.5" fill="#0f172a" />
          <circle cx="98.5" cy="62.5" r="1.5" fill="#ffffff" />
          <circle cx="123" cy="64" r="4.5" fill="#0f172a" />
          <circle cx="124.5" cy="62.5" r="1.5" fill="#ffffff" />
        </>
      )}
      <ellipse cx="87" cy="73" rx="5" ry="3" fill="#fb7185" opacity="0.55" />
      <ellipse cx="133" cy="73" rx="5" ry="3" fill="#fb7185" opacity="0.55" />
      <path d="M100 77 Q110 86 120 77" fill="none" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />

      {/* Arms in front when pose overlaps head/chest */}
      {geom.frontArms && renderArms()}
    </svg>
  );
};
