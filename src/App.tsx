import React, { useCallback, useEffect, useState } from 'react';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { UiTextKey, tUi } from './i18n/translations';
import {
  GameId,
  MascotId,
  ProgressState,
  addStars,
  loadProgress,
  resetProgress,
  updateProgress,
} from './storage/progressStore';
import { clearAllPhotos } from './storage/photoDb';
import { TopBar } from './components/TopBar';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { MultiTouchLayer } from './components/MultiTouchLayer';
import { AvatarCameraModal } from './components/AvatarCameraModal';
import { PhotoBoothModal } from './components/PhotoBoothModal';
import { PhotoAlbumModal } from './pages/PhotoAlbumModal';
import { HomeScreen } from './pages/HomeScreen';
import { NumbersGame } from './games/NumbersGame';
import { ColorsGame } from './games/ColorsGame';
import { ShapesGame } from './games/ShapesGame';
import { ComparisonGame } from './games/ComparisonGame';
import { AnimalsGame } from './games/AnimalsGame';
import { MultiTouchParty } from './games/MultiTouchParty';
import { ButterflyColorGame } from './games/ButterflyColorGame';
import { stopAnimalAudio, stopVoice } from './audio/audioManager';

const GAME_TITLE_KEYS: Record<GameId, UiTextKey> = {
  numbers: 'numbers',
  colors: 'colors',
  shapes: 'shapes',
  comparison: 'comparison',
  animals: 'animals',
  party: 'party',
  butterfly: 'butterfly',
};

const AppShell: React.FC = () => {
  const { lang, setCurrentPrompt } = useLanguage();
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [photoBoothOpen, setPhotoBoothOpen] = useState(false);
  const [photoAlbumOpen, setPhotoAlbumOpen] = useState(false);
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

  const handleResetProgress = async () => {
    await clearAllPhotos();
    setProgress(resetProgress());
    setAlbumRefreshKey((k) => k + 1);
  };

  const handleConfirmGoHome = () => {
    stopVoice();
    stopAnimalAudio();
    setCurrentPrompt(null);
    setExitModalOpen(false);
    setActiveGame(null);
  };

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
            onSelectGame={(g) => setActiveGame(g)}
            onSelectMascot={handleSelectMascot}
            onOpenAvatarCamera={() => setAvatarModalOpen(true)}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onOpenPhotoAlbum={() => setPhotoAlbumOpen(true)}
            onResetProgress={handleResetProgress}
          />
        )}

        {activeGame === 'numbers' && (
          <NumbersGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('numbers')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
          />
        )}

        {activeGame === 'colors' && (
          <ColorsGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('colors')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
          />
        )}

        {activeGame === 'shapes' && (
          <ShapesGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('shapes')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
          />
        )}

        {activeGame === 'comparison' && (
          <ComparisonGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('comparison')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
          />
        )}

        {activeGame === 'animals' && (
          <AnimalsGame
            mascot={progress.mascot}
            onEarnStar={() => handleEarnStar('animals')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
          />
        )}

        {activeGame === 'party' && (
          <MultiTouchParty onEarnStar={() => handleEarnStar('party')} />
        )}

        {activeGame === 'butterfly' && (
          <ButterflyColorGame
            onEarnStar={() => handleEarnStar('butterfly')}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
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
    </div>
  );
};

export const App: React.FC = () => (
  <LanguageProvider>
    <AppShell />
  </LanguageProvider>
);

export default App;
