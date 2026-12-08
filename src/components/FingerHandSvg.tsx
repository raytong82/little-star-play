import React from 'react';

interface FingerHandSvgProps {
  count: 1 | 2 | 3 | 4 | 5;
  celebrating?: boolean;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

const BADGE_COLORS = ['#f97316', '#ec4899', '#10b981', '#8b5cf6', '#0ea5e9'];

export const FingerHandSvg: React.FC<FingerHandSvgProps> = ({
  count,
  celebrating = false,
  size,
  className = '',
  style,
}) => {
  const showIndex = count >= 1;
  const showMiddle = count >= 2;
  const showRing = count >= 3;
  const showPinky = count >= 4;
  const showThumb = count >= 5;

  const activeNumbers: { x: number; y: number; num: number }[] = [];
  if (showIndex) activeNumbers.push({ x: 86, y: 24, num: 1 });
  if (showMiddle) activeNumbers.push({ x: 112, y: 18, num: 2 });
  if (showRing) activeNumbers.push({ x: 138, y: 26, num: 3 });
  if (showPinky) activeNumbers.push({ x: 162, y: 48, num: 4 });
  if (showThumb) activeNumbers.push({ x: 32, y: 92, num: 5 });

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 210 210"
      style={style}
      className={`${celebrating ? 'animate-cheer' : 'animate-float-slow'} ${className}`}
      aria-label={`${count} fingers`}
    >
      {/* Soft warm halo */}
      <circle
        cx="105"
        cy="112"
        r="88"
        fill={celebrating ? '#bbf7d0' : '#fef3c7'}
        opacity="0.7"
      />

      {/* Index finger */}
      {showIndex ? (
        <rect
          x="75"
          y="22"
          width="22"
          height="78"
          rx="11"
          fill="#fed7aa"
          stroke="#c2410c"
          strokeWidth="4"
        />
      ) : (
        <rect
          x="74"
          y="78"
          width="24"
          height="28"
          rx="12"
          fill="#fdba74"
          stroke="#c2410c"
          strokeWidth="4"
        />
      )}

      {/* Middle finger */}
      {showMiddle ? (
        <rect
          x="101"
          y="16"
          width="22"
          height="84"
          rx="11"
          fill="#fed7aa"
          stroke="#c2410c"
          strokeWidth="4"
        />
      ) : (
        <rect
          x="100"
          y="76"
          width="24"
          height="30"
          rx="12"
          fill="#fdba74"
          stroke="#c2410c"
          strokeWidth="4"
        />
      )}

      {/* Ring finger */}
      {showRing ? (
        <rect
          x="127"
          y="24"
          width="22"
          height="76"
          rx="11"
          fill="#fed7aa"
          stroke="#c2410c"
          strokeWidth="4"
        />
      ) : (
        <rect
          x="126"
          y="78"
          width="24"
          height="28"
          rx="12"
          fill="#fdba74"
          stroke="#c2410c"
          strokeWidth="4"
        />
      )}

      {/* Pinky finger */}
      {showPinky ? (
        <rect
          x="151"
          y="46"
          width="20"
          height="62"
          rx="10"
          fill="#fed7aa"
          stroke="#c2410c"
          strokeWidth="4"
        />
      ) : (
        <rect
          x="150"
          y="82"
          width="22"
          height="26"
          rx="11"
          fill="#fdba74"
          stroke="#c2410c"
          strokeWidth="4"
        />
      )}

      {/* Palm */}
      <rect
        x="68"
        y="90"
        width="104"
        height="78"
        rx="36"
        fill="#fed7aa"
        stroke="#c2410c"
        strokeWidth="4"
      />

      {/* Wrist cuff */}
      <rect
        x="86"
        y="162"
        width="68"
        height="24"
        rx="10"
        fill="#38bdf8"
        stroke="#0284c7"
        strokeWidth="4"
      />

      {/* Thumb (extended out vs curled across palm) */}
      {showThumb ? (
        <g transform="rotate(-38 56 116)">
          <rect
            x="24"
            y="102"
            width="52"
            height="22"
            rx="11"
            fill="#fed7aa"
            stroke="#c2410c"
            strokeWidth="4"
          />
        </g>
      ) : (
        <rect
          x="64"
          y="112"
          width="48"
          height="24"
          rx="12"
          fill="#fdba74"
          stroke="#c2410c"
          strokeWidth="4"
        />
      )}

      {/* Cute smiley face on palm */}
      <circle cx="105" cy="134" r="4.5" fill="#7c2d12" />
      <circle cx="135" cy="134" r="4.5" fill="#7c2d12" />
      <path
        d="M111 146 Q120 155 129 146"
        fill="none"
        stroke="#7c2d12"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <ellipse cx="96" cy="142" rx="5.5" ry="3.5" fill="#fb7185" opacity="0.5" />
      <ellipse cx="144" cy="142" rx="5.5" ry="3.5" fill="#fb7185" opacity="0.5" />

      {/* Numbered finger badges */}
      {activeNumbers.map((item) => {
        const bg = BADGE_COLORS[(item.num - 1) % BADGE_COLORS.length];
        return (
          <g key={item.num}>
            <circle
              cx={item.x}
              cy={item.y}
              r="14"
              fill={bg}
              stroke="#ffffff"
              strokeWidth="3"
            />
            <text
              x={item.x}
              y={item.y + 5}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="15"
              fontWeight="900"
            >
              {item.num}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
