import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, VoiceClipId, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';

export type WeatherId = 'sunny' | 'rainy' | 'snowy' | 'windy';

export interface WeatherSceneDef {
  id: WeatherId;
  emoji: string;
  labelKey: UiTextKey;
  voiceClip: VoiceClipId;
  bgClass: string;
  particles: string[];
}

export const WEATHER_SCENES: WeatherSceneDef[] = [
  {
    id: 'sunny',
    emoji: '☀️',
    labelKey: 'weatherSunny',
    voiceClip: 'weather_sunny',
    bgClass: 'from-amber-200 via-yellow-100 to-sky-100',
    particles: ['☀️', '✨', '🌻', '🦋'],
  },
  {
    id: 'rainy',
    emoji: '🌧️',
    labelKey: 'weatherRainy',
    voiceClip: 'weather_rainy',
    bgClass: 'from-slate-300 via-sky-200 to-blue-100',
    particles: ['💧', '🌧️', '💧', '☁️'],
  },
  {
    id: 'snowy',
    emoji: '❄️',
    labelKey: 'weatherSnowy',
    voiceClip: 'weather_snowy',
    bgClass: 'from-cyan-100 via-blue-50 to-indigo-100',
    particles: ['❄️', '⛄', '❄️', '✨'],
  },
  {
    id: 'windy',
    emoji: '🌬️',
    labelKey: 'weatherWindy',
    voiceClip: 'weather_windy',
    bgClass: 'from-teal-200 via-emerald-100 to-sky-100',
    particles: ['🍃', '🌬️', '🍂', '💨'],
  },
];

export interface WardrobeItemDef {
  id: string;
  emoji: string;
  weather: WeatherId;
  label: { yue: string; en: string };
}

export const WARDROBE_ITEMS: WardrobeItemDef[] = [
  { id: 'sunglasses', emoji: '🕶️', weather: 'sunny', label: { yue: '太陽眼鏡', en: 'Sunglasses' } },
  { id: 'sunhat', emoji: '👒', weather: 'sunny', label: { yue: '太陽帽', en: 'Sun Hat' } },
  { id: 'umbrella', emoji: '☂️', weather: 'rainy', label: { yue: '雨遮', en: 'Umbrella' } },
  { id: 'boots', emoji: '👢', weather: 'rainy', label: { yue: '水鞋', en: 'Rain Boots' } },
  { id: 'scarf', emoji: '🧣', weather: 'snowy', label: { yue: '頸巾', en: 'Scarf' } },
  { id: 'gloves', emoji: '🧤', weather: 'snowy', label: { yue: '手套', en: 'Mittens' } },
  { id: 'jacket', emoji: '🧥', weather: 'windy', label: { yue: '風褸', en: 'Jacket' } },
  { id: 'kite_cap', emoji: '🧢', weather: 'windy', label: { yue: '鴨舌帽', en: 'Cap' } },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function makeWeatherChoices(weatherId: WeatherId): WardrobeItemDef[] {
  const matching = WARDROBE_ITEMS.filter((it) => it.weather === weatherId);
  const distractors = shuffle(WARDROBE_ITEMS.filter((it) => it.weather !== weatherId)).slice(0, 2);
  return shuffle([...matching, ...distractors]);
}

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
  const [choices, setChoices] = useState<WardrobeItemDef[]>(() => makeWeatherChoices(WEATHER_SCENES[0].id));
  const [wornIds, setWornIds] = useState<string[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [complete, setComplete] = useState(false);

  const advanceTimerRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);

  const scene = WEATHER_SCENES[sceneIdx % WEATHER_SCENES.length];
  const wornItems = WARDROBE_ITEMS.filter((it) => wornIds.includes(it.id));

  useEffect(() => {
    speak('weatherdress_intro', true);
    return () => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadScene = (nextIdx: number) => {
    const nextScene = WEATHER_SCENES[nextIdx % WEATHER_SCENES.length];
    setSceneIdx(nextIdx);
    setChoices(makeWeatherChoices(nextScene.id));
    setWornIds([]);
    setWrongId(null);
    speak(nextScene.voiceClip, true);
  };

  const handleSpinWeather = () => {
    if (complete) return;
    playPop(3);
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    const nextIdx = (sceneIdx + 1) % WEATHER_SCENES.length;
    loadScene(nextIdx);
  };

  const handlePickItem = (item: WardrobeItemDef) => {
    if (complete || wornIds.includes(item.id)) return;
    if (item.weather === scene.id) {
      playSuccessChime();
      setWrongId(null);
      const nextWorn = [...wornIds, item.id];
      setWornIds(nextWorn);
      confetti({ particleCount: 32, spread: 60, origin: { y: 0.55 } });

      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
        setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
      }

      if (nextWorn.length >= 2) {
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
        }, 900);
      }
    } else {
      playGentleTryAgain();
      setWrongId(item.id);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => setWrongId(null), 650);
    }
  };

  const handleRestart = () => {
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
          canSwap={sceneIdx === 0 && wornIds.length === 0}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      ) : (
        <div className="w-full max-w-3xl flex items-center justify-between shrink-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border-2 border-sky-200 px-3.5 py-1 shadow-sm font-black text-sky-900">
            <span>{scene.emoji}</span>
            <span>{tUi(scene.labelKey, lang)}</span>
            <span className="text-slate-400">·</span>
            <span>
              {Math.min(sceneIdx + 1, TOTAL_WEATHER_ROUNDS)} / {TOTAL_WEATHER_ROUNDS}
            </span>
          </div>
        </div>
      )}

      {/* Weather Wheel + Animated Mascot Dressing Stage */}
      <div
        className={`relative flex-1 min-h-0 w-full max-w-2xl flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b ${scene.bgClass} border-4 border-white shadow-xl p-3 overflow-hidden`}
      >
        {/* Ambient weather emojis */}
        <div className="pointer-events-none absolute inset-x-6 top-3 flex justify-between text-3xl sm:text-4xl opacity-80 animate-pulse" aria-hidden="true">
          <span>{scene.particles[0]}</span>
          <span>{scene.particles[1]}</span>
          <span>{scene.particles[2]}</span>
          <span>{scene.particles[3]}</span>
        </div>

        <button
          type="button"
          data-testid="weather-spin-btn"
          onClick={handleSpinWeather}
          className="kid-btn absolute top-3 right-3 z-10 inline-flex items-center gap-1 rounded-full bg-white/95 hover:bg-amber-50 border-4 border-amber-300 px-3 py-1.5 text-xs sm:text-sm font-black text-amber-900 shadow cursor-pointer"
        >
          <span>🎡</span>
          <span>{tUi('weatherSpinBtn', lang)}</span>
        </button>

        <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1 border-2 border-white shadow-sm mb-2">
          <span className="text-2xl">{scene.emoji}</span>
          <span className="font-black text-base sm:text-lg text-slate-800">{tUi(scene.labelKey, lang)}</span>
          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-xs font-black">
            {wornIds.length} / 2
          </span>
        </div>

        <div className="relative flex items-center justify-center w-44 h-44 sm:w-52 sm:h-52">
          <MascotSvg id={mascot} mood={wornIds.length >= 2 ? 'cheer' : wornIds.length === 1 ? 'happy' : 'idle'} size={156} />
          {/* Worn outfit badges snapping onto mascot */}
          {wornItems.map((it, idx) => (
            <span
              key={it.id}
              aria-hidden="true"
              className={`absolute text-5xl sm:text-6xl drop-shadow-md animate-pop-in ${
                idx === 0 ? 'top-1 left-2' : 'bottom-2 right-1'
              }`}
            >
              {it.emoji}
            </span>
          ))}
        </div>
      </div>

      {/* 4 Big Outfit Cards */}
      <div className="w-full max-w-3xl grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 shrink-0">
        {choices.map((item) => {
          const isWorn = wornIds.includes(item.id);
          const isWrong = wrongId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`wardrobe-item-${item.id}`}
              aria-pressed={isWorn}
              disabled={isWorn}
              onClick={() => handlePickItem(item)}
              className={`kid-btn flex flex-col items-center justify-center rounded-3xl border-4 py-3 px-2 shadow-md cursor-pointer transition-all ${
                isWorn
                  ? 'bg-emerald-200 border-emerald-500 text-emerald-950 scale-95 opacity-85'
                  : isWrong
                    ? 'bg-rose-100 border-rose-400 animate-wiggle'
                    : 'bg-white hover:bg-amber-50 border-sky-200'
              }`}
            >
              <span className="text-4xl sm:text-5xl leading-none">{isWorn ? '✅' : item.emoji}</span>
              <span className="font-black text-xs sm:text-sm text-slate-800 mt-1.5 whitespace-nowrap">
                {item.label[lang]}
              </span>
            </button>
          );
        })}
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
