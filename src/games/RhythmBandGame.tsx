import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { getSharedAudioContext, playPop, playSuccessChime } from '../audio/sfx';
import { isAudioMuted } from '../audio/audioManager';

export type BandInstrumentId = 'drum' | 'piano' | 'xylophone' | 'tambourine' | 'bell';

export interface BandInstrumentDef {
  id: BandInstrumentId;
  emoji: string;
  animalEmoji: string;
  colorClass: string;
  activeClass: string;
  baseFreq: number;
  label: { yue: string; en: string };
}

export const BAND_INSTRUMENTS: BandInstrumentDef[] = [
  {
    id: 'drum',
    emoji: '🥁',
    animalEmoji: '🐻',
    colorClass: 'bg-rose-400 border-rose-600 text-white',
    activeClass: 'bg-rose-300 ring-4 ring-white scale-95',
    baseFreq: 155,
    label: { yue: '大鼓', en: 'Drum' },
  },
  {
    id: 'piano',
    emoji: '🎹',
    animalEmoji: '🐱',
    colorClass: 'bg-amber-300 border-amber-500 text-amber-950',
    activeClass: 'bg-amber-200 ring-4 ring-white scale-95',
    baseFreq: 261.63,
    label: { yue: '鋼琴', en: 'Piano' },
  },
  {
    id: 'xylophone',
    emoji: '🎶',
    animalEmoji: '🐰',
    colorClass: 'bg-emerald-400 border-emerald-600 text-emerald-950',
    activeClass: 'bg-emerald-300 ring-4 ring-white scale-95',
    baseFreq: 523.25,
    label: { yue: '木琴', en: 'Xylo' },
  },
  {
    id: 'tambourine',
    emoji: '🪘',
    animalEmoji: '🐶',
    colorClass: 'bg-sky-400 border-sky-600 text-white',
    activeClass: 'bg-sky-300 ring-4 ring-white scale-95',
    baseFreq: 660,
    label: { yue: '鈴鼓', en: 'Shaker' },
  },
  {
    id: 'bell',
    emoji: '🔔',
    animalEmoji: '🐥',
    colorClass: 'bg-purple-400 border-purple-600 text-white',
    activeClass: 'bg-purple-300 ring-4 ring-white scale-95',
    baseFreq: 1046.5,
    label: { yue: '叮叮', en: 'Bell' },
  },
];

export interface BandSongStep {
  inst: BandInstrumentId;
  freq?: number;
}

export interface BandSongDef {
  id: string;
  emoji: string;
  title: { yue: string; en: string };
  steps: BandSongStep[];
}

export const BAND_SONGS: BandSongDef[] = [
  {
    id: 'twinkle',
    emoji: '⭐',
    title: { yue: '小星星', en: 'Twinkle' },
    steps: [
      { inst: 'piano', freq: 261.63 },
      { inst: 'piano', freq: 261.63 },
      { inst: 'xylophone', freq: 392.0 },
      { inst: 'xylophone', freq: 392.0 },
      { inst: 'bell', freq: 440.0 },
      { inst: 'bell', freq: 440.0 },
      { inst: 'xylophone', freq: 392.0 },
      { inst: 'drum' },
    ],
  },
  {
    id: 'parade',
    emoji: '🎉',
    title: { yue: '動物進行曲', en: 'Animal March' },
    steps: [
      { inst: 'drum' },
      { inst: 'tambourine' },
      { inst: 'piano', freq: 293.66 },
      { inst: 'drum' },
      { inst: 'xylophone', freq: 587.33 },
      { inst: 'tambourine' },
      { inst: 'bell', freq: 987.77 },
      { inst: 'drum' },
    ],
  },
  {
    id: 'rainbow',
    emoji: '🌈',
    title: { yue: '彩虹跳跳', en: 'Rainbow Hop' },
    steps: [
      { inst: 'piano', freq: 261.63 },
      { inst: 'piano', freq: 329.63 },
      { inst: 'xylophone', freq: 392.0 },
      { inst: 'bell', freq: 523.25 },
      { inst: 'xylophone', freq: 392.0 },
      { inst: 'piano', freq: 329.63 },
      { inst: 'tambourine' },
      { inst: 'drum' },
    ],
  },
];

export const BAND_FREE_MILESTONE = 12;

export function playBandInstrument(id: BandInstrumentId, freqOverride?: number): void {
  if (isAudioMuted()) return;
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  const trigger = () => {
    const now = ctx.currentTime;
    try {
      if (id === 'drum') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqOverride ?? 155, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      } else if (id === 'piano') {
        const f = freqOverride ?? 261.63;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      } else if (id === 'xylophone') {
        const f = freqOverride ?? 523.25;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.26, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (id === 'tambourine') {
        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.09));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.7;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(3800, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.1);
      } else {
        const f = freqOverride ?? 1046.5;
        [f, f * 1.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.09, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.44);
        });
      }
    } catch {
      // Ignore Web Audio errors on restricted contexts
    }
  };

  if (ctx.state === 'running') {
    trigger();
  } else {
    ctx.resume().then(trigger).catch(() => {});
  }
}

interface Props {
  mascot: MascotId;
  mode?: '1p' | '2p';
  paused?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export const RhythmBandGame: React.FC<Props> = ({
  mode = '1p',
  paused = false,
  onEarnStar,
}) => {
  const { lang, speak } = useLanguage();
  const [bandMode, setBandMode] = useState<'free' | 'follow'>('free');
  const [songIdx, setSongIdx] = useState(0);
  const [songStep, setSongStep] = useState(0);
  const [taps, setTaps] = useState(0);
  const [activeKeys, setActiveKeys] = useState<Record<string, boolean>>({});
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const tapTimersRef = useRef<Record<string, number>>({});

  const currentSong = BAND_SONGS[songIdx % BAND_SONGS.length];
  const expectedStep = bandMode === 'follow' ? currentSong.steps[songStep % currentSong.steps.length] : null;

  useEffect(() => {
    speak('rhythmband_intro', true);
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      Object.values(tapTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashBanner = useCallback((msg: string) => {
    setMilestoneBanner(msg);
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setMilestoneBanner(null);
    }, 1600);
  }, []);

  const handlePadDown = (inst: BandInstrumentDef, playerKey: string) => {
    if (paused) return;
    const isTarget = bandMode === 'follow' && expectedStep?.inst === inst.id;
    playBandInstrument(inst.id, isTarget ? expectedStep?.freq : undefined);

    const k = `${playerKey}-${inst.id}`;
    setActiveKeys((prev) => ({ ...prev, [k]: true }));
    if (tapTimersRef.current[k]) window.clearTimeout(tapTimersRef.current[k]);
    tapTimersRef.current[k] = window.setTimeout(() => {
      setActiveKeys((prev) => ({ ...prev, [k]: false }));
    }, 170);

    const nextTaps = taps + 1;
    setTaps(nextTaps);

    if (bandMode === 'free') {
      if (nextTaps % BAND_FREE_MILESTONE === 0) {
        playSuccessChime();
        onEarnStar();
        confetti({ particleCount: 45, spread: 65, origin: { y: 0.55 } });
        flashBanner(`⭐ ${tUi('bandMilestoneCheer', lang)}`);
      }
    } else if (isTarget) {
      const nextStep = songStep + 1;
      if (nextStep >= currentSong.steps.length) {
        playSuccessChime();
        onEarnStar();
        confetti({ particleCount: 70, spread: 75, origin: { y: 0.55 } });
        flashBanner(`🎉 ${currentSong.title[lang]} ⭐`);
        setSongStep(0);
      } else {
        setSongStep(nextStep);
      }
    }
  };

  const renderPadGrid = (playerKey: 'p1' | 'p2', compact: boolean) => (
    <div
      className={`grid gap-2 sm:gap-3 w-full h-full ${
        compact ? 'grid-cols-2 grid-rows-3' : 'grid-cols-2 sm:grid-cols-5'
      }`}
    >
      {BAND_INSTRUMENTS.map((inst, idx) => {
        const k = `${playerKey}-${inst.id}`;
        const pressed = Boolean(activeKeys[k]);
        const glowTarget = bandMode === 'follow' && expectedStep?.inst === inst.id;
        const testId = playerKey === 'p1' ? `band-pad-${inst.id}` : `band-pad-p2-${inst.id}`;
        return (
          <button
            key={k}
            type="button"
            data-testid={testId}
            onPointerDown={(e) => {
              e.stopPropagation();
              handlePadDown(inst, playerKey);
            }}
            className={`kid-btn relative flex flex-col items-center justify-center rounded-3xl border-4 font-black shadow-lg select-none touch-none cursor-pointer transition-transform ${
              compact && idx === 4 ? 'col-span-2' : ''
            } ${inst.colorClass} ${pressed ? inst.activeClass : ''} ${
              glowTarget ? 'ring-4 ring-yellow-300 scale-[1.04] animate-pulse' : ''
            }`}
          >
            {glowTarget && (
              <span className="absolute -top-2 -right-2 text-xl sm:text-2xl animate-bounce" aria-hidden="true">
                ⭐
              </span>
            )}
            <span className={`${compact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'} leading-none`}>
              {inst.animalEmoji}
            </span>
            <span className={`${compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'} leading-none mt-1`}>
              {inst.emoji}
            </span>
            <span className="text-xs sm:text-sm font-black mt-1">{inst.label[lang]}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="relative h-full w-full flex flex-col items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3 overflow-hidden bg-gradient-to-b from-amber-50 via-rose-50 to-purple-50">
      {/* Mode + Song Bar */}
      <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="band-mode-free"
            aria-pressed={bandMode === 'free'}
            onClick={() => {
              playPop(1);
              setBandMode('free');
            }}
            className={`kid-btn rounded-full px-3 py-1.5 text-xs sm:text-sm font-black border-2 cursor-pointer ${
              bandMode === 'free'
                ? 'bg-purple-500 border-purple-700 text-white shadow'
                : 'bg-white border-purple-200 text-purple-900'
            }`}
          >
            🎵 {tUi('bandModeFree', lang)}
          </button>
          <button
            type="button"
            data-testid="band-mode-follow"
            aria-pressed={bandMode === 'follow'}
            onClick={() => {
              playPop(2);
              setBandMode('follow');
              setSongStep(0);
            }}
            className={`kid-btn rounded-full px-3 py-1.5 text-xs sm:text-sm font-black border-2 cursor-pointer ${
              bandMode === 'follow'
                ? 'bg-amber-400 border-amber-600 text-amber-950 shadow'
                : 'bg-white border-amber-300 text-amber-900'
            }`}
          >
            ✨ {tUi('bandModeFollow', lang)}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {bandMode === 'follow' && (
            <div className="flex items-center gap-1">
              {BAND_SONGS.map((song, idx) => (
                <button
                  key={song.id}
                  type="button"
                  aria-pressed={idx === songIdx}
                  onClick={() => {
                    playPop(idx + 1);
                    setSongIdx(idx);
                    setSongStep(0);
                  }}
                  className={`kid-btn rounded-full px-2.5 py-1 text-xs font-black border-2 cursor-pointer ${
                    idx === songIdx
                      ? 'bg-sky-500 border-sky-700 text-white'
                      : 'bg-white border-sky-200 text-sky-900'
                  }`}
                >
                  {song.emoji} {song.title[lang]}
                </button>
              ))}
            </div>
          )}
          <div className="inline-flex items-center gap-1 rounded-full bg-white/90 border-2 border-amber-200 px-3 py-1 font-black text-xs sm:text-sm text-amber-900">
            🥁 {bandMode === 'free' ? taps : `${songStep}/${currentSong.steps.length}`}
          </div>
        </div>
      </div>

      {/* Live non-blocking milestone banner */}
      {milestoneBanner && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-30 rounded-full bg-amber-300 border-4 border-white px-5 py-1.5 text-base sm:text-lg font-black text-amber-950 shadow-xl animate-bounce">
          {milestoneBanner}
        </div>
      )}

      {/* Main Stage: 1P wide or 2P split */}
      <div className="flex-1 min-h-0 w-full max-w-5xl flex items-stretch justify-center gap-3 py-1">
        {mode === '2p' ? (
          <>
            <div className="flex-1 min-w-0 flex flex-col gap-1 rounded-3xl bg-pink-100/75 border-4 border-pink-300 p-2 sm:p-3">
              <div className="text-center font-black text-xs sm:text-sm text-pink-800 shrink-0">
                🩷 {tUi('pinkSister', lang)}
              </div>
              <div className="flex-1 min-h-0">{renderPadGrid('p1', true)}</div>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1 rounded-3xl bg-yellow-100/75 border-4 border-yellow-300 p-2 sm:p-3">
              <div className="text-center font-black text-xs sm:text-sm text-amber-900 shrink-0">
                💛 {tUi('yellowSister', lang)}
              </div>
              <div className="flex-1 min-h-0">{renderPadGrid('p2', true)}</div>
            </div>
          </>
        ) : (
          <div className="w-full h-full max-h-[420px] self-center">{renderPadGrid('p1', false)}</div>
        )}
      </div>
    </div>
  );
};
