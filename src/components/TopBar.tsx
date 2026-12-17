import React from 'react';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import { useFullscreen } from '../hooks/useFullscreen';

interface TopBarProps {
  showBack: boolean;
  onRequestBack: () => void;
  totalStars: number;
  title?: string;
  compactLandscape?: boolean;
  modeSelector?: React.ReactNode;
  onRequestSettings?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  showBack,
  onRequestBack,
  totalStars,
  title,
  compactLandscape = false,
  modeSelector,
  onRequestSettings,
}) => {
  const { lang, muted, setLanguage, toggleMute, replayPrompt, currentPrompt } = useLanguage();
  const { canFullscreen, isFullscreen, toggleFullscreen } = useFullscreen();

  return (
    <header
      className={`relative z-30 flex items-center justify-between gap-1.5 sm:gap-3 bg-white/90 backdrop-blur-md shadow-sm border-b-2 border-sky-200 w-full ${
        compactLandscape ? 'px-2 py-0.5' : 'px-2 py-1.5 sm:px-5 sm:py-2.5'
      }`}
    >
      {/* Left: Back button or compact App Title + optional inline mode selector */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink overflow-hidden">
        {showBack ? (
          <button
            type="button"
            onClick={() => {
              playPop(0);
              onRequestBack();
            }}
            className={`kid-btn flex items-center justify-center gap-1 rounded-xl sm:rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-extrabold border-2 border-amber-500 cursor-pointer shrink-0 ${
              compactLandscape ? 'px-2 py-1 text-xs' : 'px-2.5 py-2 sm:px-4 sm:py-2.5 text-sm sm:text-lg'
            }`}
            aria-label={tUi('leaveBtn', lang)}
          >
            <ArrowLeft className={compactLandscape ? 'w-4 h-4 stroke-[3]' : 'w-5 h-5 sm:w-6 sm:h-6 stroke-[3]'} />
            {!compactLandscape && <span className="hidden md:inline">{tUi('leaveBtn', lang)}</span>}
          </button>
        ) : (
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <span className="text-xl sm:text-3xl shrink-0" aria-hidden="true">⭐</span>
            <h1 className="font-black text-sm sm:text-xl md:text-2xl text-sky-700 truncate">
              {tUi('appTitle', lang)}
            </h1>
          </div>
        )}

        {showBack && title && (
          <span
            className={`hidden sm:inline font-black text-sky-800 truncate ${
              compactLandscape ? 'text-sm md:text-base max-w-[140px]' : 'text-base md:text-2xl'
            }`}
          >
            {title}
          </span>
        )}

        {showBack && modeSelector && <div className="min-w-0 overflow-x-auto">{modeSelector}</div>}
      </div>

      {/* Right: Replay Voice, Language Switcher, Fullscreen, Settings, Mute, Stars */}
      <div className={`flex items-center shrink-0 ${compactLandscape ? 'gap-1' : 'gap-1 sm:gap-2.5'}`}>
        {currentPrompt && (
          <button
            type="button"
            onClick={() => {
              playPop(2);
              replayPrompt();
            }}
            className={`kid-btn flex items-center justify-center rounded-xl sm:rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 border-2 border-emerald-500 cursor-pointer shrink-0 ${
              compactLandscape ? 'w-8 h-8' : 'w-9 h-9 sm:w-11 sm:h-11'
            }`}
            aria-label="Replay voice"
            title="Replay voice"
          >
            <RotateCcw className={compactLandscape ? 'w-4 h-4 stroke-[2.8]' : 'w-4 h-4 sm:w-5 sm:h-5 stroke-[2.8]'} />
          </button>
        )}

        {/* Instant Cantonese / English Toggle */}
        <div
          className="flex items-center rounded-xl sm:rounded-2xl bg-sky-100 p-0.5 sm:p-1 border-2 border-sky-300 shadow-inner shrink-0"
          role="group"
          aria-label="Language switcher"
        >
          <button
            type="button"
            onClick={() => {
              playPop(1);
              setLanguage('yue');
            }}
            className={`rounded-lg sm:rounded-xl font-black transition-all cursor-pointer whitespace-nowrap ${
              compactLandscape ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 sm:px-3 sm:py-1.5 text-xs sm:text-base'
            } ${
              lang === 'yue'
                ? 'bg-sky-500 text-white shadow'
                : 'text-sky-700 hover:bg-sky-200/70'
            }`}
          >
            <span className="sm:hidden">粵</span>
            <span className="hidden sm:inline">廣東話</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playPop(2);
              setLanguage('en');
            }}
            className={`rounded-lg sm:rounded-xl font-black transition-all cursor-pointer whitespace-nowrap ${
              compactLandscape ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 sm:px-3 sm:py-1.5 text-xs sm:text-base'
            } ${
              lang === 'en'
                ? 'bg-pink-500 text-white shadow'
                : 'text-pink-700 hover:bg-pink-100'
            }`}
          >
            EN
          </button>
        </div>

        {/* Fullscreen Toggle (Main Page) */}
        {!showBack && canFullscreen && (
          <button
            type="button"
            onClick={() => {
              playPop(2);
              toggleFullscreen();
            }}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? tUi('exitFullscreen', lang) : tUi('toggleFullscreen', lang)}
            title={isFullscreen ? tUi('exitFullscreen', lang) : tUi('toggleFullscreen', lang)}
            className={`kid-btn flex items-center justify-center gap-1 rounded-xl sm:rounded-2xl border-2 cursor-pointer shrink-0 h-9 sm:h-11 px-2 sm:px-2.5 md:px-3 transition-all ${
              isFullscreen
                ? 'bg-teal-500 text-white border-teal-600 shadow'
                : 'bg-sky-100 hover:bg-sky-200 text-sky-800 border-sky-300'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            ) : (
              <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            )}
            <span className="hidden md:inline font-black text-xs sm:text-sm whitespace-nowrap">
              {isFullscreen ? tUi('exitFullscreen', lang) : tUi('toggleFullscreen', lang)}
            </span>
          </button>
        )}

        {/* Fixed Parent Settings Button (Home Page) */}
        {!showBack && onRequestSettings && (
          <button
            type="button"
            data-testid="topbar-settings-btn"
            onClick={() => {
              playPop(2);
              onRequestSettings();
            }}
            aria-label={tUi('parentSettings', lang)}
            title={tUi('parentSettings', lang)}
            className="kid-btn flex items-center justify-center gap-1 rounded-xl sm:rounded-2xl bg-white hover:bg-slate-50 text-slate-700 border-2 border-slate-300 cursor-pointer shrink-0 h-9 sm:h-11 px-2 sm:px-2.5 md:px-3"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600 shrink-0" />
            <span className="hidden md:inline font-black text-xs sm:text-sm whitespace-nowrap">
              {tUi('settingsBtn', lang)}
            </span>
          </button>
        )}

        {/* Mute Toggle */}
        <button
          type="button"
          onClick={() => {
            toggleMute();
          }}
          className={`kid-btn flex items-center justify-center rounded-xl sm:rounded-2xl border-2 cursor-pointer shrink-0 ${
            compactLandscape ? 'w-8 h-8' : 'w-9 h-9 sm:w-11 sm:h-11'
          } ${
            muted
              ? 'bg-slate-200 text-slate-600 border-slate-400'
              : 'bg-violet-400 text-white border-violet-500'
          }`}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
          ) : (
            <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
          )}
        </button>

        {/* Star Counter */}
        <div
          className={`flex items-center gap-1 rounded-xl sm:rounded-2xl bg-yellow-100 border-2 border-yellow-400 shadow-sm shrink-0 ${
            compactLandscape ? 'px-1.5 py-0.5' : 'px-2 py-1 sm:px-3 sm:py-1.5'
          }`}
        >
          <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-yellow-400 text-yellow-500 shrink-0" />
          <span className={`font-black text-yellow-800 ${compactLandscape ? 'text-xs' : 'text-xs sm:text-lg'}`}>
            {totalStars}
          </span>
        </div>
      </div>
    </header>
  );
};
