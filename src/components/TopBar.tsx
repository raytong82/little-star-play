import React from 'react';
import { ArrowLeft, Star, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';

interface TopBarProps {
  showBack: boolean;
  onRequestBack: () => void;
  totalStars: number;
  title?: string;
}

export const TopBar: React.FC<TopBarProps> = ({
  showBack,
  onRequestBack,
  totalStars,
  title,
}) => {
  const { lang, muted, setLanguage, toggleMute, replayPrompt, currentPrompt } = useLanguage();

  return (
    <header className="relative z-30 flex items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-3 bg-white/85 backdrop-blur-md shadow-sm border-b-2 border-sky-200">
      {/* Left: Back button or App Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {showBack ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(0);
              onRequestBack();
            }}
            className="kid-btn flex items-center gap-1.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-extrabold px-3.5 py-2.5 sm:px-5 sm:py-3 text-base sm:text-lg border-2 border-amber-500 cursor-pointer"
            aria-label={tUi('leaveBtn', lang)}
          >
            <ArrowLeft className="w-6 h-6 stroke-[3]" />
            <span className="hidden sm:inline">{tUi('leaveBtn', lang)}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-2xl sm:text-3xl" aria-hidden="true">⭐</span>
            <h1 className="font-black text-lg sm:text-2xl text-sky-700 truncate">
              {tUi('appTitle', lang)}
            </h1>
          </div>
        )}

        {showBack && title && (
          <span className="font-black text-lg sm:text-2xl text-sky-800 truncate">
            {title}
          </span>
        )}
      </div>

      {/* Right: Replay Voice, Language Switcher, Mute, Stars */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {currentPrompt && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(2);
              replayPrompt();
            }}
            className="kid-btn flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 border-2 border-emerald-500 cursor-pointer"
            aria-label="Replay voice"
            title="Replay voice"
          >
            <RotateCcw className="w-6 h-6 stroke-[2.8]" />
          </button>
        )}

        {/* Instant Cantonese / English Toggle */}
        <div
          className="flex items-center rounded-2xl bg-sky-100 p-1 border-2 border-sky-300 shadow-inner"
          role="group"
          aria-label="Language switcher"
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(1);
              setLanguage('yue');
            }}
            className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl font-black text-sm sm:text-base transition-all cursor-pointer ${
              lang === 'yue'
                ? 'bg-sky-500 text-white shadow'
                : 'text-sky-700 hover:bg-sky-200/70'
            }`}
          >
            廣東話
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(2);
              setLanguage('en');
            }}
            className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl font-black text-sm sm:text-base transition-all cursor-pointer ${
              lang === 'en'
                ? 'bg-pink-500 text-white shadow'
                : 'text-pink-700 hover:bg-pink-100'
            }`}
          >
            EN
          </button>
        </div>

        {/* Mute Toggle */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            toggleMute();
          }}
          className={`kid-btn flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border-2 cursor-pointer ${
            muted
              ? 'bg-slate-200 text-slate-600 border-slate-400'
              : 'bg-violet-400 text-white border-violet-500'
          }`}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
        </button>

        {/* Star Counter */}
        <div className="flex items-center gap-1.5 rounded-2xl bg-yellow-100 border-2 border-yellow-400 px-3 py-1.5 sm:px-4 sm:py-2 shadow-sm">
          <Star className="w-5 h-5 sm:w-6 sm:h-6 fill-yellow-400 text-yellow-500" />
          <span className="font-black text-base sm:text-xl text-yellow-800">{totalStars}</span>
        </div>
      </div>
    </header>
  );
};
