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
import { computeSoundCardsLayout } from './soundCardsLayout';

interface SoundCardsGameProps {
  mascot: MascotId;
  cards: SessionSoundCard[];
  paused?: boolean;
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onImportSoundCards?: (file: File) => Promise<{ addedCount: number; skippedCount: number }>;
  onDeleteSoundCard: (id: string) => void;
  onGoHome: () => void;
}

export const SoundCardsGame: React.FC<SoundCardsGameProps> = ({
  mascot,
  cards,
  paused = false,
  onAddSoundCard,
  onImportSoundCards,
  onDeleteSoundCard,
  onGoHome,
}) => {
  const { lang, muted, setCurrentPrompt } = useLanguage();
  const [playingCardId, setPlayingCardId] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() => {
    if (typeof window === 'undefined') return { width: 1024, height: 768 };
    return { width: window.innerWidth, height: window.innerHeight };
  });

  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() => {
    if (typeof window === 'undefined') return { width: 800, height: 500 };
    return {
      width: Math.max(280, window.innerWidth - 32),
      height: Math.max(200, window.innerHeight - 170),
    };
  });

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

  const hasCards = cards.length > 0;
  useEffect(() => {
    const updateSizes = () => {
      setViewportSize((prev) =>
        prev.width === window.innerWidth && prev.height === window.innerHeight
          ? prev
          : { width: window.innerWidth, height: window.innerHeight },
      );
      const el = stageRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setStageSize((prev) =>
            Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
              ? prev
              : { width: rect.width, height: rect.height },
          );
        }
      }
    };

    updateSizes();
    const el = stageRef.current;
    const observer =
      el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSizes) : null;
    if (el && observer) {
      observer.observe(el);
    }
    window.addEventListener('resize', updateSizes);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSizes);
    };
  }, [hasCards]);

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

  const compactBanner = viewportSize.height < 520 || viewportSize.width < 460;
  const hasLabels = cards.some((c) => Boolean(c.label && c.label.trim()));
  const layout = computeSoundCardsLayout(
    stageSize.width,
    stageSize.height,
    cards.length,
    hasLabels,
  );

  return (
    <>
      {cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full w-full max-w-xl mx-auto px-4 py-3 sm:py-6 text-center overflow-hidden">
          <div className="animate-pop-in w-full rounded-[2rem] sm:rounded-[2.5rem] bg-white/95 border-4 border-rose-200 shadow-xl p-4 sm:p-8 flex flex-col items-center gap-3 sm:gap-4">
            <MascotSvg id={mascot} mood="happy" size={compactBanner ? 74 : 104} />

            <span className="inline-flex items-center rounded-full bg-rose-100 text-rose-700 font-black text-xs sm:text-sm px-3.5 py-1 border border-rose-200">
              🔒 {tUi('sessionOnlyBadge', lang)}
            </span>

            <p className="text-base sm:text-xl font-black text-slate-700 leading-relaxed">
              {tUi('noSoundCardsYet', lang)}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 w-full mt-1 sm:mt-2">
              <button
                type="button"
                data-testid="soundcards-open-settings-empty"
                onClick={handleOpenStudio}
                className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-pink-500 hover:bg-pink-400 text-white font-black text-base sm:text-lg py-3 sm:py-4 px-5 border-4 border-pink-600 cursor-pointer"
              >
                <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
                <span>{tUi('customizeSoundCards', lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playPop(1);
                  onGoHome();
                }}
                className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-sky-400 hover:bg-sky-300 text-white font-black text-base sm:text-lg py-3 sm:py-4 px-5 border-4 border-sky-500 cursor-pointer"
              >
                <Home className="w-5 h-5 sm:w-6 sm:h-6" />
                <span>{tUi('backToMain', lang)}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center h-full w-full max-w-6xl mx-auto px-2 sm:px-5 pt-2 sm:pt-3 pb-2 overflow-hidden">
          {/* Compact Top Banner */}
          <div
            data-testid="soundcards-banner"
            className="flex items-center justify-between gap-2 sm:gap-3 w-full max-w-5xl bg-white/90 rounded-2xl sm:rounded-3xl px-3 sm:px-4 py-1.5 sm:py-2 shadow-md border-2 sm:border-4 border-rose-200 mb-2 shrink-0"
          >
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <MascotSvg
                id={mascot}
                mood={playingCardId ? 'cheer' : 'happy'}
                size={compactBanner ? 40 : 54}
              />
              <div className="flex flex-col items-start gap-0.5 min-w-0">
                <span className="text-sm sm:text-xl font-black text-rose-950 leading-tight truncate max-w-full">
                  {tUi('tapCardToPlaySound', lang)}
                </span>
                <span className="inline-flex items-center rounded-full bg-rose-100 text-rose-700 font-black text-[10px] sm:text-xs px-2 sm:px-2.5 py-0.5 border border-rose-200 truncate max-w-full">
                  🔒 {tUi('sessionOnlyBadge', lang)}
                </span>
              </div>
            </div>

            <button
              type="button"
              data-testid="soundcards-open-settings"
              onClick={handleOpenStudio}
              className="kid-btn shrink-0 whitespace-nowrap flex items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-pink-500 hover:bg-pink-400 text-white font-black text-xs sm:text-base py-1.5 sm:py-2 px-2.5 sm:px-4 border-2 sm:border-4 border-pink-600 cursor-pointer"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>{tUi('customizeSoundCards', lang)}</span>
            </button>
          </div>

          {/* Non-Scrolling Responsive Sound Cards Stage */}
          <div
            ref={stageRef}
            data-testid="soundcards-stage"
            className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden"
          >
            <div
              data-testid="soundcards-grid"
              className="flex flex-wrap items-center justify-center content-center"
              style={{
                width: Math.min(stageSize.width, layout.gridWidth + 2),
                gap: layout.gap,
              }}
            >
              {cards.map((card) => {
                const isPlaying = playingCardId === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`soundcard-tile-${card.id}`}
                    onClick={() => handlePlayCard(card)}
                    style={{
                      width: layout.cardWidth,
                      height: layout.cardHeight,
                      borderWidth: layout.borderWidth,
                      borderRadius: layout.borderRadius,
                    }}
                    className={`kid-btn relative flex flex-col overflow-hidden bg-white transition-all cursor-pointer shrink-0 ${
                      isPlaying
                        ? 'border-amber-400 ring-4 ring-amber-300 scale-[1.03] shadow-xl'
                        : 'border-rose-300 hover:border-rose-400'
                    }`}
                    aria-label={card.label || card.audioFileName || 'Sound card'}
                  >
                    <div className="relative flex-1 min-h-0 w-full bg-rose-50 overflow-hidden">
                      <img
                        src={card.imageUrl}
                        alt={card.label || 'Uploaded sound card'}
                        className="w-full h-full object-cover"
                      />

                      {/* Speaker / Playing Indicator */}
                      <div
                        className="absolute"
                        style={{ top: layout.badgeOffset, right: layout.badgeOffset }}
                      >
                        {isPlaying && (
                          <span className="animate-sound-wave absolute inset-0 rounded-full bg-amber-400" />
                        )}
                        <span
                          style={{
                            width: layout.badgeSize,
                            height: layout.badgeSize,
                          }}
                          className={`relative flex items-center justify-center rounded-full border-2 shadow-md transition-colors ${
                            isPlaying
                              ? 'bg-amber-400 border-amber-500 text-amber-950'
                              : 'bg-white/90 border-rose-300 text-rose-500'
                          }`}
                        >
                          <Volume2
                            style={{
                              width: layout.badgeIconSize,
                              height: layout.badgeIconSize,
                            }}
                          />
                        </span>
                      </div>
                    </div>

                    {card.label && (
                      <div
                        style={{
                          height: layout.labelHeight,
                          fontSize: layout.labelFontPx,
                          paddingLeft: layout.labelPaddingX,
                          paddingRight: layout.labelPaddingX,
                        }}
                        className="shrink-0 w-full flex items-center justify-center bg-gradient-to-r from-rose-50 to-amber-50 border-t-2 border-rose-100 font-black text-rose-950 truncate text-center"
                      >
                        <span className="truncate">{card.label}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {studioOpen && (
        <SoundCardStudioModal
          open={true}
          soundCards={cards}
          onAddSoundCard={onAddSoundCard}
          onImportSoundCards={onImportSoundCards}
          onDeleteSoundCard={onDeleteSoundCard}
          onClose={() => setStudioOpen(false)}
        />
      )}
    </>
  );
};
