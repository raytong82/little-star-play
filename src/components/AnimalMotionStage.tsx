import React from 'react';
import { Language } from '../i18n/translations';

export interface AnimalMotionInfo {
  id: string;
  emoji: string;
  name: Record<Language, string>;
  onomatopoeia: Record<Language, string>;
  skyGradient: string;
  groundColor: string;
  props: [string, string, string];
}

interface AnimalMotionStageProps {
  animal: AnimalMotionInfo;
  lang: Language;
}

/**
 * Short animated motion showcase ("mini video" clip) played at the end of each
 * animal round while the real animal sound & voice play.
 */
export const AnimalMotionStage: React.FC<AnimalMotionStageProps> = ({ animal, lang }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4">
      <div className="animate-pop-in relative w-full max-w-lg rounded-[2.5rem] overflow-hidden border-4 border-white shadow-2xl">
        {/* Scenic Animated Habitat Stage */}
        <div
          className={`relative h-72 sm:h-80 w-full bg-gradient-to-b ${animal.skyGradient} flex flex-col items-center justify-center overflow-hidden`}
        >
          {/* Floating sun & clouds */}
          <span className="absolute top-4 left-6 text-4xl animate-float-slow">☀️</span>
          <span
            className="absolute top-6 right-8 text-4xl opacity-85 animate-float-slow"
            style={{ animationDelay: '0.8s' }}
          >
            ☁️
          </span>

          {/* Floating musical notes */}
          <span className="absolute top-12 left-1/4 text-3xl animate-bounce">🎵</span>
          <span
            className="absolute top-10 right-1/4 text-3xl animate-bounce"
            style={{ animationDelay: '0.35s' }}
          >
            🎶
          </span>

          {/* Pulsing sound wave rings behind the moving animal */}
          <div className="relative flex items-center justify-center">
            <div className="absolute w-36 h-36 rounded-full border-4 border-white/80 animate-sound-wave" />
            <div
              className="absolute w-36 h-36 rounded-full border-4 border-yellow-200/80 animate-sound-wave"
              style={{ animationDelay: '0.55s' }}
            />

            {/* Animated Moving Animal */}
            <div className="relative z-10 animate-animal-motion select-none">
              <span className="text-[7.5rem] sm:text-[8.5rem] leading-none drop-shadow-xl block">
                {animal.emoji}
              </span>
            </div>
          </div>

          {/* Speech Bubble with Animal Sound */}
          <div className="relative z-20 mt-2 rounded-full bg-white/95 border-4 border-amber-300 px-6 py-2 shadow-lg animate-bounce">
            <span className="font-black text-2xl sm:text-3xl text-amber-700">
              {animal.name[lang]} · {animal.onomatopoeia[lang]}
            </span>
          </div>

          {/* Ground / Habitat Floor with Props */}
          <div
            className={`absolute bottom-0 inset-x-0 h-14 ${animal.groundColor} flex items-center justify-around px-6`}
          >
            <span className="text-3xl">{animal.props[0]}</span>
            <span className="text-3xl">{animal.props[1]}</span>
            <span className="text-3xl">{animal.props[2]}</span>
          </div>
        </div>

        {/* Mini Video Progress Bar */}
        <div className="h-3 w-full bg-slate-200">
          <div className="h-full bg-gradient-to-r from-amber-400 via-pink-500 to-sky-500 animate-video-progress" />
        </div>
      </div>
    </div>
  );
};
