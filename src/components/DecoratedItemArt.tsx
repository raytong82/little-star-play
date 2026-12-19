import React from 'react';
import {
  DECORATE_THEME_BY_ID,
  DecoratePlacement,
  DecorateThemeId,
} from '../data/decorateThemes';

interface DecoratedSceneSvgProps {
  themeId: DecorateThemeId;
  placements: DecoratePlacement[];
  litUp?: boolean;
  interactiveSpots?: boolean;
  activePlayer?: 'pink' | 'yellow';
  hoveredSpotId?: string | null;
  jingleSpotId?: string | null;
  onSpotElRef?: (spotId: string, el: SVGGElement | null) => void;
  onTapEmptySpot?: (spotId: string) => void;
  onTapPlaced?: (spotId: string) => void;
  className?: string;
  transparentBg?: boolean;
}

const VIEW_W = 360;
const VIEW_H = 440;

const XMAS_LIGHTS = [
  { x: 145, y: 120, color: '#fde047' },
  { x: 185, y: 132, color: '#fb7185' },
  { x: 215, y: 124, color: '#38bdf8' },
  { x: 118, y: 205, color: '#f472b6' },
  { x: 158, y: 218, color: '#fde047' },
  { x: 202, y: 218, color: '#4ade80' },
  { x: 242, y: 206, color: '#fb923c' },
  { x: 96, y: 300, color: '#38bdf8' },
  { x: 142, y: 316, color: '#fde047' },
  { x: 190, y: 320, color: '#fb7185' },
  { x: 238, y: 312, color: '#fde047' },
  { x: 268, y: 298, color: '#c084fc' },
];

export const DecoratedSceneSvg: React.FC<DecoratedSceneSvgProps> = ({
  themeId,
  placements,
  litUp = false,
  interactiveSpots = false,
  activePlayer = 'pink',
  hoveredSpotId = null,
  jingleSpotId = null,
  onSpotElRef,
  onTapEmptySpot,
  onTapPlaced,
  className = '',
  transparentBg = false,
}) => {
  const theme = DECORATE_THEME_BY_ID[themeId];
  const placementMap = new Map<string, DecoratePlacement>();
  placements.forEach((p) => placementMap.set(p.spotId, p));

  const regularSpots = theme.spots.filter((s) => !s.isTopper);
  const allRegularFilled = regularSpots.every((s) => placementMap.has(s.id));

  const spotRingColor = activePlayer === 'pink' ? '#f472b6' : '#facc15';
  const spotFillColor =
    activePlayer === 'pink' ? 'rgba(252, 231, 243, 0.9)' : 'rgba(254, 249, 195, 0.92)';

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={`select-none ${className}`}
      role="img"
      aria-label={themeId}
    >
      <defs>
        <linearGradient id={`pineTop-${themeId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
        <linearGradient id={`pineMid-${themeId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16a34a" />
          <stop offset="100%" stopColor="#166534" />
        </linearGradient>
        <linearGradient id={`pineBot-${themeId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#15803d" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
        <radialGradient id="xmasGlow" cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor="rgba(254,240,138,0.45)" />
          <stop offset="100%" stopColor="rgba(254,240,138,0)" />
        </radialGradient>
        <linearGradient id="lanternBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#dc2626" />
          <stop offset="35%" stopColor="#ef4444" />
          <stop offset="65%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#b91c1c" />
        </linearGradient>
        <radialGradient id="lanternGlow" cx="50%" cy="52%" r="46%">
          <stop offset="0%" stopColor="rgba(253,224,71,0.65)" />
          <stop offset="100%" stopColor="rgba(253,224,71,0)" />
        </radialGradient>
      </defs>

      {themeId === 'xmas_tree' && (
        <g>
          {!transparentBg && (
            <>
              <rect x="0" y="0" width={VIEW_W} height={VIEW_H} rx="28" fill="#0f172a" />
              <circle cx="52" cy="48" r="2.6" fill="#fef08a" opacity="0.9" />
              <circle cx="305" cy="60" r="3" fill="#e0f2fe" opacity="0.85" />
              <circle cx="88" cy="96" r="2" fill="#ffffff" opacity="0.7" />
              <circle cx="282" cy="128" r="2.5" fill="#fef08a" opacity="0.8" />
              <circle cx="44" cy="186" r="3" fill="#ffffff" opacity="0.7" />
              <circle cx="322" cy="212" r="2.5" fill="#e0f2fe" opacity="0.75" />
              <circle cx="28" cy="276" r="2.2" fill="#fef08a" opacity="0.65" />
              <circle cx="332" cy="306" r="2.8" fill="#ffffff" opacity="0.75" />
            </>
          )}

          {litUp && <circle cx="180" cy="220" r="175" fill="url(#xmasGlow)" />}

          {/* Snow mound & red tree skirt */}
          <ellipse cx="180" cy="404" rx="145" ry="30" fill="#f8fafc" />
          <ellipse cx="180" cy="390" rx="74" ry="16" fill="#dc2626" />
          <ellipse cx="180" cy="390" rx="64" ry="11" fill="#ef4444" />

          {/* Wooden trunk */}
          <rect x="158" y="330" width="44" height="62" rx="8" fill="#78350f" />
          <rect x="164" y="334" width="12" height="54" rx="4" fill="#92400e" />

          {/* Bottom Pine Tier */}
          <polygon
            points="180,192 42,352 318,352"
            fill={`url(#pineBot-${themeId})`}
            stroke="#14532d"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M48 344 Q90 360 132 344 Q180 362 228 344 Q270 360 312 344"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.82"
          />

          {/* Middle Pine Tier */}
          <polygon
            points="180,126 70,264 290,264"
            fill={`url(#pineMid-${themeId})`}
            stroke="#14532d"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M78 256 Q128 272 180 256 Q232 272 282 256"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.82"
          />

          {/* Top Pine Tier */}
          <polygon
            points="180,58 106,176 254,176"
            fill={`url(#pineTop-${themeId})`}
            stroke="#166534"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M114 168 Q147 182 180 168 Q213 182 246 168"
            fill="none"
            stroke="#f0f9ff"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Warm Garland arcs */}
          <path
            d="M132 118 Q180 144 228 118"
            fill="none"
            stroke="#fde68a"
            strokeWidth="3.5"
            strokeDasharray="6 4"
            opacity={litUp ? 1 : 0.65}
          />
          <path
            d="M102 204 Q180 236 258 204"
            fill="none"
            stroke="#fde68a"
            strokeWidth="4"
            strokeDasharray="6 5"
            opacity={litUp ? 1 : 0.65}
          />
          <path
            d="M76 296 Q180 338 284 296"
            fill="none"
            stroke="#fde68a"
            strokeWidth="4.5"
            strokeDasharray="7 5"
            opacity={litUp ? 1 : 0.65}
          />

          {/* Fairy Light Bulbs */}
          {XMAS_LIGHTS.map((bulb, i) => (
            <g key={i}>
              {litUp && (
                <circle
                  cx={bulb.x}
                  cy={bulb.y}
                  r="11"
                  fill={bulb.color}
                  opacity="0.45"
                  className="animate-pulse"
                />
              )}
              <circle
                cx={bulb.x}
                cy={bulb.y}
                r={litUp ? 6 : 4.5}
                fill={bulb.color}
                stroke="#ffffff"
                strokeWidth={litUp ? 1.5 : 0.8}
                opacity={litUp ? 1 : 0.72}
              />
            </g>
          ))}

          {/* Decorative gifts under tree */}
          <g>
            <rect x="66" y="362" width="44" height="36" rx="6" fill="#ec4899" stroke="#be185d" strokeWidth="3" />
            <rect x="84" y="362" width="8" height="36" fill="#fde047" />
            <rect x="66" y="376" width="44" height="7" fill="#fde047" />
            <rect x="252" y="366" width="42" height="32" rx="6" fill="#facc15" stroke="#ca8a04" strokeWidth="3" />
            <rect x="269" y="366" width="8" height="32" fill="#ef4444" />
            <rect x="252" y="378" width="42" height="7" fill="#ef4444" />
          </g>
        </g>
      )}

      {themeId === 'birthday_cake' && (
        <g>
          {!transparentBg && (
            <>
              <rect x="0" y="0" width={VIEW_W} height={VIEW_H} rx="28" fill="#fff1f2" />
              <circle cx="56" cy="60" r="14" fill="#fbcfe8" opacity="0.7" />
              <circle cx="308" cy="72" r="18" fill="#fde68a" opacity="0.75" />
              <circle cx="66" cy="148" r="10" fill="#bae6fd" opacity="0.75" />
              <circle cx="298" cy="158" r="12" fill="#d8b4fe" opacity="0.65" />
            </>
          )}

          {litUp && <circle cx="180" cy="230" r="165" fill="url(#xmasGlow)" />}

          {/* Cake Stand */}
          <rect x="150" y="346" width="60" height="42" rx="10" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="4" />
          <ellipse cx="180" cy="390" rx="84" ry="18" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="4" />
          <ellipse cx="180" cy="342" rx="142" ry="22" fill="#ffffff" stroke="#cbd5e1" strokeWidth="4" />

          {/* Bottom Cake Tier */}
          <rect x="64" y="232" width="232" height="106" rx="22" fill="#fbcfe8" stroke="#db2777" strokeWidth="4" />
          <path
            d="M64 252 Q84 274 104 252 Q124 276 144 252 Q164 278 184 252 Q204 276 224 252 Q244 274 264 252 Q284 270 296 252 L296 232 L64 232 Z"
            fill="#ffffff"
            opacity="0.96"
          />

          {/* Top Cake Tier */}
          <rect x="106" y="138" width="148" height="96" rx="20" fill="#fef08a" stroke="#ca8a04" strokeWidth="4" />
          <path
            d="M106 158 Q124 178 142 158 Q160 180 178 158 Q196 180 214 158 Q232 178 254 158 L254 138 L106 138 Z"
            fill="#fffbeb"
            opacity="0.96"
          />
        </g>
      )}

      {themeId === 'lantern' && (
        <g>
          {!transparentBg && (
            <>
              <rect x="0" y="0" width={VIEW_W} height={VIEW_H} rx="28" fill="#1e1b4b" />
              <circle cx="294" cy="64" r="30" fill="#fef08a" opacity="0.92" />
              <circle cx="66" cy="70" r="3" fill="#fef9c3" opacity="0.85" />
              <circle cx="110" cy="48" r="2.2" fill="#ffffff" opacity="0.7" />
              <circle cx="52" cy="176" r="2.5" fill="#fde68a" opacity="0.75" />
              <circle cx="312" cy="196" r="2.8" fill="#fef9c3" opacity="0.8" />
            </>
          )}

          {litUp && <circle cx="180" cy="230" r="165" fill="url(#lanternGlow)" />}

          {/* Hanging handle & string */}
          <line x1="180" y1="22" x2="180" y2="108" stroke="#facc15" strokeWidth="6" strokeLinecap="round" />
          <circle cx="180" cy="24" r="10" fill="none" stroke="#facc15" strokeWidth="5" />

          {/* Bottom Tassel */}
          <line x1="180" y1="344" x2="180" y2="372" stroke="#facc15" strokeWidth="6" />
          <circle cx="180" cy="368" r="10" fill="#fde047" stroke="#b45309" strokeWidth="2.5" />
          <path d="M168 376 L158 418 M176 376 L172 422 M184 376 L188 422 M192 376 L202 418" stroke="#facc15" strokeWidth="4.5" strokeLinecap="round" />

          {/* Lantern Body */}
          <ellipse cx="180" cy="228" rx="116" ry="112" fill="url(#lanternBody)" stroke="#fde047" strokeWidth="5" />
          {/* Curved gold ribs */}
          <ellipse cx="180" cy="228" rx="76" ry="111" fill="none" stroke="#fde047" strokeWidth="3" opacity="0.65" />
          <ellipse cx="180" cy="228" rx="38" ry="111" fill="none" stroke="#fde047" strokeWidth="2.5" opacity="0.55" />

          {/* Top & Bottom Gold Caps */}
          <rect x="134" y="102" width="92" height="22" rx="8" fill="#facc15" stroke="#b45309" strokeWidth="3.5" />
          <rect x="134" y="330" width="92" height="22" rx="8" fill="#facc15" stroke="#b45309" strokeWidth="3.5" />
        </g>
      )}

      {/* Twinkle sparkles when completed / lit up */}
      {litUp && (
        <g pointerEvents="none" className="animate-pulse">
          <text x="64" y="112" fontSize="28" textAnchor="middle">✨</text>
          <text x="298" y="118" fontSize="26" textAnchor="middle">✨</text>
          <text x="54" y="250" fontSize="24" textAnchor="middle">⭐</text>
          <text x="308" y="256" fontSize="24" textAnchor="middle">⭐</text>
        </g>
      )}

      {/* Ornament & Topper Spots */}
      {theme.spots.map((spot) => {
        const cx = (spot.xPct / 100) * VIEW_W;
        const cy = (spot.yPct / 100) * VIEW_H;
        const placed = placementMap.get(spot.id);
        const scale = spot.scale ?? 1;
        const baseRadius = spot.isTopper ? 30 : 25;
        const isUnlockedTopper = Boolean(spot.isTopper) && allRegularFilled;
        const isSpotLocked = Boolean(spot.isTopper) && !allRegularFilled && !placed;
        const isJiggling = jingleSpotId === spot.id;

        if (placed) {
          const ownerStroke = placed.placedBy === 'pink' ? '#ec4899' : '#eab308';
          return (
            <g
              key={spot.id}
              ref={() => {
                onSpotElRef?.(spot.id, null);
              }}
              data-testid={`decorate-spot-${spot.id}`}
              data-placed="true"
              transform={`translate(${cx}, ${cy}) scale(${scale * (isJiggling ? 1.18 : 1)})`}
              onPointerDown={(e) => {
                if (!interactiveSpots || !onTapPlaced) return;
                e.stopPropagation();
                onTapPlaced(spot.id);
              }}
              style={{ cursor: interactiveSpots ? 'pointer' : 'default' }}
            >
              <circle
                cx="0"
                cy="0"
                r={baseRadius + 3}
                fill="#ffffff"
                opacity="0.96"
              />
              <circle
                cx="0"
                cy="0"
                r={baseRadius}
                fill={placed.badgeBg}
                stroke={ownerStroke}
                strokeWidth="4.5"
              />
              <text
                x="0"
                y="2"
                fontSize={spot.isTopper ? 34 : 30}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {placed.emoji}
              </text>
            </g>
          );
        }

        if (!interactiveSpots) return null;

        const isHovered = hoveredSpotId === spot.id && !isSpotLocked;

        return (
          <g
            key={spot.id}
            ref={(el) => onSpotElRef?.(spot.id, el)}
            data-testid={`decorate-spot-${spot.id}`}
            data-placed="false"
            data-locked={isSpotLocked ? 'true' : 'false'}
            data-hovered={isHovered ? 'true' : 'false'}
            transform={`translate(${cx}, ${cy}) scale(${scale * (isHovered ? 1.2 : 1)})`}
            onPointerDown={(e) => {
              if (!onTapEmptySpot || isSpotLocked) return;
              e.stopPropagation();
              onTapEmptySpot(spot.id);
            }}
            style={{ cursor: isSpotLocked ? 'default' : 'pointer', transition: 'transform 120ms ease' }}
          >
            {isHovered && (
              <circle
                cx="0"
                cy="0"
                r={baseRadius + 14}
                fill={activePlayer === 'pink' ? 'rgba(244,114,182,0.45)' : 'rgba(250,204,21,0.55)'}
              />
            )}
            {isUnlockedTopper && !isHovered && (
              <circle
                cx="0"
                cy="0"
                r={baseRadius + 10}
                fill="rgba(254, 240, 138, 0.55)"
                className="animate-pulse"
              />
            )}
            {!isSpotLocked && !isUnlockedTopper && !isHovered && (
              <circle
                cx="0"
                cy="0"
                r={baseRadius + 7}
                fill={spotRingColor}
                opacity="0.32"
                className="animate-pulse"
              />
            )}
            <circle
              cx="0"
              cy="0"
              r={baseRadius}
              fill={
                isSpotLocked
                  ? 'rgba(255,255,255,0.28)'
                  : isHovered
                    ? '#ffffff'
                    : isUnlockedTopper
                      ? '#fef9c3'
                      : spotFillColor
              }
              stroke={
                isSpotLocked
                  ? 'rgba(255,255,255,0.55)'
                  : isHovered
                    ? activePlayer === 'pink'
                      ? '#db2777'
                      : '#ca8a04'
                    : isUnlockedTopper
                      ? '#eab308'
                      : spotRingColor
              }
              strokeWidth={isHovered || isUnlockedTopper ? '5' : '3.5'}
              strokeDasharray={isHovered ? undefined : isSpotLocked ? '5 5' : '7 4'}
            />
            <text
              x="0"
              y="1"
              fontSize={spot.isTopper ? 24 : 22}
              textAnchor="middle"
              dominantBaseline="central"
              opacity={isSpotLocked ? 0.55 : 0.95}
            >
              {spot.isTopper ? (isUnlockedTopper ? '🌟' : '👑') : isHovered ? '✨' : '➕'}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawDecoratedItemToCanvas(
  ctx: CanvasRenderingContext2D,
  themeId: DecorateThemeId,
  placements: DecoratePlacement[],
  x: number,
  y: number,
  width: number,
  height: number,
  litUp = true,
): void {
  const theme = DECORATE_THEME_BY_ID[themeId];
  const scaleX = width / VIEW_W;
  const scaleY = height / VIEW_H;
  const s = Math.min(scaleX, scaleY);
  const offsetX = x + (width - VIEW_W * s) / 2;
  const offsetY = y + (height - VIEW_H * s) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(s, s);

  if (themeId === 'xmas_tree') {
    if (litUp) {
      const glow = ctx.createRadialGradient(180, 220, 10, 180, 220, 175);
      glow.addColorStop(0, 'rgba(254,240,138,0.52)');
      glow.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(180, 220, 175, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snow mound & skirt
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(180, 404, 145, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(180, 390, 74, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#78350f';
    drawRoundRect(ctx, 158, 330, 44, 62, 8);
    ctx.fill();

    // 3 Pine tiers
    const drawTier = (points: [number, number][], topCol: string, botCol: string) => {
      const grad = ctx.createLinearGradient(0, points[0][1], 0, points[1][1]);
      grad.addColorStop(0, topCol);
      grad.addColorStop(1, botCol);
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      ctx.lineTo(points[1][0], points[1][1]);
      ctx.lineTo(points[2][0], points[2][1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    drawTier([[180, 192], [42, 352], [318, 352]], '#15803d', '#14532d');
    drawTier([[180, 126], [70, 264], [290, 264]], '#16a34a', '#166534');
    drawTier([[180, 58], [106, 176], [254, 176]], '#22c55e', '#15803d');

    // Garland arcs
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(132, 118);
    ctx.quadraticCurveTo(180, 144, 228, 118);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(102, 204);
    ctx.quadraticCurveTo(180, 236, 258, 204);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(76, 296);
    ctx.quadraticCurveTo(180, 338, 284, 296);
    ctx.stroke();
    ctx.setLineDash([]);

    // Fairy bulbs
    for (const bulb of XMAS_LIGHTS) {
      if (litUp) {
        ctx.fillStyle = bulb.color;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.arc(bulb.x, bulb.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = bulb.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bulb.x, bulb.y, litUp ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Presents
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#be185d';
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 66, 362, 44, 36, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(84, 362, 8, 36);
    ctx.fillRect(66, 376, 44, 7);

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#ca8a04';
    drawRoundRect(ctx, 252, 366, 42, 32, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(269, 366, 8, 32);
    ctx.fillRect(252, 378, 42, 7);
  } else if (themeId === 'birthday_cake') {
    if (litUp) {
      const glow = ctx.createRadialGradient(180, 230, 10, 180, 230, 165);
      glow.addColorStop(0, 'rgba(254,240,138,0.52)');
      glow.addColorStop(1, 'rgba(254,240,138,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(180, 230, 165, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    drawRoundRect(ctx, 150, 346, 60, 42, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(180, 390, 84, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.ellipse(180, 342, 142, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbcfe8';
    ctx.strokeStyle = '#db2777';
    drawRoundRect(ctx, 64, 232, 232, 106, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    drawRoundRect(ctx, 66, 234, 228, 22, 10);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#ca8a04';
    drawRoundRect(ctx, 106, 138, 148, 96, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    drawRoundRect(ctx, 108, 140, 144, 20, 10);
    ctx.fill();
  } else {
    if (litUp) {
      const glow = ctx.createRadialGradient(180, 230, 10, 180, 230, 165);
      glow.addColorStop(0, 'rgba(253,224,71,0.62)');
      glow.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(180, 230, 165, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(180, 22);
    ctx.lineTo(180, 108);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(180, 24, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(180, 344);
    ctx.lineTo(180, 372);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(180, 368, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(168, 376);
    ctx.lineTo(158, 418);
    ctx.moveTo(176, 376);
    ctx.lineTo(172, 422);
    ctx.moveTo(184, 376);
    ctx.lineTo(188, 422);
    ctx.moveTo(192, 376);
    ctx.lineTo(202, 418);
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(64, 0, 296, 0);
    bodyGrad.addColorStop(0, '#dc2626');
    bodyGrad.addColorStop(0.5, '#f97316');
    bodyGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(180, 228, 116, 112, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(180, 228, 76, 111, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(180, 228, 38, 111, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3.5;
    drawRoundRect(ctx, 134, 102, 92, 22, 8);
    ctx.fill();
    ctx.stroke();
    drawRoundRect(ctx, 134, 330, 92, 22, 8);
    ctx.fill();
    ctx.stroke();
  }

  // Draw all placed ornaments & topper in exact coordinates
  const spotMap = new Map(theme.spots.map((sp) => [sp.id, sp]));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const placed of placements) {
    const spot = spotMap.get(placed.spotId);
    if (!spot) continue;
    const cx = (spot.xPct / 100) * VIEW_W;
    const cy = (spot.yPct / 100) * VIEW_H;
    const scale = spot.scale ?? 1;
    const r = (spot.isTopper ? 30 : 25) * scale;
    const ownerStroke = placed.placedBy === 'pink' ? '#ec4899' : '#eab308';

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = placed.badgeBg;
    ctx.strokeStyle = ownerStroke;
    ctx.lineWidth = 4.5 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = `${Math.round((spot.isTopper ? 34 : 30) * scale)}px sans-serif`;
    ctx.fillText(placed.emoji, cx, cy + 2);
  }

  ctx.restore();
}
