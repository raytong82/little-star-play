import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Camera, Home, RotateCw, Star } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from './Mascots';
import { playFanfare, playPop } from '../audio/sfx';

interface RoundCompleteOverlayProps {
  mascot: MascotId;
  starsEarned: number;
  title?: string;
  subtitle?: string;
  onPlayAgain: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export const RoundCompleteOverlay: React.FC<RoundCompleteOverlayProps> = ({
  mascot,
  starsEarned,
  title,
  subtitle,
  onPlayAgain,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();

  useEffect(() => {
    playFanfare();
    speak('round_complete', false);
    confetti({
      particleCount: 90,
      spread: 80,
      origin: { y: 0.6 },
    });
  }, [speak]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-sky-900/45 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-[2.5rem] bg-gradient-to-b from-yellow-50 to-white border-4 border-yellow-400 shadow-2xl p-5 sm:p-8 text-center">
        <div className="flex justify-center mb-2">
          <MascotSvg id={mascot} mood="cheer" size={120} />
        </div>

        <div className="flex justify-center gap-2 my-2.5">
          {Array.from({ length: Math.min(starsEarned, 5) }).map((_, i) => (
            <Star
              key={i}
              className="w-10 h-10 sm:w-12 sm:h-12 fill-yellow-400 text-amber-500 animate-bounce"
              style={{ animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>

        <h2 className="text-2xl sm:text-4xl font-black text-amber-600 mb-2">
          {title ?? (lang === 'yue' ? '好叻呀！贏到星星！' : 'Yay! You Did It!')}
        </h2>

        {subtitle && (
          <div className="inline-flex items-center justify-center rounded-full bg-purple-100 border-2 border-purple-300 text-purple-900 font-black text-base sm:text-xl px-4 py-1.5 mb-5">
            {subtitle}
          </div>
        )}

        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 ${subtitle ? '' : 'mt-4'}`}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playPop(3);
              onOpenPhotoBooth();
            }}
            className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black text-lg sm:text-xl py-4 sm:py-5 px-4 border-4 border-pink-600 cursor-pointer"
          >
            <Camera className="w-6 h-6 sm:w-7 sm:h-7" />
            <span>{tUi('takeSelfieReward', lang)}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playPop(2);
              onPlayAgain();
            }}
            className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-lg sm:text-xl py-4 sm:py-5 px-4 border-4 border-emerald-500 cursor-pointer"
          >
            <RotateCw className="w-6 h-6 sm:w-7 sm:h-7" />
            <span>{tUi('playAgain', lang)}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            playPop(1);
            onGoHome();
          }}
          className="kid-btn mt-3 sm:mt-4 w-full flex items-center justify-center gap-2 rounded-3xl bg-sky-400 hover:bg-sky-300 text-white font-black text-lg sm:text-xl py-3.5 sm:py-4 px-4 border-4 border-sky-500 cursor-pointer"
        >
          <Home className="w-6 h-6 sm:w-7 sm:h-7" />
          <span>{tUi('backToMain', lang)}</span>
        </button>
      </div>
    </div>
  );
};
