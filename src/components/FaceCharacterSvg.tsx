import React from 'react';
import { MascotId } from '../storage/progressStore';
import { FaceExpressionId } from '../vision/faceMatcher';

interface FaceCharacterSvgProps {
  mascot: MascotId;
  expression: FaceExpressionId;
  celebrating?: boolean;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

const FACE_COLORS: Record<
  MascotId,
  { main: string; stroke: string; belly: string; accent: string }
> = {
  finny: { main: '#38bdf8', stroke: '#0284c7', belly: '#f0f9ff', accent: '#facc15' },
  mimi: { main: '#a855f7', stroke: '#6b21a8', belly: '#ffffff', accent: '#f472b6' },
  pip: { main: '#fb7185', stroke: '#be123c', belly: '#fff1f2', accent: '#facc15' },
};

export const FaceCharacterSvg: React.FC<FaceCharacterSvgProps> = ({
  mascot,
  expression,
  celebrating = false,
  size,
  className = '',
  style,
}) => {
  const c = FACE_COLORS[mascot];
  const tiltTransform = expression === 'head_tilt' ? 'rotate(-17 110 115)' : undefined;

  const browOffset = expression === 'eyebrows_up' ? -11 : 0;

  const renderEarsAndCrown = () => {
    if (mascot === 'finny') {
      return (
        <g>
          <path
            d="M92 42 Q110 10 128 42 Z"
            fill={c.main}
            stroke={c.stroke}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M28 112 Q8 124 30 140 Z"
            fill={c.main}
            stroke={c.stroke}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M192 112 Q212 124 190 140 Z"
            fill={c.main}
            stroke={c.stroke}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (mascot === 'mimi') {
      return (
        <g>
          <path
            d="M72 64 Q48 10 78 14 Q98 18 96 58 Z"
            fill={c.main}
            stroke={c.stroke}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M148 64 Q172 10 142 14 Q122 18 124 58 Z"
            fill={c.main}
            stroke={c.stroke}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="66" cy="20" r="8" fill={c.accent} stroke="#be185d" strokeWidth="3" />
          <circle cx="154" cy="20" r="8" fill={c.accent} stroke="#be185d" strokeWidth="3" />
        </g>
      );
    }

    return (
      <g>
        <path
          d="M52 74 L42 22 L88 52 Z"
          fill={c.main}
          stroke={c.stroke}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path d="M58 64 L52 34 L78 52 Z" fill="#ffe4e6" />
        <path
          d="M168 74 L178 22 L132 52 Z"
          fill={c.main}
          stroke={c.stroke}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path d="M162 64 L168 34 L142 52 Z" fill="#ffe4e6" />
        <path
          d="M88 46 L94 24 L110 38 L126 24 L132 46 Z"
          fill="#facc15"
          stroke="#ca8a04"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </g>
    );
  };

  const renderEyes = () => {
    if (expression === 'peekaboo_blink') {
      return (
        <>
          <path
            d="M66 106 Q80 116 94 106"
            fill="none"
            stroke="#0f172a"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M126 106 Q140 116 154 106"
            fill="none"
            stroke="#0f172a"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </>
      );
    }

    if (expression === 'smile' || celebrating) {
      return (
        <>
          <path
            d="M66 106 Q80 92 94 106"
            fill="none"
            stroke="#0f172a"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M126 106 Q140 92 154 106"
            fill="none"
            stroke="#0f172a"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </>
      );
    }

    const r = expression === 'eyebrows_up' || expression === 'surprise' ? 11 : 9;
    return (
      <>
        <circle cx="80" cy="104" r={r} fill="#0f172a" />
        <circle cx="83" cy="100" r="3.2" fill="#ffffff" />
        <circle cx="140" cy="104" r={r} fill="#0f172a" />
        <circle cx="143" cy="100" r="3.2" fill="#ffffff" />
      </>
    );
  };

  const renderMouth = () => {
    if (expression === 'surprise') {
      return (
        <ellipse
          cx="110"
          cy="144"
          rx="16"
          ry="20"
          fill="#fb7185"
          stroke="#0f172a"
          strokeWidth="4.5"
        />
      );
    }

    if (expression === 'pucker') {
      return (
        <g>
          {/* Puffed rosy cheeks */}
          <circle cx="56" cy="132" r="16" fill="#fda4af" stroke="#f43f5e" strokeWidth="3" />
          <circle cx="164" cy="132" r="16" fill="#fda4af" stroke="#f43f5e" strokeWidth="3" />
          {/* Little fish kissy mouth */}
          <path
            d="M100 138 Q110 130 120 138 Q110 152 100 138 Z"
            fill="#f43f5e"
            stroke="#0f172a"
            strokeWidth="3.5"
          />
        </g>
      );
    }

    if (expression === 'smile' || celebrating) {
      return (
        <g>
          <path
            d="M78 134 Q110 168 142 134 Z"
            fill="#fb7185"
            stroke="#0f172a"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M96 135 l6 8 6-8 M112 135 l6 8 6-8" fill="#ffffff" />
        </g>
      );
    }

    return (
      <path
        d="M90 138 Q110 154 130 138"
        fill="none"
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinecap="round"
      />
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 220 220"
      style={style}
      className={`${celebrating ? 'animate-cheer' : 'animate-float-slow'} ${className}`}
      aria-label={`Face expression: ${expression}`}
    >
      <circle
        cx="110"
        cy="115"
        r="96"
        fill={celebrating ? '#dcfce7' : '#fef3c7'}
        opacity="0.7"
      />

      <g transform={tiltTransform}>
        {renderEarsAndCrown()}

        {/* Head */}
        <ellipse
          cx="110"
          cy="118"
          rx="74"
          ry="68"
          fill={c.main}
          stroke={c.stroke}
          strokeWidth="5"
        />

        {/* Pale face mask */}
        <ellipse cx="110" cy="134" rx="54" ry="44" fill={c.belly} />

        {/* Expressive eyebrows */}
        <path
          d={`M64 ${84 + browOffset} Q80 ${74 + browOffset} 96 ${84 + browOffset}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d={`M124 ${84 + browOffset} Q140 ${74 + browOffset} 156 ${84 + browOffset}`}
          fill="none"
          stroke="#0f172a"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {renderEyes()}

        {/* Cheeks */}
        {expression !== 'pucker' && (
          <>
            <ellipse cx="58" cy="126" rx="11" ry="6.5" fill="#fb7185" opacity="0.55" />
            <ellipse cx="162" cy="126" rx="11" ry="6.5" fill="#fb7185" opacity="0.55" />
          </>
        )}

        {renderMouth()}

        {/* Extra tilt arrows cue */}
        {expression === 'head_tilt' && (
          <path
            d="M180 56 Q198 74 192 98"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="5"
            strokeLinecap="round"
            markerEnd="url(#tiltArrow)"
          />
        )}
      </g>
    </svg>
  );
};
