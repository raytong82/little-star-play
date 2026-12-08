import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Home, Pause, Play, RotateCw, Star } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from './Mascots';
import { playFanfare, playPop } from '../audio/sfx';
import { useIsCompactLandscape } from '../hooks/useWakeLock';

interface RoundCompleteOverlayProps {
  mascot: MascotId;
  starsEarned: number;
  title?: string;
  subtitle?: string;
  autoReplaySeconds?: number;
  onPlayAgain: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

const AUTO_REPLAY_KEY = 'little_star_auto_replay_v1';

function loadAutoReplayPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(AUTO_REPLAY_KEY) !== 'false';
  } catch {
    return true;
  }
}

export const RoundCompleteOverlay: React.FC<RoundCompleteOverlayProps> = ({
  mascot,
  starsEarned,
  title,
  subtitle,
  autoReplaySeconds,
  onPlayAgain,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const compactLandscape = useIsCompactLandscape();
  const [autoEnabled, setAutoEnabled] = useState<boolean>(() => loadAutoReplayPref());
  const [secondsLeft, setSecondsLeft] = useState<number>(autoReplaySeconds ?? 0);

  useEffect(() => {
    playFanfare();
    speak('round_complete', false);
    confetti({
      particleCount: 90,
      spread: 80,
      origin: { y: 0.6 },
    });
  }, [speak]);

  useEffect(() => {
    setSecondsLeft(autoReplaySeconds ?? 0);
  }, [autoReplaySeconds]);

  useEffect(() => {
    if (!autoReplaySeconds || !autoEnabled) return;
    if (secondsLeft <= 0) {
      onPlayAgain();
      return;
    }
    const id = window.setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [autoReplaySeconds, autoEnabled, secondsLeft, onPlayAgain]);

  const toggleAutoReplay = (e: React.MouseEvent) => {
    e.stopPropagation();
    playPop(1);
    const next = !autoEnabled;
    setAutoEnabled(next);
    try {
      window.sessionStorage.setItem(AUTO_REPLAY_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-sky-900/45 backdrop-blur-sm p-3 sm:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className={`animate-pop-in w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-b from-yellow-50 to-white border-4 border-yellow-400 shadow-2xl text-center ${
          compactLandscape ? 'p-4' : 'p-5 sm:p-8'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <MascotSvg id={mascot} mood="cheer" size={compactLandscape ? 72 : 120} />
        </div>

        <div className="flex justify-center gap-2 my-1.5 sm:my-2.5">
          {Array.from({ length: Math.min(starsEarned, 5) }).map((_, i) => (
            <Star
              key={i}
              className={`${
                compactLandscape ? 'w-7 h-7' : 'w-10 h-10 sm:w-12 sm:h-12'
              } fill-yellow-400 text-amber-500 animate-bounce`}
              style={{ animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>

        <h2
          className={`${
            compactLandscape ? 'text-xl mb-1.5' : 'text-2xl sm:text-4xl mb-2'
          } font-black text-amber-600`}
        >
          {title ?? (lang === 'yue' ? '好叻呀！贏到星星！' : 'Yay! You Did It!')}
        </h2>

        {subtitle && (
          <div
            className={`inline-flex items-center justify-center rounded-full bg-purple-100 border-2 border-purple-300 text-purple-900 font-black px-4 py-1 ${
              compactLandscape ? 'text-sm mb-2.5' : 'text-base sm:text-xl mb-4'
            }`}
          >
            {subtitle}
          </div>
        )}

        {autoReplaySeconds && autoReplaySeconds > 0 && (
          <div className="mb-3">
            <button
              type="button"
              onClick={toggleAutoReplay}
              className={`kid-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs sm:text-sm font-black border-2 cursor-pointer ${
                autoEnabled
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              {autoEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {autoEnabled
                  ? `🔁 ${tUi('autoReplayIn', lang)} ${secondsLeft}s`
                  : `⏸️ ${tUi('autoReplayPaused', lang)}`}
              </span>
            </button>
          </div>
        )}

        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4 ${subtitle ? '' : 'mt-2'}`}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAutoEnabled(false);
              playPop(3);
              onOpenPhotoBooth();
            }}
            className={`kid-btn flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black border-4 border-pink-600 cursor-pointer ${
              compactLandscape ? 'text-base py-2.5 px-3' : 'text-lg sm:text-xl py-4 sm:py-5 px-4'
            }`}
          >
            <Camera className={compactLandscape ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'} />
            <span>{tUi('takeSelfieReward', lang)}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAutoEnabled(false);
              playPop(2);
              onPlayAgain();
            }}
            className={`kid-btn flex items-center justify-center gap-2 rounded-3xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black border-4 border-emerald-500 cursor-pointer ${
              compactLandscape ? 'text-base py-2.5 px-3' : 'text-lg sm:text-xl py-4 sm:py-5 px-4'
            }`}
          >
            <RotateCw className={compactLandscape ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'} />
            <span>{tUi('playAgain', lang)}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setAutoEnabled(false);
            playPop(1);
            onGoHome();
          }}
          className={`kid-btn w-full flex items-center justify-center gap-2 rounded-3xl bg-sky-400 hover:bg-sky-300 text-white font-black border-4 border-sky-500 cursor-pointer ${
            compactLandscape ? 'mt-2.5 text-base py-2.5 px-3' : 'mt-3 sm:mt-4 text-lg sm:text-xl py-3.5 sm:py-4 px-4'
          }`}
        >
          <Home className={compactLandscape ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'} />
          <span>{tUi('backToMain', lang)}</span>
        </button>
      </div>
    </div>
  );
};
