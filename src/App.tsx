import React, { useCallback, useEffect, useState } from 'react';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { UiTextKey, tUi } from './i18n/translations';
import {
  GameId,
  MascotId,
  ProgressState,
  addStars,
  clampMemoryPairs,
  clampMemoryPreviewSeconds,
  clampSpotDiffSeconds,
  clampWhackShowSeconds,
  loadProgress,
  loadSessionBubbleDuration,
  resetProgress,
  resetSessionBubbleDuration,
  saveSessionBubbleDuration,
  updateProgress,
} from './storage/progressStore';
import {
  SessionSoundCard,
  clearPersistedSessionSoundCards,
  createSessionSoundCard,
  loadSessionSoundCards,
  removePersistedSessionSoundCard,
  revokeSessionSoundCardUrls,
} from './storage/sessionSoundCards';
import { clearAllPhotos } from './storage/photoDb';
import { TopBar } from './components/TopBar';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { MultiTouchLayer } from './components/MultiTouchLayer';
import { AvatarCameraModal } from './components/AvatarCameraModal';
import { PhotoBoothModal } from './components/PhotoBoothModal';
import { ParentSettingsModal } from './components/ParentSettingsModal';
import { PhotoAlbumModal } from './pages/PhotoAlbumModal';
import { HomeScreen } from './pages/HomeScreen';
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
import { ReachFireworksGame } from './games/twin/ReachFireworksGame';
import { TiltFlyGame } from './games/twin/TiltFlyGame';
import { CatchStarsGame } from './games/twin/CatchStarsGame';
import { stopAnimalAudio, stopVoice } from './audio/audioManager';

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
  keepyuppy: 'keepyuppy',
  highfive: 'highfive',
  bubblewash: 'bubblewash',
  twindinos: 'twindinos',
  passpresent: 'passpresent',
  duetband: 'duetband',
  shoutrocket: 'shoutrocket',
  facetwins: 'facetwins',
  twinpeekaboo: 'twinpeekaboo',
  wigglefreeze: 'wigglefreeze',
  rowboat: 'rowboat',
  hatstack: 'hatstack',
  butterflyland: 'butterflyland',
  reachfireworks: 'reachfireworks',
  tiltfly: 'tiltfly',
  catchstars: 'catchstars',
};

const AppShell: React.FC = () => {
  const { lang, setCurrentPrompt } = useLanguage();
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [bubbleDurationSeconds, setBubbleDurationSeconds] = useState<number>(() =>
    loadSessionBubbleDuration(),
  );
  const [soundCards, setSoundCards] = useState<SessionSoundCard[]>(() =>
    loadSessionSoundCards(),
  );
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [photoBoothOpen, setPhotoBoothOpen] = useState(false);
  const [photoAlbumOpen, setPhotoAlbumOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [albumRefreshKey, setAlbumRefreshKey] = useState(0);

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

  const handleSelectMascot = (mascot: MascotId) => {
    setProgress(updateProgress({ mascot }));
  };

  const handleSaveAvatar = (avatarDataUrl: string) => {
    setProgress(updateProgress({ avatarDataUrl }));
  };

  const handleChangeBubbleDuration = (seconds: number) => {
    setBubbleDurationSeconds(saveSessionBubbleDuration(seconds));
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

  const handleAddSoundCard = async (imageFile: File, audioFile: File, label: string) => {
    const newCard = await createSessionSoundCard(imageFile, audioFile, label);
    setSoundCards((prev) => [...prev, newCard]);
  };

  const handleDeleteSoundCard = (id: string) => {
    setSoundCards((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) {
        revokeSessionSoundCardUrls(target);
      }
      return prev.filter((c) => c.id !== id);
    });
    removePersistedSessionSoundCard(id);
  };

  const handleResetProgress = async () => {
    await clearAllPhotos();
    setProgress(resetProgress());
    setBubbleDurationSeconds(resetSessionBubbleDuration());
    setSoundCards((prev) => {
      prev.forEach(revokeSessionSoundCardUrls);
      return [];
    });
    clearPersistedSessionSoundCards();
    setAlbumRefreshKey((k) => k + 1);
  };

  const handleConfirmGoHome = useCallback(() => {
    stopVoice();
    stopAnimalAudio();
    setCurrentPrompt(null);
    setExitModalOpen(false);
    setActiveGame(null);
  }, [setCurrentPrompt]);

  return (
    <div className="flex flex-col w-full h-[100dvh] bg-gradient-to-b from-sky-100 via-sky-50 to-amber-50 overflow-hidden">
      <MultiTouchLayer />

      <TopBar
        showBack={activeGame !== null}
        onRequestBack={() => setExitModalOpen(true)}
        totalStars={progress.totalStars}
        title={activeGame ? tUi(GAME_TITLE_KEYS[activeGame], lang) : undefined}
      />

      <main className="relative flex-1 min-h-0 overflow-hidden">
        {activeGame === null && (
          <HomeScreen
            progress={progress}
            soundCardCount={soundCards.length}
            onSelectGame={(g) => setActiveGame(g)}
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
            durationSeconds={bubbleDurationSeconds}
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
            onOpenSettings={() => setSettingsModalOpen(true)}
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

        {activeGame === 'facematch' && (
          <FaceMatchGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('facematch')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'magicblow' && (
          <MagicBlowGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('magicblow')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'freezedance' && (
          <FreezeDanceGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('freezedance')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'airxylophone' && (
          <AirXylophoneGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('airxylophone')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'feedmascot' && (
          <FeedMascotGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('feedmascot')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'colorhunt' && (
          <ColorHuntGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('colorhunt')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'balloonpong' && (
          <BalloonPongGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('balloonpong')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'keepyuppy' && (
          <KeepyUppyGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('keepyuppy')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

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

        {activeGame === 'twindinos' && (
          <TwinDinosGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('twindinos')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'passpresent' && (
          <PassPresentGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('passpresent')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'duetband' && (
          <DuetBandGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('duetband')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'shoutrocket' && (
          <ShoutRocketGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('shoutrocket')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'facetwins' && (
          <FaceTwinsGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('facetwins')}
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

        {activeGame === 'wigglefreeze' && (
          <WiggleFreezeGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('wigglefreeze')}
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

        {activeGame === 'butterflyland' && (
          <ButterflyLandingGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('butterflyland')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'reachfireworks' && (
          <ReachFireworksGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('reachfireworks')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'tiltfly' && (
          <TiltFlyGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('tiltfly')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}

        {activeGame === 'catchstars' && (
          <CatchStarsGame
            mascot={progress.mascot}
            paused={exitModalOpen || photoBoothOpen || settingsModalOpen}
            onEarnStar={() => handleEarnStar('catchstars')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onGoHome={handleConfirmGoHome}
          />
        )}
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
        bubbleDurationSeconds={bubbleDurationSeconds}
        memoryPairs={progress.memoryPairs}
        memoryPreviewSeconds={progress.memoryPreviewSeconds}
        whackShowSeconds={progress.whackShowSeconds}
        spotDiffSeconds={progress.spotDiffSeconds}
        soundCards={soundCards}
        onChangeBubbleDuration={handleChangeBubbleDuration}
        onChangeMemoryPairs={handleChangeMemoryPairs}
        onChangeMemoryPreviewSeconds={handleChangeMemoryPreviewSeconds}
        onChangeWhackShowSeconds={handleChangeWhackShowSeconds}
        onChangeSpotDiffSeconds={handleChangeSpotDiffSeconds}
        onAddSoundCard={handleAddSoundCard}
        onDeleteSoundCard={handleDeleteSoundCard}
        onResetProgress={handleResetProgress}
        onClose={() => setSettingsModalOpen(false)}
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
