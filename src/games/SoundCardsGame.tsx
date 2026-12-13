import React, { useEffect, useRef, useState } from 'react';
import { Home, Settings, Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { SessionSoundCard } from '../storage/sessionSoundCards';
import { MascotSvg } from '../components/Mascots';
import { SoundCardStudioModal } from '../components/SoundCardStudioModal';
import { playPop, unlockSfx } from '../audio/sfx';
import { stopAnimalAudio, stopVoice } from '../audio/audioManager';

interface SoundCardsGameProps {
  mascot: MascotId;
  cards: SessionSoundCard[];
  paused?: boolean;
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onDeleteSoundCard: (id: string) => void;
  onGoHome: () => void;
}

export const SoundCardsGame: React.FC<SoundCardsGameProps> = ({
  mascot,
  cards,
  paused = false,
  onAddSoundCard,
  onDeleteSoundCard,
  onGoHome,
}) => {
  const { lang, muted, setCurrentPrompt } = useLanguage();
  const [playingCardId, setPlayingCardId] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const stopCardAudio = () => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
  };

  useEffect(() => {
    setCurrentPrompt(null);
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
        activeAudioRef.current = null;
      }
    };
  }, [setCurrentPrompt]);

  useEffect(() => {
    if (muted || paused || studioOpen) {
      stopCardAudio();
      setPlayingCardId(null);
    }
  }, [muted, paused, studioOpen]);

  const handleOpenStudio = () => {
    playPop(2);
    stopVoice();
    stopAnimalAudio();
    stopCardAudio();
    setPlayingCardId(null);
    setStudioOpen(true);
  };

  const handlePlayCard = (card: SessionSoundCard) => {
    stopVoice();
    stopAnimalAudio();
    stopCardAudio();
    unlockSfx();

    setPlayingCardId(card.id);

    if (muted) {
      pulseTimerRef.current = window.setTimeout(() => {
        setPlayingCardId((curr) => (curr === card.id ? null : curr));
      }, 650);
      return;
    }

    const audio = new Audio(card.audioUrl);
    activeAudioRef.current = audio;

    const clearPlaying = () => {
      if (activeAudioRef.current === audio) {
        activeAudioRef.current = null;
      }
      setPlayingCardId((curr) => (curr === card.id ? null : curr));
    };

    audio.onended = clearPlaying;
    audio.onerror = clearPlaying;
    audio.play().catch(clearPlaying);
  };

  const gridClass =
    cards.length === 1
      ? 'grid-cols-1 max-w-sm'
      : cards.length === 2
        ? 'grid-cols-1 sm:grid-cols-2 max-w-2xl'
        : cards.length <= 4
          ? 'grid-cols-2 max-w-2xl'
          : 'grid-cols-2 sm:grid-cols-3 max-w-4xl';

  return (
    <>
      {cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full w-full max-w-xl mx-auto px-4 py-6 text-center">
          <div className="animate-pop-in w-full rounded-[2.5rem] bg-white/95 border-4 border-rose-200 shadow-xl p-6 sm:p-8 flex flex-col items-center gap-4">
            <MascotSvg id={mascot} mood="happy" size={110} />

            <span className="inline-flex items-center rounded-full bg-rose-100 text-rose-700 font-black text-xs sm:text-sm px-3.5 py-1 border border-rose-200">
              🔒 {tUi('sessionOnlyBadge', lang)}
            </span>

            <p className="text-lg sm:text-xl font-black text-slate-700 leading-relaxed">
              {tUi('noSoundCardsYet', lang)}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mt-2">
              <button
                type="button"
                data-testid="soundcards-open-settings-empty"
                onClick={handleOpenStudio}
                className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black text-lg py-4 px-5 border-4 border-pink-600 cursor-pointer"
              >
                <Settings className="w-6 h-6" />
                <span>{tUi('customizeSoundCards', lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPop(1);
                  onGoHome();
                }}
                className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-sky-400 hover:bg-sky-300 text-white font-black text-lg py-4 px-5 border-4 border-sky-500 cursor-pointer"
              >
                <Home className="w-6 h-6" />
                <span>{tUi('backToMain', lang)}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center h-full w-full max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-4 overflow-y-auto touch-pan-y">
          {/* Top Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 w-full max-w-4xl bg-white/90 rounded-3xl px-4 sm:px-5 py-2.5 sm:py-3 shadow-md border-4 border-rose-200 mb-4 shrink-0">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <MascotSvg id={mascot} mood={playingCardId ? 'cheer' : 'happy'} size={70} />
              <div className="flex flex-col items-start gap-1 min-w-0">
                <span className="text-lg sm:text-2xl font-black text-rose-950">
                  {tUi('tapCardToPlaySound', lang)}
                </span>
                <span className="inline-flex items-center rounded-full bg-rose-100 text-rose-700 font-black text-xs px-3 py-0.5 border border-rose-200">
                  🔒 {tUi('sessionOnlyBadge', lang)}
                </span>
              </div>
            </div>

            <button
              type="button"
              data-testid="soundcards-open-settings"
              onClick={handleOpenStudio}
              className="kid-btn ml-auto shrink-0 flex items-center justify-center gap-2 rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm sm:text-base py-2.5 px-4 border-2 sm:border-4 border-pink-600 cursor-pointer"
            >
              <Settings className="w-5 h-5 shrink-0" />
              <span>{tUi('customizeSoundCards', lang)}</span>
            </button>
          </div>

          {/* Sound Cards Grid */}
          <div className={`grid ${gridClass} gap-4 sm:gap-6 w-full my-auto pb-4`}>
            {cards.map((card) => {
              const isPlaying = playingCardId === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handlePlayCard(card)}
                  className={`kid-btn relative flex flex-col overflow-hidden rounded-[2rem] bg-white border-4 transition-all cursor-pointer ${
                    isPlaying
                      ? 'border-amber-400 ring-4 ring-amber-300 scale-[1.03] shadow-xl'
                      : 'border-rose-300 hover:border-rose-400'
                  }`}
                  aria-label={card.label || card.audioFileName || 'Sound card'}
                >
                  <div className="relative w-full aspect-square bg-rose-50 overflow-hidden">
                    <img
                      src={card.imageUrl}
                      alt={card.label || 'Uploaded sound card'}
                      className="w-full h-full object-cover"
                    />

                    {/* Speaker / Playing Indicator */}
                    <div className="absolute top-3 right-3">
                      {isPlaying && (
                        <span className="animate-sound-wave absolute inset-0 rounded-full bg-amber-400" />
                      )}
                      <span
                        className={`relative flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 shadow-md transition-colors ${
                          isPlaying
                            ? 'bg-amber-400 border-amber-500 text-amber-950'
                            : 'bg-white/90 border-rose-300 text-rose-500'
                        }`}
                      >
                        <Volume2 className="w-6 h-6" />
                      </span>
                    </div>
                  </div>

                  {card.label && (
                    <div className="w-full px-3 py-2.5 bg-gradient-to-r from-rose-50 to-amber-50 border-t-2 border-rose-100 font-black text-base sm:text-xl text-rose-950 truncate text-center">
                      {card.label}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {studioOpen && (
        <SoundCardStudioModal
          open={true}
          soundCards={cards}
          onAddSoundCard={onAddSoundCard}
          onDeleteSoundCard={onDeleteSoundCard}
          onClose={() => setStudioOpen(false)}
        />
      )}
    </>
  );
};
