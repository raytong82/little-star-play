import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Home, RotateCw, Search, Timer, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi, tVoice } from '../i18n/translations';
import {
  DEFAULT_SPOT_DIFF_SECONDS,
  MascotId,
  clampSpotDiffSeconds,
} from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise } from '../audio/audioManager';

interface SpotDiffGameProps {
  mascot: MascotId;
  durationSeconds?: number;
  turnMode?: boolean;
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type SceneId = 'park' | 'ocean' | 'space' | 'picnic';

interface DiffHotspot {
  id: string;
  x: number;
  y: number;
  r: number;
}

interface SpotSceneDef {
  id: SceneId;
  diffs: DiffHotspot[];
}

const SCENES: SpotSceneDef[] = [
  {
    id: 'park',
    diffs: [
      { id: 'sky', x: 68, y: 52, r: 38 },
      { id: 'roof', x: 175, y: 108, r: 42 },
      { id: 'flower', x: 264, y: 178, r: 38 },
    ],
  },
  {
    id: 'ocean',
    diffs: [
      { id: 'fish', x: 68, y: 58, r: 38 },
      { id: 'crown', x: 165, y: 92, r: 40 },
      { id: 'seabed', x: 256, y: 192, r: 38 },
    ],
  },
  {
    id: 'space',
    diffs: [
      { id: 'planet', x: 64, y: 58, r: 38 },
      { id: 'rocket', x: 165, y: 118, r: 44 },
      { id: 'ufo', x: 262, y: 184, r: 38 },
    ],
  },
  {
    id: 'picnic',
    diffs: [
      { id: 'balloon', x: 66, y: 58, r: 38 },
      { id: 'cake', x: 164, y: 158, r: 42 },
      { id: 'corner', x: 260, y: 62, r: 38 },
    ],
  },
];

const renderSceneContent = (sceneId: SceneId, variant: 'A' | 'B') => {
  if (sceneId === 'park') {
    return (
      <>
        <rect width="320" height="240" fill="#bae6fd" />
        <path d="M0 175 Q160 155 320 175 L320 240 L0 240 Z" fill="#4ade80" />
        {/* Friendly tree on left */}
        <rect x="34" y="136" width="16" height="46" rx="4" fill="#b45309" />
        <circle cx="42" cy="122" r="28" fill="#16a34a" />
        <circle cx="28" cy="130" r="18" fill="#22c55e" />
        <circle cx="56" cy="130" r="18" fill="#22c55e" />

        {/* Diff 1: Yellow Sun vs Cloud + Rainbow */}
        {variant === 'A' ? (
          <g>
            <circle cx="68" cy="52" r="24" fill="#facc15" stroke="#eab308" strokeWidth="4" />
            <circle cx="61" cy="48" r="2.8" fill="#0f172a" />
            <circle cx="75" cy="48" r="2.8" fill="#0f172a" />
            <path d="M62 56 Q68 62 74 56" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <path d="M40 62 A28 24 0 0 1 96 62" fill="none" stroke="#f43f5e" strokeWidth="5" strokeLinecap="round" />
            <path d="M45 62 A23 19 0 0 1 91 62" fill="none" stroke="#facc15" strokeWidth="5" strokeLinecap="round" />
            <path d="M50 62 A18 14 0 0 1 86 62" fill="none" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" />
            <circle cx="56" cy="64" r="12" fill="#ffffff" />
            <circle cx="72" cy="60" r="14" fill="#ffffff" />
            <circle cx="84" cy="65" r="11" fill="#ffffff" />
          </g>
        )}

        {/* Diff 2: House Roof Red vs Purple */}
        <rect x="130" y="128" width="90" height="62" rx="6" fill="#fef3c7" stroke="#d97706" strokeWidth="3.5" />
        <rect x="163" y="152" width="24" height="38" rx="4" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
        <circle cx="181" cy="172" r="2.5" fill="#78350f" />
        <rect x="139" y="142" width="18" height="18" rx="3" fill="#7dd3fc" stroke="#0284c7" strokeWidth="2.5" />
        <rect x="193" y="142" width="18" height="18" rx="3" fill="#7dd3fc" stroke="#0284c7" strokeWidth="2.5" />
        <polygon
          points="120,130 175,84 230,130"
          fill={variant === 'A' ? '#ef4444' : '#a855f7'}
          stroke={variant === 'A' ? '#b91c1c' : '#6b21a8'}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* Fluffy white cloud on top right (same) */}
        <circle cx="250" cy="48" r="13" fill="#ffffff" />
        <circle cx="266" cy="44" r="16" fill="#ffffff" />
        <circle cx="282" cy="49" r="12" fill="#ffffff" />

        {/* Diff 3: Pink Tulip + Butterfly vs Empty Grass */}
        {variant === 'A' && (
          <g>
            <line x1="264" y1="205" x2="264" y2="178" stroke="#15803d" strokeWidth="4" strokeLinecap="round" />
            <path d="M250 172 Q257 160 264 170 Q271 160 278 172 Q278 186 264 186 Q250 186 250 172 Z" fill="#ec4899" stroke="#be185d" strokeWidth="3" />
            {/* Tiny butterfly */}
            <circle cx="282" cy="154" r="7" fill="#facc15" />
            <circle cx="292" cy="154" r="7" fill="#facc15" />
            <rect x="285.5" y="148" width="3" height="13" rx="1.5" fill="#1e293b" />
          </g>
        )}
      </>
    );
  }

  if (sceneId === 'ocean') {
    return (
      <>
        <rect width="320" height="240" fill="#7dd3fc" />
        <path d="M0 190 Q80 178 160 192 T320 186 L320 240 L0 240 Z" fill="#fde68a" />
        {/* Seaweed */}
        <path d="M35 205 Q25 180 38 162 Q48 148 34 134" fill="none" stroke="#16a34a" strokeWidth="7" strokeLinecap="round" />
        <path d="M295 205 Q285 182 298 162" fill="none" stroke="#15803d" strokeWidth="7" strokeLinecap="round" />

        {/* Diff 1: Orange Clownfish vs Bubbles */}
        {variant === 'A' ? (
          <g>
            <polygon points="44,58 30,48 30,68" fill="#f97316" stroke="#c2410c" strokeWidth="2.5" strokeLinejoin="round" />
            <ellipse cx="68" cy="58" rx="22" ry="15" fill="#fb923c" stroke="#c2410c" strokeWidth="3" />
            <rect x="62" y="44" width="6" height="28" rx="3" fill="#ffffff" />
            <circle cx="80" cy="54" r="2.8" fill="#0f172a" />
          </g>
        ) : (
          <g>
            <circle cx="56" cy="64" r="9" fill="#e0f2fe" stroke="#ffffff" strokeWidth="3" />
            <circle cx="74" cy="46" r="12" fill="#e0f2fe" stroke="#ffffff" strokeWidth="3" />
            <circle cx="84" cy="68" r="7" fill="#e0f2fe" stroke="#ffffff" strokeWidth="3" />
          </g>
        )}

        {/* Diff 2: Finny Shark with Golden Crown vs No Crown */}
        <g>
          <path d="M150 96 Q165 72 180 96 Z" fill="#0284c7" />
          <ellipse cx="165" cy="134" rx="46" ry="38" fill="#38bdf8" stroke="#0284c7" strokeWidth="4" />
          <ellipse cx="165" cy="148" rx="32" ry="22" fill="#f0f9ff" />
          <circle cx="148" cy="126" r="5" fill="#0f172a" />
          <circle cx="182" cy="126" r="5" fill="#0f172a" />
          <path d="M150 142 Q165 156 180 142" fill="none" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
          {variant === 'A' && (
            <polygon
              points="147,96 153,76 165,86 177,76 183,96"
              fill="#facc15"
              stroke="#b45309"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
        </g>

        {/* Diff 3: Red Crab vs Yellow Starfish */}
        {variant === 'A' ? (
          <g>
            <ellipse cx="256" cy="196" rx="22" ry="14" fill="#ef4444" stroke="#b91c1c" strokeWidth="3" />
            <circle cx="246" cy="180" r="4" fill="#ffffff" stroke="#b91c1c" strokeWidth="2" />
            <circle cx="266" cy="180" r="4" fill="#ffffff" stroke="#b91c1c" strokeWidth="2" />
            <circle cx="246" cy="180" r="1.8" fill="#0f172a" />
            <circle cx="266" cy="180" r="1.8" fill="#0f172a" />
            <path d="M236 196 L224 202 M276 196 L288 202" stroke="#b91c1c" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <polygon
              points="256,170 263,186 280,188 267,199 271,216 256,207 241,216 245,199 232,188 249,186"
              fill="#facc15"
              stroke="#ca8a04"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <circle cx="251" cy="193" r="2.2" fill="#0f172a" />
            <circle cx="261" cy="193" r="2.2" fill="#0f172a" />
          </g>
        )}
      </>
    );
  }

  if (sceneId === 'space') {
    return (
      <>
        <rect width="320" height="240" fill="#1e1b4b" />
        {/* Background stars */}
        <circle cx="30" cy="30" r="2.5" fill="#fef08a" />
        <circle cx="130" cy="36" r="3" fill="#ffffff" />
        <circle cx="220" cy="28" r="2.5" fill="#fef08a" />
        <circle cx="285" cy="54" r="3" fill="#ffffff" />
        <circle cx="46" cy="195" r="3" fill="#fef08a" />
        <circle cx="105" cy="160" r="2.5" fill="#ffffff" />

        {/* Diff 1: Orange Ringed Planet vs Green Starry Planet */}
        {variant === 'A' ? (
          <g>
            <circle cx="64" cy="58" r="20" fill="#fb923c" stroke="#ea580c" strokeWidth="3" />
            <ellipse cx="64" cy="60" rx="34" ry="8" fill="none" stroke="#fde047" strokeWidth="4" transform="rotate(-18 64 60)" />
          </g>
        ) : (
          <g>
            <circle cx="64" cy="58" r="22" fill="#4ade80" stroke="#16a34a" strokeWidth="3" />
            <circle cx="56" cy="52" r="5" fill="#bbf7d0" />
            <circle cx="72" cy="64" r="4" fill="#bbf7d0" />
          </g>
        )}

        {/* Diff 2: Rocket Red vs Emerald Green Nose & Fins */}
        <g>
          <path d="M150 184 Q165 218 180 184 Z" fill="#facc15" stroke="#f97316" strokeWidth="3" />
          <path
            d="M142 152 L124 178 L146 174 Z"
            fill={variant === 'A' ? '#ef4444' : '#22c55e'}
            stroke={variant === 'A' ? '#b91c1c' : '#15803d'}
            strokeWidth="3"
          />
          <path
            d="M188 152 L206 178 L184 174 Z"
            fill={variant === 'A' ? '#ef4444' : '#22c55e'}
            stroke={variant === 'A' ? '#b91c1c' : '#15803d'}
            strokeWidth="3"
          />
          <rect x="144" y="96" width="42" height="82" rx="18" fill="#f8fafc" stroke="#94a3b8" strokeWidth="3" />
          <path
            d="M144 106 Q165 64 186 106 Z"
            fill={variant === 'A' ? '#ef4444' : '#22c55e'}
            stroke={variant === 'A' ? '#b91c1c' : '#15803d'}
            strokeWidth="3"
          />
          <circle cx="165" cy="136" r="14" fill="#38bdf8" stroke="#facc15" strokeWidth="4" />
        </g>

        {/* Diff 3: Friendly UFO vs Empty Stars */}
        {variant === 'A' ? (
          <g>
            <path d="M244 180 A18 16 0 0 1 280 180 Z" fill="#7dd3fc" stroke="#0284c7" strokeWidth="2.5" />
            <ellipse cx="262" cy="184" rx="30" ry="10" fill="#a855f7" stroke="#6b21a8" strokeWidth="3" />
            <circle cx="246" cy="184" r="3" fill="#fef08a" />
            <circle cx="262" cy="186" r="3" fill="#fef08a" />
            <circle cx="278" cy="184" r="3" fill="#fef08a" />
          </g>
        ) : (
          <g>
            <circle cx="248" cy="176" r="3" fill="#fef08a" />
            <circle cx="274" cy="190" r="3" fill="#ffffff" />
          </g>
        )}
      </>
    );
  }

  // Picnic scene
  return (
    <>
      <rect width="320" height="240" fill="#e0f2fe" />
      <path d="M0 165 Q160 148 320 165 L320 240 L0 240 Z" fill="#86efac" />
      {/* Checkered picnic blanket */}
      <polygon points="75,218 245,218 220,170 100,170" fill="#fda4af" stroke="#f43f5e" strokeWidth="3" />
      <polygon points="105,218 145,218 145,170 115,170" fill="#ffffff" opacity="0.7" />
      <polygon points="175,218 215,218 205,170 175,170" fill="#ffffff" opacity="0.7" />

      {/* Diff 1: Pink Heart Balloon vs Blue Star Balloon */}
      <line x1="66" y1="86" x2="66" y2="144" stroke="#64748b" strokeWidth="3" />
      {variant === 'A' ? (
        <path
          d="M66 86 C42 70 36 52 46 42 C54 34 62 40 66 48 C70 40 78 34 86 42 C96 52 90 70 66 86 Z"
          fill="#ec4899"
          stroke="#be185d"
          strokeWidth="3.5"
        />
      ) : (
        <polygon
          points="66,30 73,48 92,50 78,63 82,82 66,72 50,82 54,63 40,50 59,48"
          fill="#38bdf8"
          stroke="#0284c7"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}

      {/* Diff 2: Strawberry Candle Cake vs Chocolate Cherry Cake */}
      <g>
        <ellipse cx="164" cy="186" rx="40" ry="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="3" />
        <rect
          x="134"
          y="150"
          width="60"
          height="34"
          rx="8"
          fill={variant === 'A' ? '#fbcfe8' : '#92400e'}
          stroke={variant === 'A' ? '#db2777' : '#451a03'}
          strokeWidth="3.5"
        />
        <path
          d="M134 156 Q144 166 154 156 Q164 166 174 156 Q184 166 194 156 L194 150 Q164 146 134 150 Z"
          fill={variant === 'A' ? '#ffffff' : '#fef08a'}
        />
        {variant === 'A' ? (
          <g>
            <rect x="161" y="132" width="6" height="18" rx="2" fill="#38bdf8" />
            <ellipse cx="164" cy="126" rx="4" ry="6" fill="#facc15" />
          </g>
        ) : (
          <g>
            <circle cx="152" cy="144" r="6" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
            <circle cx="176" cy="144" r="6" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
          </g>
        )}
      </g>

      {/* Diff 3: Smiling Sun vs Fluffy Cloud */}
      {variant === 'A' ? (
        <g>
          <circle cx="260" cy="62" r="24" fill="#facc15" stroke="#eab308" strokeWidth="4" />
          <circle cx="253" cy="58" r="2.5" fill="#0f172a" />
          <circle cx="267" cy="58" r="2.5" fill="#0f172a" />
          <path d="M254 66 Q260 72 266 66" fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="244" cy="66" r="15" fill="#ffffff" stroke="#bae6fd" strokeWidth="2" />
          <circle cx="262" cy="58" r="18" fill="#ffffff" stroke="#bae6fd" strokeWidth="2" />
          <circle cx="278" cy="66" r="14" fill="#ffffff" stroke="#bae6fd" strokeWidth="2" />
        </g>
      )}
    </>
  );
};

export const SpotDiffGame: React.FC<SpotDiffGameProps> = ({
  mascot,
  durationSeconds = DEFAULT_SPOT_DIFF_SECONDS,
  turnMode = false,
  paused = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const effectiveDuration = clampSpotDiffSeconds(durationSeconds);
  const { lang, speak } = useLanguage();

  const [sceneIdx, setSceneIdx] = useState(0);
  const [foundIds, setFoundIds] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [phase, setPhase] = useState<'playing' | 'won' | 'reveal'>('playing');
  const [missRipple, setMissRipple] = useState<{
    variant: 'A' | 'B';
    x: number;
    y: number;
    key: number;
  } | null>(null);
  const [showWonModal, setShowWonModal] = useState(false);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const timersRef = useRef<number[]>([]);
  const rippleTimerRef = useRef<number | null>(null);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rippleTimerRef.current !== null) {
      window.clearTimeout(rippleTimerRef.current);
      rippleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    speak('spotdiff_intro', true);
    return clearTimers;
  }, [speak, clearTimers]);

  // Reset timer if setting changes while in round
  useEffect(() => {
    clearTimers();
    setFoundIds([]);
    setTimeLeft(effectiveDuration);
    setPhase('playing');
    setShowWonModal(false);
    setMissRipple(null);
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
  }, [effectiveDuration, clearTimers]);

  // Countdown tick
  useEffect(() => {
    if (phase !== 'playing' || paused) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, paused]);

  // Transition to reveal missing differences when timer hits 0
  useEffect(() => {
    if (timeLeft === 0 && phase === 'playing') {
      setPhase('reveal');
      playSuccessChime();
      speak('spotdiff_reveal', false);
    }
  }, [timeLeft, phase, speak]);

  const scene = SCENES[sceneIdx];

  const handleSvgPointerDown = (
    e: React.PointerEvent<SVGSVGElement>,
    variant: 'A' | 'B',
  ) => {
    e.stopPropagation();
    if (phase !== 'playing' || paused) return;

    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = ((e.clientX - rect.left) / rect.width) * 320;
    const y = ((e.clientY - rect.top) / rect.height) * 240;

    const hitDiff = scene.diffs.find(
      (d) => !foundIds.includes(d.id) && Math.hypot(d.x - x, d.y - y) <= d.r + 8,
    );

    if (hitDiff) {
      const nextFound = [...foundIds, hitDiff.id];
      setFoundIds(nextFound);
      setMissRipple(null);
      playSuccessChime();
      onEarnStar();
      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 } });
      playRandomPraise(langRef.current);

      if (nextFound.length >= scene.diffs.length) {
        setPhase('won');
        timersRef.current.push(
          window.setTimeout(() => {
            setShowWonModal(true);
          }, 850),
        );
      } else if (turnMode) {
        setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
      }
    } else {
      // No life lost and no timer penalty on misses — just a gentle visual tap ripple
      playPop(0);
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
      }
      setMissRipple({ variant, x, y, key: Date.now() });
      rippleTimerRef.current = window.setTimeout(() => {
        setMissRipple(null);
      }, 450);
    }
  };

  const handlePlayAgain = () => {
    clearTimers();
    setSceneIdx((prev) => (prev + 1) % SCENES.length);
    setFoundIds([]);
    setTimeLeft(effectiveDuration);
    setPhase('playing');
    setShowWonModal(false);
    setMissRipple(null);
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    speak('spotdiff_intro', true);
  };

  const progressPct =
    effectiveDuration > 0 ? Math.max(0, Math.min(100, (timeLeft / effectiveDuration) * 100)) : 0;
  const isUrgent = timeLeft <= 5 && timeLeft > 0 && phase === 'playing';

  const renderPicture = (variant: 'A' | 'B') => (
    <div className="flex flex-col items-center w-full h-full min-h-0 min-w-0">
      <div className="mb-1 inline-flex items-center rounded-full bg-white/90 border-2 border-amber-300 px-3 py-0.5 text-xs sm:text-sm font-black text-amber-900 shadow-sm shrink-0">
        {tUi(variant === 'A' ? 'pictureA' : 'pictureB', lang)}
      </div>
      <div
        className="flex-1 min-h-0 w-full flex items-center justify-center"
        style={{ containerType: 'size' }}
      >
        <div
          style={{
            width: 'min(100cqw, calc(100cqh * 4 / 3))',
            height: 'min(100cqh, calc(100cqw * 3 / 4))',
          }}
          className="relative rounded-[1.5rem] sm:rounded-[1.75rem] overflow-hidden border-4 border-white shadow-xl bg-sky-100"
        >
          <svg
            viewBox="0 0 320 240"
            className="w-full h-full block touch-none cursor-pointer"
            onPointerDown={(e) => handleSvgPointerDown(e, variant)}
          >
            {renderSceneContent(scene.id, variant)}

            {/* Difference markers: emerald checkmark if found, pulsing orange-red highlight if missed at timeout */}
            {scene.diffs.map((d) => {
              const isFound = foundIds.includes(d.id);
              const isMissedReveal = phase === 'reveal' && !isFound;

              if (!isFound && !isMissedReveal) return null;

              if (isFound) {
                return (
                  <g key={d.id} className="pointer-events-none">
                    <circle
                      cx={d.x}
                      cy={d.y}
                      r={d.r - 4}
                      fill="#10b98122"
                      stroke="#10b981"
                      strokeWidth="5"
                    />
                    <circle cx={d.x + d.r * 0.62} cy={d.y - d.r * 0.62} r="12" fill="#10b981" />
                    <path
                      d={`M ${d.x + d.r * 0.62 - 5} ${d.y - d.r * 0.62} L ${d.x + d.r * 0.62 - 1} ${d.y - d.r * 0.62 + 4} L ${d.x + d.r * 0.62 + 6} ${d.y - d.r * 0.62 - 4}`}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              }

              return (
                <g key={d.id} className="pointer-events-none animate-reveal-pulse">
                  <circle
                    cx={d.x}
                    cy={d.y}
                    r={d.r}
                    fill="#f9731628"
                    stroke="#f97316"
                    strokeWidth="5.5"
                    strokeDasharray="10 6"
                  />
                  <circle cx={d.x + d.r * 0.62} cy={d.y - d.r * 0.62} r="13" fill="#ea580c" />
                  <text
                    x={d.x + d.r * 0.62}
                    y={d.y - d.r * 0.62 + 4}
                    textAnchor="middle"
                    fontSize="13"
                  >
                    👀
                  </text>
                </g>
              );
            })}

            {/* Gentle tap ripple on empty spot (no penalty) */}
            {missRipple && missRipple.variant === variant && (
              <circle
                key={missRipple.key}
                cx={missRipple.x}
                cy={missRipple.y}
                r="14"
                fill="rgba(255, 255, 255, 0.55)"
                stroke="#ffffff"
                strokeWidth="3"
                className="pointer-events-none"
              />
            )}
          </svg>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full max-w-5xl mx-auto px-2.5 sm:px-6 pb-2 pt-3 gap-1.5 overflow-hidden ${
        turnMode ? getTurnBgClass(activePlayer) : ''
      }`}
    >
      {/* Slim Countdown Progress Bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 h-2 bg-amber-200/70">
        <div
          className={`h-full transition-all duration-1000 linear ${
            isUrgent
              ? 'bg-gradient-to-r from-rose-500 to-amber-500'
              : 'bg-gradient-to-r from-amber-400 via-sky-400 to-emerald-400'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {turnMode && (
        <div className="w-full shrink-0">
          <TurnTakingBar
            activePlayer={activePlayer}
            pinkStars={pinkStars}
            yellowStars={yellowStars}
            cheerCount={cheerCount}
            onCheer={() => setCheerCount((c) => c + 1)}
            canSwap={foundIds.length === 0}
            onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
          />
        </div>
      )}

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white/90 rounded-full px-3.5 py-1.5 border-2 border-amber-300 shadow-sm shrink-0">
        <span
          className={`inline-flex items-center gap-1 rounded-full font-black px-2.5 py-0.5 text-xs sm:text-base transition-all ${
            isUrgent
              ? 'bg-rose-500 text-white animate-pulse'
              : timeLeft === 0
                ? 'bg-orange-500 text-white'
                : 'bg-sky-500 text-white'
          }`}
          aria-live="polite"
        >
          <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>
            {timeLeft}
            {tUi('secondsShort', lang)}
          </span>
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 font-black px-2.5 py-0.5 text-xs sm:text-base">
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" />
          <span>
            {tUi('spotDiffFoundLabel', lang)}: {foundIds.length} / {scene.diffs.length}
          </span>
        </span>

        <button
          type="button"
          onClick={() => speak('spotdiff_intro', true)}
          className="kid-btn flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-amber-300 border-2 border-amber-400 text-amber-950 cursor-pointer"
          aria-label="Replay instructions"
        >
          <Volume2 className="w-4 h-4" />
        </button>
      </div>

      {/* Side-by-side Pictures */}
      <div className="flex-1 min-h-0 w-full grid grid-cols-1 grid-rows-2 sm:grid-cols-2 sm:grid-rows-1 gap-2 sm:gap-5 items-stretch">
        {renderPicture('A')}
        {renderPicture('B')}
      </div>

      {/* Timeout Non-Blocking Reveal & Action Bar (keeps both pictures & missing spots visible!) */}
      {phase === 'reveal' && (
        <div className="animate-pop-in w-full max-w-3xl rounded-2xl sm:rounded-3xl bg-white/95 border-4 border-orange-300 shadow-xl p-2.5 sm:p-3.5 text-center shrink-0">
          <p className="text-xs sm:text-base font-black text-orange-700 mb-2">
            {tUi('spotDiffMissingBanner', lang)} ({foundIds.length}/{scene.diffs.length})
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                playPop(2);
                handlePlayAgain();
              }}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xs sm:text-base py-2 sm:py-2.5 px-2 border-2 sm:border-4 border-emerald-500 cursor-pointer"
            >
              <RotateCw className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{tUi('playAgain', lang)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playPop(3);
                onOpenPhotoBooth();
              }}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-xs sm:text-base py-2 sm:py-2.5 px-2 border-2 sm:border-4 border-pink-600 cursor-pointer"
            >
              <Camera className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{tUi('takeSelfieReward', lang)}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playPop(1);
                onGoHome();
              }}
              className="kid-btn flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-sky-400 hover:bg-sky-300 text-white font-black text-xs sm:text-base py-2 sm:py-2.5 px-2 border-2 sm:border-4 border-sky-500 cursor-pointer"
            >
              <Home className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{tUi('backToMain', lang)}</span>
            </button>
          </div>
        </div>
      )}

      {showWonModal && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={3}
          title={tUi('spotDiffAllFoundTitle', lang)}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
