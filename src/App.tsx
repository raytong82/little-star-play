import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { UiTextKey, tUi } from './i18n/translations';
import {
  GameId,
  MascotId,
  ProgressState,
  addStars,
  clampBubbleDuration,
  clampMemoryPairs,
  clampMemoryPreviewSeconds,
  clampSpotDiffSeconds,
  clampWhackShowSeconds,
  loadProgress,
  resetProgress,
  updateProgress,
} from './storage/progressStore';
import {
  SessionSoundCard,
  clearPersistedSessionSoundCards,
  createSessionSoundCard,
  loadPersistedSoundCards,
  removePersistedSessionSoundCard,
  revokeSessionSoundCardUrls,
} from './storage/sessionSoundCards';
import { clearAllPhotos } from './storage/photoDb';
import { clearAllCustomTokenVoices } from './storage/speechVoiceDb';
import { clearAllCustomSongVoices } from './storage/songVoiceDb';
import { resetSeatFit } from './storage/seatFitStore';
import { TopBar } from './components/TopBar';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { AUTO_REPLAY_KEY } from './components/RoundCompleteOverlay';
import { MultiTouchLayer } from './components/MultiTouchLayer';
import { AvatarCameraModal } from './components/AvatarCameraModal';
import { PhotoBoothModal } from './components/PhotoBoothModal';
import { ParentSettingsModal } from './components/ParentSettingsModal';
import { SpeechVoiceRecorderModal } from './components/SpeechVoiceRecorderModal';
import { SingVoiceRecorderModal } from './components/SingVoiceRecorderModal';
import { PhotoAlbumModal } from './pages/PhotoAlbumModal';
import { HOME_TAB_KEY, HomeScreen } from './pages/HomeScreen';
import { NumbersGame } from './games/NumbersGame';
import { ColorsGame } from './games/ColorsGame';
import { ShapesGame } from './games/ShapesGame';
import { ComparisonGame } from './games/ComparisonGame';
import { AnimalsGame } from './games/AnimalsGame';
import { MultiTouchParty } from './games/MultiTouchParty';
import { ButterflyColorGame } from './games/ButterflyColorGame';
import { MemoryGame } from './games/MemoryGame';
import { SoundCardsGame } from './games/SoundCardsGame';
import { WhackAMoleGame } from './games/WhackAMoleGame';
import { SpotDiffGame } from './games/SpotDiffGame';
import { BrushTeethGame } from './games/BrushTeethGame';
import { FingerMatchGame } from './games/FingerMatchGame';
import { PoseMatchGame } from './games/PoseMatchGame';
import { AirBubblesGame } from './games/AirBubblesGame';
import { FaceMatchGame } from './games/FaceMatchGame';
import { MagicBlowGame } from './games/MagicBlowGame';
import { FreezeDanceGame } from './games/FreezeDanceGame';
import { AirXylophoneGame } from './games/AirXylophoneGame';
import { FeedMascotGame } from './games/FeedMascotGame';
import { ColorHuntGame } from './games/ColorHuntGame';
import { BalloonPongGame } from './games/BalloonPongGame';
import { KeepyUppyGame } from './games/twin/KeepyUppyGame';
import { HighFiveGame } from './games/twin/HighFiveGame';
import { BubbleWashGame } from './games/twin/BubbleWashGame';
import { TwinDinosGame } from './games/twin/TwinDinosGame';
import { PassPresentGame } from './games/twin/PassPresentGame';
import { DuetBandGame } from './games/twin/DuetBandGame';
import { ShoutRocketGame } from './games/twin/ShoutRocketGame';
import { FaceTwinsGame } from './games/twin/FaceTwinsGame';
import { TwinPeekabooGame } from './games/twin/TwinPeekabooGame';
import { WiggleFreezeGame } from './games/twin/WiggleFreezeGame';
import { RowBoatGame } from './games/twin/RowBoatGame';
import { SillyHatStackGame } from './games/twin/SillyHatStackGame';
import { ButterflyLandingGame } from './games/twin/ButterflyLandingGame';
import { ButterflyCatchGame } from './games/twin/ButterflyCatchGame';
import { ReachFireworksGame } from './games/twin/ReachFireworksGame';
import { TiltFlyGame } from './games/twin/TiltFlyGame';
import { CatchStarsGame } from './games/twin/CatchStarsGame';
import { SingAlongGame } from './games/SingAlongGame';
import { TalkPlaceGame } from './games/TalkPlaceGame';
import { stopAnimalAudio, stopVoice } from './audio/audioManager';
import { stopAllMelody } from './audio/melodyPlayer';
import { clearSpeechTokenCache, stopSpeechSequence } from './audio/speechTokenPlayer';
import { playPop } from './audio/sfx';
import { useIsCompactLandscape, useWakeLock } from './hooks/useWakeLock';
import { useArOpacity } from './storage/arOpacityStore';

interface ModeOption {
  id: string;
  emoji: string;
  labelKey: UiTextKey;
}

const GAME_MODE_OPTIONS: Partial<Record<GameId, { defaultMode: string; options: ModeOption[] }>> = {
  butterflyland: {
    defaultMode: 'catch',
    options: [
      { id: 'catch', emoji: '🕸️', labelKey: 'modeCatch' },
      { id: 'land', emoji: '✋', labelKey: 'modeLand' },
    ],
  },
  balloonpong: {
    defaultMode: 'pong',
    options: [
      { id: 'pong', emoji: '🏓', labelKey: 'modePong' },
      { id: 'keepup', emoji: '🎈', labelKey: 'modeKeepUp' },
      { id: 'pass', emoji: '🎁', labelKey: 'modePass' },
    ],
  },
  catchstars: {
    defaultMode: 'hands',
    options: [
      { id: 'hands', emoji: '✋', labelKey: 'modeHands' },
      { id: 'tilt', emoji: '🙃', labelKey: 'modeTilt' },
    ],
  },
  facematch: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  feedmascot: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  freezedance: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  airxylophone: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  magicblow: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
};

const GAME_TITLE_KEYS: Record<GameId, UiTextKey> = {
  numbers: 'numbers',
  colors: 'colors',
  shapes: 'shapes',
  comparison: 'comparison',
  animals: 'animals',
  party: 'party',
  butterfly: 'butterfly',
  memory: 'memory',
  soundcards: 'soundcards',
  whack: 'whack',
  spotdiff: 'spotdiff',
  brushteeth: 'brushteeth',
  fingermatch: 'fingermatch',
  posematch: 'posematch',
  airbubbles: 'airbubbles',
  facematch: 'facematch',
  magicblow: 'magicblow',
  freezedance: 'freezedance',
  airxylophone: 'airxylophone',
  feedmascot: 'feedmascot',
  colorhunt: 'colorhunt',
  balloonpong: 'balloonpong',
  highfive: 'highfive',
  bubblewash: 'bubblewash',
  twinpeekaboo: 'twinpeekaboo',
  rowboat: 'rowboat',
  hatstack: 'hatstack',
  butterflyland: 'butterflyland',
  reachfireworks: 'reachfireworks',
  catchstars: 'catchstars',
  singalong: 'singalong',
  talkplace: 'talkplace',
};

const AppShell: React.FC = () => {
  const { lang, setCurrentPrompt } = useLanguage();
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [soundCards, setSoundCards] = useState<SessionSoundCard[]>([]);
  const deletedSoundCardIdsRef = useRef<Set<string>>(new Set());
  const resetEpochRef = useRef(0);
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [gameMode, setGameMode] = useState<string>('');
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [photoBoothOpen, setPhotoBoothOpen] = useState(false);
  const [photoAlbumOpen, setPhotoAlbumOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [voiceStudioOpen, setVoiceStudioOpen] = useState(false);
  const [singVoiceStudioOpen, setSingVoiceStudioOpen] = useState(false);
  const [albumRefreshKey, setAlbumRefreshKey] = useState(0);

  const { arOpacityPct, setArOpacityPct, resetArOpacityPct } = useArOpacity();
  const compactLandscape = useIsCompactLandscape();
  useWakeLock(activeGame !== null);

  // Hydrate persisted IndexedDB custom sound cards safely across StrictMode double-mounts
  useEffect(() => {
    let cancelled = false;
    const startEpoch = resetEpochRef.current;

    loadPersistedSoundCards().then((loaded) => {
      if (cancelled || resetEpochRef.current !== startEpoch) {
        loaded.forEach(revokeSessionSoundCardUrls);
        return;
      }
      const filtered = loaded.filter((c) => !deletedSoundCardIdsRef.current.has(c.id));
      loaded
        .filter((c) => deletedSoundCardIdsRef.current.has(c.id))
        .forEach(revokeSessionSoundCardUrls);
      if (filtered.length === 0) return;

      setSoundCards((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const toPrepend: SessionSoundCard[] = [];
        for (const card of filtered) {
          if (existingIds.has(card.id)) {
            revokeSessionSoundCardUrls(card);
          } else {
            toPrepend.push(card);
          }
        }
        return toPrepend.length > 0 ? [...toPrepend, ...prev] : prev;
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Protect against accidental browser Back button or closing the tab
  useEffect(() => {
    // Push a guard history entry so pressing Back triggers popstate instead of leaving immediately
    window.history.pushState({ littleStarGuard: true }, '');

    const handlePopState = () => {
      window.history.pushState({ littleStarGuard: true }, '');
      setExitModalOpen(true);
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  const handleEarnStar = useCallback((game: GameId) => {
    setProgress(addStars(game, 1));
  }, []);

  const handleSelectGame = useCallback((game: GameId, initialMode?: string) => {
    const def = GAME_MODE_OPTIONS[game]?.defaultMode ?? '';
    setGameMode(initialMode ?? def);
    setActiveGame(game);
  }, []);

  const handleSelectMascot = (mascot: MascotId) => {
    setProgress(updateProgress({ mascot }));
  };

  const handleSaveAvatar = (avatarDataUrl: string) => {
    setProgress(updateProgress({ avatarDataUrl }));
  };

  const handleChangeBubbleDuration = (seconds: number) => {
    setProgress(updateProgress({ bubbleDurationSeconds: clampBubbleDuration(seconds) }));
  };

  const handleChangeMemoryPairs = (pairs: number) => {
    setProgress(updateProgress({ memoryPairs: clampMemoryPairs(pairs) }));
  };

  const handleChangeMemoryPreviewSeconds = (seconds: number) => {
    setProgress(updateProgress({ memoryPreviewSeconds: clampMemoryPreviewSeconds(seconds) }));
  };

  const handleChangeWhackShowSeconds = (seconds: number) => {
    setProgress(updateProgress({ whackShowSeconds: clampWhackShowSeconds(seconds) }));
  };

  const handleChangeSpotDiffSeconds = (seconds: number) => {
    setProgress(updateProgress({ spotDiffSeconds: clampSpotDiffSeconds(seconds) }));
  };

  const handleChangeTalkPlaceSkipDemo = (skip: boolean) => {
    setProgress(updateProgress({ talkPlaceSkipDemo: skip }));
  };

  const handleAddSoundCard = async (imageFile: File, audioFile: File, label: string) => {
    const newCard = await createSessionSoundCard(imageFile, audioFile, label);
    setSoundCards((prev) => [...prev, newCard]);
  };

  const handleDeleteSoundCard = (id: string) => {
    deletedSoundCardIdsRef.current.add(id);
    setSoundCards((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) {
        revokeSessionSoundCardUrls(target);
      }
      return prev.filter((c) => c.id !== id);
    });
    void removePersistedSessionSoundCard(id);
  };

  const handleResetProgress = async () => {
    resetEpochRef.current++;
    deletedSoundCardIdsRef.current.clear();
    await clearAllPhotos();
    await clearAllCustomTokenVoices();
    await clearAllCustomSongVoices();
    await clearPersistedSessionSoundCards();
    clearSpeechTokenCache();
    try {
      window.localStorage.removeItem(AUTO_REPLAY_KEY);
      window.sessionStorage.removeItem(AUTO_REPLAY_KEY);
      window.localStorage.removeItem(HOME_TAB_KEY);
      window.sessionStorage.removeItem(HOME_TAB_KEY);
    } catch {
      // ignore storage errors
    }
    setProgress(resetProgress());
    resetArOpacityPct();
    resetSeatFit();
    setSoundCards((prev) => {
      prev.forEach(revokeSessionSoundCardUrls);
      return [];
    });
    setAlbumRefreshKey((k) => k + 1);
  };

  const handleConfirmGoHome = useCallback(() => {
    stopSpeechSequence();
    stopAllMelody();
    stopVoice();
    stopAnimalAudio();
    setCurrentPrompt(null);
    setExitModalOpen(false);
    setActiveGame(null);
    setGameMode('');
  }, [setCurrentPrompt]);

  const modeCfg = activeGame ? GAME_MODE_OPTIONS[activeGame] : undefined;
  const activeMode = gameMode || modeCfg?.defaultMode || '';
  const modeSelector = modeCfg ? (
    <div
      className="flex items-center gap-0.5 rounded-xl bg-sky-100 p-0.5 border-2 border-sky-300 shadow-inner shrink-0"
      role="group"
      aria-label="Game mode switcher"
    >
      {modeCfg.options.map((opt) => {
        const active = activeMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            title={tUi(opt.labelKey, lang)}
            aria-label={tUi(opt.labelKey, lang)}
            onClick={() => {
              if (active) return;
              playPop(2);
              stopSpeechSequence();
              stopAllMelody();
              stopVoice();
              stopAnimalAudio();
              setCurrentPrompt(null);
              setGameMode(opt.id);
            }}
            className={`px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-lg font-black text-[11px] sm:text-xs transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              active
                ? 'bg-sky-500 text-white shadow'
                : 'text-sky-800 hover:bg-sky-200/70'
            }`}
          >
            <span>{opt.emoji}</span>
            <span className="hidden sm:inline">{tUi(opt.labelKey, lang)}</span>
          </button>
        );
      })}
    </div>
  ) : undefined;

  return (
    <div className="flex flex-col w-full h-[100dvh] bg-gradient-to-b from-sky-100 via-sky-50 to-amber-50 overflow-hidden">
      <MultiTouchLayer />

      <TopBar
        showBack={activeGame !== null}
        onRequestBack={() => setExitModalOpen(true)}
        totalStars={progress.totalStars}
        title={activeGame ? tUi(GAME_TITLE_KEYS[activeGame], lang) : undefined}
        compactLandscape={compactLandscape && activeGame !== null}
        modeSelector={modeSelector}
      />

      <main className="relative flex-1 min-h-0 overflow-hidden">
        {activeGame === null && (
          <HomeScreen
            progress={progress}
            soundCardCount={soundCards.length}
            onSelectGame={handleSelectGame}
            onSelectMascot={handleSelectMascot}
            onOpenAvatarCamera={() => setAvatarModalOpen(true)}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onOpenPhotoAlbum={() => setPhotoAlbumOpen(true)}
            onOpenSettings={() => setSettingsModalOpen(true)}
          />
        )}

        {activeGame === 'numbers' && (
          <NumbersGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('numbers')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'colors' && (
          <ColorsGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('colors')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'shapes' && (
          <ShapesGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('shapes')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'comparison' && (
          <ComparisonGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('comparison')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'animals' && (
          <AnimalsGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('animals')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'party' && (
          <MultiTouchParty
            mascot={progress.mascot}
            durationSeconds={progress.bubbleDurationSeconds}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('party')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'butterfly' && (
          <ButterflyColorGame
            onEarnStar={() => handleEarnStar('butterfly')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'memory' && (
          <MemoryGame
            mascot={progress.mascot}
            pairCount={progress.memoryPairs}
            previewSeconds={progress.memoryPreviewSeconds}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('memory')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'soundcards' && (
          <SoundCardsGame
            mascot={progress.mascot}
            cards={soundCards}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onAddSoundCard={handleAddSoundCard}
            onDeleteSoundCard={handleDeleteSoundCard}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'singalong' && (
          <SingAlongGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen || voiceStudioOpen || singVoiceStudioOpen}
            onEarnStar={() => handleEarnStar('singalong')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'talkplace' && (
          <TalkPlaceGame
            mascot={progress.mascot}
            avatarDataUrl={progress.avatarDataUrl}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen || voiceStudioOpen || singVoiceStudioOpen}
            skipDemo={progress.talkPlaceSkipDemo}
            onChangeSkipDemo={handleChangeTalkPlaceSkipDemo}
            onEarnStar={() => handleEarnStar('talkplace')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'whack' && (
          <WhackAMoleGame
            mascot={progress.mascot}
            showSeconds={progress.whackShowSeconds}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('whack')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'spotdiff' && (
          <SpotDiffGame
            mascot={progress.mascot}
            durationSeconds={progress.spotDiffSeconds}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('spotdiff')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'brushteeth' && (
          <BrushTeethGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('brushteeth')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'fingermatch' && (
          <FingerMatchGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('fingermatch')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'posematch' && (
          <PoseMatchGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('posematch')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'airbubbles' && (
          <AirBubblesGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('airbubbles')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'facematch' &&
          (activeMode === '2p' ? (
            <FaceTwinsGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('facematch')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <FaceMatchGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('facematch')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'magicblow' &&
          (activeMode === '2p' ? (
            <ShoutRocketGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('magicblow')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <MagicBlowGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('magicblow')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'freezedance' &&
          (activeMode === '2p' ? (
            <WiggleFreezeGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('freezedance')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <FreezeDanceGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('freezedance')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'airxylophone' &&
          (activeMode === '2p' ? (
            <DuetBandGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('airxylophone')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <AirXylophoneGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('airxylophone')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'feedmascot' &&
          (activeMode === '2p' ? (
            <TwinDinosGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('feedmascot')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <FeedMascotGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('feedmascot')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'colorhunt' && (
          <ColorHuntGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('colorhunt')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'balloonpong' &&
          (activeMode === 'keepup' ? (
            <KeepyUppyGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('balloonpong')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : activeMode === 'pass' ? (
            <PassPresentGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('balloonpong')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <BalloonPongGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('balloonpong')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'highfive' && (
          <HighFiveGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('highfive')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'bubblewash' && (
          <BubbleWashGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('bubblewash')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'twinpeekaboo' && (
          <TwinPeekabooGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('twinpeekaboo')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'rowboat' && (
          <RowBoatGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('rowboat')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'hatstack' && (
          <SillyHatStackGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('hatstack')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'butterflyland' &&
          (activeMode === 'land' ? (
            <ButterflyLandingGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('butterflyland')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <ButterflyCatchGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('butterflyland')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}

        {activeGame === 'reachfireworks' && (
          <ReachFireworksGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('reachfireworks')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'catchstars' &&
          (activeMode === 'tilt' ? (
            <TiltFlyGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('catchstars')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ) : (
            <CatchStarsGame
              mascot={progress.mascot}
              paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
              onEarnStar={() => handleEarnStar('catchstars')}
              onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
              onGoHome={handleConfirmGoHome}
            />
          ))}
      </main>

      <ExitConfirmModal
        open={exitModalOpen}
        mascot={progress.mascot}
        onStay={() => setExitModalOpen(false)}
        onConfirmLeave={handleConfirmGoHome}
      />

      <AvatarCameraModal
        open={avatarModalOpen}
        currentAvatar={progress.avatarDataUrl}
        onSaveAvatar={handleSaveAvatar}
        onClose={() => setAvatarModalOpen(false)}
      />

      <PhotoBoothModal
        open={photoBoothOpen}
        defaultMascot={progress.mascot}
        onClose={() => setPhotoBoothOpen(false)}
        onPhotoSaved={() => setAlbumRefreshKey((k) => k + 1)}
      />

      <PhotoAlbumModal
        open={photoAlbumOpen}
        refreshKey={albumRefreshKey}
        onClose={() => setPhotoAlbumOpen(false)}
      />

      <ParentSettingsModal
        open={settingsModalOpen}
        bubbleDurationSeconds={progress.bubbleDurationSeconds}
        memoryPairs={progress.memoryPairs}
        memoryPreviewSeconds={progress.memoryPreviewSeconds}
        whackShowSeconds={progress.whackShowSeconds}
        spotDiffSeconds={progress.spotDiffSeconds}
        talkPlaceSkipDemo={progress.talkPlaceSkipDemo}
        arOpacityPct={arOpacityPct}
        soundCards={soundCards}
        onChangeBubbleDuration={handleChangeBubbleDuration}
        onChangeMemoryPairs={handleChangeMemoryPairs}
        onChangeMemoryPreviewSeconds={handleChangeMemoryPreviewSeconds}
        onChangeWhackShowSeconds={handleChangeWhackShowSeconds}
        onChangeSpotDiffSeconds={handleChangeSpotDiffSeconds}
        onChangeTalkPlaceSkipDemo={handleChangeTalkPlaceSkipDemo}
        onChangeArOpacityPct={setArOpacityPct}
        onAddSoundCard={handleAddSoundCard}
        onDeleteSoundCard={handleDeleteSoundCard}
        onOpenVoiceStudio={() => setVoiceStudioOpen(true)}
        onOpenSingVoiceStudio={() => setSingVoiceStudioOpen(true)}
        onResetProgress={handleResetProgress}
        onClose={() => setSettingsModalOpen(false)}
      />

      <SpeechVoiceRecorderModal
        open={voiceStudioOpen}
        onClose={() => setVoiceStudioOpen(false)}
      />

      <SingVoiceRecorderModal
        open={singVoiceStudioOpen}
        onClose={() => setSingVoiceStudioOpen(false)}
      />
    </div>
  );
};

export const App: React.FC = () => (
  <LanguageProvider>
    <AppShell />
  </LanguageProvider>
);

export default App;
