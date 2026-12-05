import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Camera, RotateCw, Star } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from './Mascots';
import { playFanfare, playPop } from '../audio/sfx';

interface RoundCompleteOverlayProps {
  mascot: MascotId;
  starsEarned: number;
  onPlayAgain: () => void;
  onOpenPhotoBooth: () => void;
}

export const RoundCompleteOverlay: React.FC<RoundCompleteOverlayProps> = ({
  mascot,
  starsEarned,
  onPlayAgain,
  onOpenPhotoBooth,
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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-sky-900/45 backdrop-blur-sm p-4">
      <div className="animate-pop-in w-full max-w-lg rounded-[2.5rem] bg-gradient-to-b from-yellow-50 to-white border-4 border-yellow-400 shadow-2xl p-6 sm:p-8 text-center">
        <div className="flex justify-center mb-2">
          <MascotSvg id={mascot} mood="cheer" size={132} />
        </div>

        <div className="flex justify-center gap-2 my-3">
          {Array.from({ length: Math.min(starsEarned, 5) }).map((_, i) => (
            <Star
              key={i}
              className="w-10 h-10 sm:w-12 sm:h-12 fill-yellow-400 text-amber-500 animate-bounce"
              style={{ animationDelay: `${i * 90}ms` }}
            />
          ))}
        </div>

        <h2 className="text-3xl sm:text-4xl font-black text-amber-600 mb-6">
          {lang === 'yue' ? '好叻呀！贏到星星！' : 'Yay! You Did It!'}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(3);
              onOpenPhotoBooth();
            }}
            className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black text-xl py-5 px-4 border-4 border-pink-600 cursor-pointer"
          >
            <Camera className="w-7 h-7" />
            <span>{tUi('takeSelfieReward', lang)}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(2);
              onPlayAgain();
            }}
            className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xl py-5 px-4 border-4 border-emerald-500 cursor-pointer"
          >
            <RotateCw className="w-7 h-7" />
            <span>{tUi('playAgain', lang)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
