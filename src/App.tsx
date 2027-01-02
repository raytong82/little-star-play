import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { UiTextKey, tUi } from './i18n/translations';
import {
  GameId,
  MascotId,
  ProgressState,
  PuzzleDifficulty,
  addGamePlayDuration,
  addStars,
  clampBubbleDuration,
  clampDecorateOrnamentCount,
  clampMemoryPairs,
  clampMemoryPreviewSeconds,
  clampSpotDiffSeconds,
  clampWhackShowSeconds,
  enableAllGames,
  loadProgress,
  normalizePuzzleDifficulty,
  recordGameLaunch,
  resetGameOrder,
  resetGameStats,
  resetProgress,
  setGameOrder,
  toggleDecorateTheme,
  toggleDisabledGame,
  toggleFavoriteGame,
  updateProgress,
} from './storage/progressStore';
import {
  SessionSoundCard,
  clearPersistedSessionSoundCards,
  createSessionSoundCard,
  importSoundCardsBundle,
  loadPersistedSoundCards,
  removePersistedSessionSoundCard,
  revokeSessionSoundCardUrls,
} from './storage/sessionSoundCards';
import { clearAllPhotos } from './storage/photoDb';
import { clearAllVoiceMemories } from './storage/voiceEchoDb';
import { clearAllCustomTokenVoices } from './storage/speechVoiceDb';
import { clearAllCustomSongVoices } from './storage/songVoiceDb';
import { resetSeatFit } from './storage/seatFitStore';
import { GAME_BY_ID, HomeCategory } from './data/gameCatalog';
import { DECORATE_THEME_BY_ID, DecorateThemeId, isValidDecorateThemeId } from './data/decorateThemes';
import type { PhotoBoothDecorationOverlay } from './components/PhotoBoothModal';
import { TopBar } from './components/TopBar';
import { ExitConfirmModal } from './components/ExitConfirmModal';
import { AUTO_REPLAY_KEY } from './components/RoundCompleteOverlay';
import { MultiTouchLayer } from './components/MultiTouchLayer';
import { ParentGateModal } from './components/ParentGateModal';
import { ParentSettingsModal } from './components/ParentSettingsModal';
import { GameErrorBoundary } from './components/GameErrorBoundary';
import { MascotSvg } from './components/Mascots';
import { PhotoAlbumModal } from './pages/PhotoAlbumModal';
import { HOME_TAB_KEY, HomeScreen, loadHomeTab } from './pages/HomeScreen';
import { stopAnimalAudio, stopVoice } from './audio/audioManager';
import { stopAllMelody } from './audio/melodyPlayer';
import { clearSpeechTokenCache, stopSpeechSequence } from './audio/speechTokenPlayer';
import { installGlobalAudioUnlock, playPop } from './audio/sfx';
import { useIsCompactLandscape, useWakeLock } from './hooks/useWakeLock';
import { useArOpacity } from './storage/arOpacityStore';

// Lazy-loaded modals & games so homepage first load stays lightweight without camera/MediaPipe code
const AvatarCameraModal = lazy(() =>
  import('./components/AvatarCameraModal').then((m) => ({ default: m.AvatarCameraModal })),
);
const PhotoBoothModal = lazy(() =>
  import('./components/PhotoBoothModal').then((m) => ({ default: m.PhotoBoothModal })),
);
const SpeechVoiceRecorderModal = lazy(() =>
  import('./components/SpeechVoiceRecorderModal').then((m) => ({
    default: m.SpeechVoiceRecorderModal,
  })),
);
const SingVoiceRecorderModal = lazy(() =>
  import('./components/SingVoiceRecorderModal').then((m) => ({
    default: m.SingVoiceRecorderModal,
  })),
);

const QueueSlideGame = lazy(() =>
  import('./games/twin/QueueSlideGame').then((m) => ({ default: m.QueueSlideGame })),
);
const SharePicnicGame = lazy(() =>
  import('./games/twin/SharePicnicGame').then((m) => ({ default: m.SharePicnicGame })),
);
const TwinStarsGame = lazy(() =>
  import('./games/twin/TwinStarsGame').then((m) => ({ default: m.TwinStarsGame })),
);
const DecorateTurnGame = lazy(() =>
  import('./games/twin/DecorateTurnGame').then((m) => ({ default: m.DecorateTurnGame })),
);

const NumbersGame = lazy(() =>
  import('./games/NumbersGame').then((m) => ({ default: m.NumbersGame })),
);
const ColorsGame = lazy(() =>
  import('./games/ColorsGame').then((m) => ({ default: m.ColorsGame })),
);
const ShapesGame = lazy(() =>
  import('./games/ShapesGame').then((m) => ({ default: m.ShapesGame })),
);
const ComparisonGame = lazy(() =>
  import('./games/ComparisonGame').then((m) => ({ default: m.ComparisonGame })),
);
const AnimalsGame = lazy(() =>
  import('./games/AnimalsGame').then((m) => ({ default: m.AnimalsGame })),
);
const MultiTouchParty = lazy(() =>
  import('./games/MultiTouchParty').then((m) => ({ default: m.MultiTouchParty })),
);
const ButterflyColorGame = lazy(() =>
  import('./games/ButterflyColorGame').then((m) => ({ default: m.ButterflyColorGame })),
);
const MemoryGame = lazy(() =>
  import('./games/MemoryGame').then((m) => ({ default: m.MemoryGame })),
);
const SoundCardsGame = lazy(() =>
  import('./games/SoundCardsGame').then((m) => ({ default: m.SoundCardsGame })),
);
const WhackAMoleGame = lazy(() =>
  import('./games/WhackAMoleGame').then((m) => ({ default: m.WhackAMoleGame })),
);
const SpotDiffGame = lazy(() =>
  import('./games/SpotDiffGame').then((m) => ({ default: m.SpotDiffGame })),
);
const BrushTeethGame = lazy(() =>
  import('./games/BrushTeethGame').then((m) => ({ default: m.BrushTeethGame })),
);
const FingerMatchGame = lazy(() =>
  import('./games/FingerMatchGame').then((m) => ({ default: m.FingerMatchGame })),
);
const PoseMatchGame = lazy(() =>
  import('./games/PoseMatchGame').then((m) => ({ default: m.PoseMatchGame })),
);
const AirBubblesGame = lazy(() =>
  import('./games/AirBubblesGame').then((m) => ({ default: m.AirBubblesGame })),
);
const FaceMatchGame = lazy(() =>
  import('./games/FaceMatchGame').then((m) => ({ default: m.FaceMatchGame })),
);
const MagicBlowGame = lazy(() =>
  import('./games/MagicBlowGame').then((m) => ({ default: m.MagicBlowGame })),
);
const FreezeDanceGame = lazy(() =>
  import('./games/FreezeDanceGame').then((m) => ({ default: m.FreezeDanceGame })),
);
const AirXylophoneGame = lazy(() =>
  import('./games/AirXylophoneGame').then((m) => ({ default: m.AirXylophoneGame })),
);
const FeedMascotGame = lazy(() =>
  import('./games/FeedMascotGame').then((m) => ({ default: m.FeedMascotGame })),
);
const ColorHuntGame = lazy(() =>
  import('./games/ColorHuntGame').then((m) => ({ default: m.ColorHuntGame })),
);
const BalloonPongGame = lazy(() =>
  import('./games/BalloonPongGame').then((m) => ({ default: m.BalloonPongGame })),
);
const KeepyUppyGame = lazy(() =>
  import('./games/twin/KeepyUppyGame').then((m) => ({ default: m.KeepyUppyGame })),
);
const HighFiveGame = lazy(() =>
  import('./games/twin/HighFiveGame').then((m) => ({ default: m.HighFiveGame })),
);
const BubbleWashGame = lazy(() =>
  import('./games/twin/BubbleWashGame').then((m) => ({ default: m.BubbleWashGame })),
);
const TwinDinosGame = lazy(() =>
  import('./games/twin/TwinDinosGame').then((m) => ({ default: m.TwinDinosGame })),
);
const PassPresentGame = lazy(() =>
  import('./games/twin/PassPresentGame').then((m) => ({ default: m.PassPresentGame })),
);
const DuetBandGame = lazy(() =>
  import('./games/twin/DuetBandGame').then((m) => ({ default: m.DuetBandGame })),
);
const ShoutRocketGame = lazy(() =>
  import('./games/twin/ShoutRocketGame').then((m) => ({ default: m.ShoutRocketGame })),
);
const FaceTwinsGame = lazy(() =>
  import('./games/twin/FaceTwinsGame').then((m) => ({ default: m.FaceTwinsGame })),
);
const TwinPeekabooGame = lazy(() =>
  import('./games/twin/TwinPeekabooGame').then((m) => ({ default: m.TwinPeekabooGame })),
);
const WiggleFreezeGame = lazy(() =>
  import('./games/twin/WiggleFreezeGame').then((m) => ({ default: m.WiggleFreezeGame })),
);
const RowBoatGame = lazy(() =>
  import('./games/twin/RowBoatGame').then((m) => ({ default: m.RowBoatGame })),
);
const SillyHatStackGame = lazy(() =>
  import('./games/twin/SillyHatStackGame').then((m) => ({ default: m.SillyHatStackGame })),
);
const ButterflyLandingGame = lazy(() =>
  import('./games/twin/ButterflyLandingGame').then((m) => ({ default: m.ButterflyLandingGame })),
);
const ButterflyCatchGame = lazy(() =>
  import('./games/twin/ButterflyCatchGame').then((m) => ({ default: m.ButterflyCatchGame })),
);
const ReachFireworksGame = lazy(() =>
  import('./games/twin/ReachFireworksGame').then((m) => ({ default: m.ReachFireworksGame })),
);
const TiltFlyGame = lazy(() =>
  import('./games/twin/TiltFlyGame').then((m) => ({ default: m.TiltFlyGame })),
);
const CatchStarsGame = lazy(() =>
  import('./games/twin/CatchStarsGame').then((m) => ({ default: m.CatchStarsGame })),
);
const SingAlongGame = lazy(() =>
  import('./games/SingAlongGame').then((m) => ({ default: m.SingAlongGame })),
);
const TalkPlaceGame = lazy(() =>
  import('./games/TalkPlaceGame').then((m) => ({ default: m.TalkPlaceGame })),
);
const FingerTraceGame = lazy(() =>
  import('./games/FingerTraceGame').then((m) => ({ default: m.FingerTraceGame })),
);
const TwinPuzzleGame = lazy(() =>
  import('./games/TwinPuzzleGame').then((m) => ({ default: m.TwinPuzzleGame })),
);
const PizzaChefGame = lazy(() =>
  import('./games/twin/PizzaChefGame').then((m) => ({ default: m.PizzaChefGame })),
);
const SortTrainGame = lazy(() =>
  import('./games/SortTrainGame').then((m) => ({ default: m.SortTrainGame })),
);
const FlashlightHuntGame = lazy(() =>
  import('./games/twin/FlashlightHuntGame').then((m) => ({ default: m.FlashlightHuntGame })),
);
const AirPinchGame = lazy(() =>
  import('./games/twin/AirPinchGame').then((m) => ({ default: m.AirPinchGame })),
);
const RainbowBridgeGame = lazy(() =>
  import('./games/twin/RainbowBridgeGame').then((m) => ({ default: m.RainbowBridgeGame })),
);
const UmbrellaRescueGame = lazy(() =>
  import('./games/twin/UmbrellaRescueGame').then((m) => ({ default: m.UmbrellaRescueGame })),
);
const BugSwatGame = lazy(() =>
  import('./games/BugSwatGame').then((m) => ({ default: m.BugSwatGame })),
);
const NightFlyersGame = lazy(() =>
  import('./games/twin/NightFlyersGame').then((m) => ({ default: m.NightFlyersGame })),
);
const ArMasksGame = lazy(() =>
  import('./games/twin/ArMasksGame').then((m) => ({ default: m.ArMasksGame })),
);
const FrogTongueGame = lazy(() =>
  import('./games/FrogTongueGame').then((m) => ({ default: m.FrogTongueGame })),
);
const PeekLensGame = lazy(() =>
  import('./games/twin/PeekLensGame').then((m) => ({ default: m.PeekLensGame })),
);
const CareerPlayGame = lazy(() =>
  import('./games/twin/CareerPlayGame').then((m) => ({ default: m.CareerPlayGame })),
);
const VoiceEchoGame = lazy(() =>
  import('./games/VoiceEchoGame').then((m) => ({ default: m.VoiceEchoGame })),
);
const IceCreamShopGame = lazy(() =>
  import('./games/twin/IceCreamShopGame').then((m) => ({ default: m.IceCreamShopGame })),
);
const RhythmBandGame = lazy(() =>
  import('./games/RhythmBandGame').then((m) => ({ default: m.RhythmBandGame })),
);
const TidyUpGame = lazy(() =>
  import('./games/TidyUpGame').then((m) => ({ default: m.TidyUpGame })),
);
const HeadBoopGame = lazy(() =>
  import('./games/twin/HeadBoopGame').then((m) => ({ default: m.HeadBoopGame })),
);
const WeatherWardrobeGame = lazy(() =>
  import('./games/WeatherWardrobeGame').then((m) => ({ default: m.WeatherWardrobeGame })),
);

interface ModeOption {
  id: string;
  emoji: string;
  labelKey: UiTextKey;
}

const GAME_MODE_OPTIONS: Partial<Record<GameId, { defaultMode: string; options: ModeOption[] }>> = {
  twinstars: {
    defaultMode: 'turns',
    options: [
      { id: 'turns', emoji: '🔄', labelKey: 'modeTurns' },
      { id: 'coop', emoji: '🤝', labelKey: 'modeCoop' },
    ],
  },
  numbers: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  colors: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  shapes: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  comparison: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  animals: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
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
  fingertrace: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  twinpuzzle: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  sorttrain: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  flashlight: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  airpinch: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  nightflyers: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  armasks: {
    defaultMode: '2p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👨‍👩‍👧‍👦', labelKey: 'modeGroup' },
    ],
  },
  frogtongue: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  peeklens: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  careerplay: {
    defaultMode: '2p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👨‍👩‍👧‍👦', labelKey: 'modeGroup' },
    ],
  },
  memory: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  spotdiff: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  whack: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  icecream: {
    defaultMode: 'turns',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  rhythmband: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👥', labelKey: 'mode2P' },
    ],
  },
  tidyup: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
  headboop: {
    defaultMode: '2p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: '2p', emoji: '👨‍👩‍👧‍👦', labelKey: 'modeGroup' },
    ],
  },
  weatherdress: {
    defaultMode: '1p',
    options: [
      { id: '1p', emoji: '1️⃣', labelKey: 'mode1P' },
      { id: 'turns', emoji: '👭', labelKey: 'modeTurns' },
    ],
  },
};

const GameLoadingFallback: React.FC<{ mascot: MascotId }> = ({ mascot }) => {
  const { lang } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center h-full w-full gap-3 p-6">
      <MascotSvg id={mascot} mood="happy" size={110} />
      <div className="rounded-full bg-white/90 border-4 border-sky-200 px-5 py-2 text-lg sm:text-xl font-black text-sky-800 shadow">
        {tUi('loadingGame', lang)}
      </div>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { lang, setCurrentPrompt } = useLanguage();
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [homeTab, setHomeTab] = useState<HomeCategory>(() => loadHomeTab());
  const [soundCards, setSoundCards] = useState<SessionSoundCard[]>([]);
  const deletedSoundCardIdsRef = useRef<Set<string>>(new Set());
  const resetEpochRef = useRef(0);
  const activeTimerRef = useRef<{ game: GameId; segmentStartMs: number | null } | null>(null);
  const playCarryMsRef = useRef(0);
  const lastTrackedGameRef = useRef<GameId | null>(null);
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [gameMode, setGameMode] = useState<string>('');
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [photoBoothOpen, setPhotoBoothOpen] = useState(false);
  const [photoBoothDecoration, setPhotoBoothDecoration] =
    useState<PhotoBoothDecorationOverlay | null>(null);
  const [photoAlbumOpen, setPhotoAlbumOpen] = useState(false);
  const [parentGateOpen, setParentGateOpen] = useState(false);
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

  // Unlock & recover Web Audio on iOS Safari across first touch, backgrounding, and camera/mic transitions
  useEffect(() => installGlobalAudioUnlock(), []);

  // Protect against accidental browser Back button or closing the tab
  useEffect(() => {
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

  const handleSelectHomeTab = useCallback((next: HomeCategory) => {
    setHomeTab(next);
    try {
      window.localStorage.setItem(HOME_TAB_KEY, next);
      window.sessionStorage.removeItem(HOME_TAB_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleEarnStar = useCallback((game: GameId) => {
    setProgress(addStars(game, 1));
  }, []);

  const launchGameNow = useCallback((game: GameId, resolvedMode: string) => {
    setProgress(recordGameLaunch(game));
    setGameMode(resolvedMode);
    setActiveGame(game);
  }, []);

  const handleSelectGame = useCallback(
    (game: GameId, initialMode?: string) => {
      const resolvedMode = initialMode ?? GAME_MODE_OPTIONS[game]?.defaultMode ?? '';
      launchGameNow(game, resolvedMode);
    },
    [launchGameNow],
  );

  const handleSelectMascot = (mascot: MascotId) => {
    setProgress(updateProgress({ mascot }));
  };

  const handleToggleFavorite = useCallback((game: GameId) => {
    setProgress(toggleFavoriteGame(game));
  }, []);

  const handleCelebrateSharedGoal = useCallback(() => {
    setProgress((curr) =>
      updateProgress({ sharedGoalCelebratedLevel: Math.floor(curr.totalStars / 20) }),
    );
  }, []);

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

  const handleChangePuzzleDifficulty = (difficulty: PuzzleDifficulty) => {
    setProgress(updateProgress({ puzzleDifficulty: normalizePuzzleDifficulty(difficulty) }));
  };

  const handleChangeTalkPlaceSkipDemo = (skip: boolean) => {
    setProgress(updateProgress({ talkPlaceSkipDemo: skip }));
  };

  const handleToggleDecorateTheme = (themeId: DecorateThemeId) => {
    const next = toggleDecorateTheme(themeId);
    setProgress(next);
    if (activeGame === 'decorate') {
      if (next.enabledDecorateThemes.length === 0) {
        setCurrentPrompt(null);
        setPhotoBoothDecoration(null);
        setActiveGame(null);
        setGameMode('');
      } else if (!next.enabledDecorateThemes.includes(gameMode as DecorateThemeId)) {
        setGameMode(next.enabledDecorateThemes[0]);
      }
    }
  };

  const handleToggleGameEnabled = (gameId: GameId) => {
    const next = toggleDisabledGame(gameId);
    setProgress(next);
    if (activeGame === gameId && next.disabledGames.includes(gameId)) {
      stopSpeechSequence();
      stopAllMelody();
      stopVoice();
      stopAnimalAudio();
      setCurrentPrompt(null);
      setPhotoBoothDecoration(null);
      setActiveGame(null);
      setGameMode('');
    }
  };

  const handleChangeGameOrder = (nextOrder: GameId[]) => {
    setProgress(setGameOrder(nextOrder));
  };

  const handleResetGameOrder = () => {
    setProgress(resetGameOrder());
  };

  const handleEnableAllGames = () => {
    setProgress(enableAllGames());
  };

  const handleResetGameStats = () => {
    setProgress(resetGameStats());
  };

  const handleChangeDecorateOrnamentCount = (count: number) => {
    setProgress(updateProgress({ decorateOrnamentCount: clampDecorateOrnamentCount(count) }));
  };

  const handleAddSoundCard = async (imageFile: File, audioFile: File, label: string) => {
    const newCard = await createSessionSoundCard(imageFile, audioFile, label);
    setSoundCards((prev) => [...prev, newCard]);
  };

  const handleImportSoundCards = async (
    file: File,
  ): Promise<{ addedCount: number; skippedCount: number }> => {
    const rawText = typeof file.text === 'function' ? await file.text() : await new Response(file).text();
    const existingIds = new Set(soundCards.map((c) => c.id));
    const { added, skipped } = await importSoundCardsBundle(rawText, existingIds);
    if (added.length > 0) {
      added.forEach((c) => deletedSoundCardIdsRef.current.delete(c.id));
      setSoundCards((prev) => {
        const prevIds = new Set(prev.map((c) => c.id));
        const uniqueAdded = added.filter((c) => !prevIds.has(c.id));
        return uniqueAdded.length > 0 ? [...prev, ...uniqueAdded] : prev;
      });
    }
    return { addedCount: added.length, skippedCount: skipped };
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
    await clearAllVoiceMemories();
    clearSpeechTokenCache();
    try {
      window.localStorage.removeItem(AUTO_REPLAY_KEY);
      window.sessionStorage.removeItem(AUTO_REPLAY_KEY);
      window.localStorage.removeItem(HOME_TAB_KEY);
      window.sessionStorage.removeItem(HOME_TAB_KEY);
    } catch {
      // ignore storage errors
    }
    setHomeTab('all');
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
    setPhotoBoothDecoration(null);
    setActiveGame(null);
    setGameMode('');
  }, [setCurrentPrompt]);

  const decorateModeCfg =
    activeGame === 'decorate' && progress.enabledDecorateThemes.length > 1
      ? {
          defaultMode: progress.enabledDecorateThemes[0],
          options: progress.enabledDecorateThemes.map((id) => {
            const theme = DECORATE_THEME_BY_ID[id];
            return { id, emoji: theme.emoji, labelKey: theme.titleKey };
          }),
        }
      : undefined;

  const modeCfg =
    activeGame === 'decorate'
      ? decorateModeCfg
      : activeGame
        ? GAME_MODE_OPTIONS[activeGame]
        : undefined;
  const activeMode = gameMode || modeCfg?.defaultMode || '';
  const activeDecorateTheme: DecorateThemeId = isValidDecorateThemeId(activeMode)
    ? activeMode
    : progress.enabledDecorateThemes[0] ?? 'xmas_tree';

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
              if (active || !activeGame) return;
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

  const isAnyOverlayOpen =
    exitModalOpen ||
    photoBoothOpen ||
    settingsModalOpen ||
    parentGateOpen ||
    voiceStudioOpen ||
    singVoiceStudioOpen;

  // Track active play duration per game, pausing on overlays/background and clamping sleep spikes
  useEffect(() => {
    if (lastTrackedGameRef.current !== activeGame) {
      lastTrackedGameRef.current = activeGame;
      playCarryMsRef.current = 0;
    }

    if (activeGame === null || isAnyOverlayOpen) {
      activeTimerRef.current = null;
      return;
    }

    const currentGame = activeGame;
    const isVisible = () =>
      typeof document === 'undefined' || document.visibilityState !== 'hidden';

    activeTimerRef.current = {
      game: currentGame,
      segmentStartMs: isVisible() ? Date.now() : null,
    };

    const flush = (stopAfter: boolean) => {
      const timer = activeTimerRef.current;
      if (!timer || timer.game !== currentGame || timer.segmentStartMs === null) return;
      const now = Date.now();
      const rawDeltaMs = now - timer.segmentStartMs;
      const deltaMs = Math.max(0, Math.min(rawDeltaMs, 60_000));
      timer.segmentStartMs = stopAfter ? null : now;
      playCarryMsRef.current += deltaMs;
      const wholeSeconds = Math.floor(playCarryMsRef.current / 1000);
      if (wholeSeconds >= 1) {
        playCarryMsRef.current -= wholeSeconds * 1000;
        setProgress(addGamePlayDuration(currentGame, wholeSeconds, now));
      }
    };

    const intervalId = window.setInterval(() => flush(false), 10_000);

    const handleVisibilityChange = () => {
      const timer = activeTimerRef.current;
      if (!timer || timer.game !== currentGame) return;
      if (document.visibilityState === 'hidden') {
        flush(true);
      } else if (timer.segmentStartMs === null) {
        timer.segmentStartMs = Date.now();
      }
    };

    const handlePageHide = () => {
      flush(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      flush(true);
    };
  }, [activeGame, isAnyOverlayOpen]);

  const topBarTitle =
    activeGame === 'decorate'
      ? tUi(DECORATE_THEME_BY_ID[activeDecorateTheme].titleKey, lang)
      : activeGame
        ? tUi(GAME_BY_ID[activeGame].titleKey, lang)
        : undefined;

  return (
    <div className="flex flex-col w-full h-[100dvh] bg-gradient-to-b from-sky-100 via-sky-50 to-amber-50 overflow-hidden">
      <MultiTouchLayer />

      <TopBar
        showBack={activeGame !== null}
        onRequestBack={() => setExitModalOpen(true)}
        totalStars={progress.totalStars}
        title={topBarTitle}
        compactLandscape={compactLandscape && activeGame !== null}
        modeSelector={modeSelector}
        onRequestSettings={() => setParentGateOpen(true)}
      />

      <main className="relative flex-1 min-h-0 overflow-hidden">
        {activeGame === null && (
          <HomeScreen
            progress={progress}
            soundCardCount={soundCards.length}
            activeTab={homeTab}
            onSelectTab={handleSelectHomeTab}
            onSelectGame={handleSelectGame}
            onSelectMascot={handleSelectMascot}
            onToggleFavorite={handleToggleFavorite}
            onCelebrateSharedGoal={handleCelebrateSharedGoal}
            onOpenAvatarCamera={() => setAvatarModalOpen(true)}
            onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
            onOpenPhotoAlbum={() => setPhotoAlbumOpen(true)}
          />
        )}

        {activeGame !== null && (
          <GameErrorBoundary
            mascot={progress.mascot}
            lang={lang}
            resetKey={`${activeGame}-${activeMode}`}
            onGoHome={handleConfirmGoHome}
          >
            <Suspense fallback={<GameLoadingFallback mascot={progress.mascot} />}>
            {activeGame === 'queueslide' && (
              <QueueSlideGame
                mascot={progress.mascot}
                onEarnStar={() => handleEarnStar('queueslide')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'sharepicnic' && (
              <SharePicnicGame
                mascot={progress.mascot}
                onEarnStar={() => handleEarnStar('sharepicnic')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'twinstars' && (
              <TwinStarsGame
                mascot={progress.mascot}
                mode={activeMode === 'coop' ? 'coop' : 'turns'}
                onEarnStar={() => handleEarnStar('twinstars')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'decorate' && (
              <DecorateTurnGame
                mascot={progress.mascot}
                themeId={activeDecorateTheme}
                ornamentCount={progress.decorateOrnamentCount}
                onEarnStar={() => handleEarnStar('decorate')}
                onOpenPhotoBooth={(overlay) => {
                  setPhotoBoothDecoration(overlay);
                  setPhotoBoothOpen(true);
                }}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'numbers' && (
              <NumbersGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('numbers')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'colors' && (
              <ColorsGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('colors')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'shapes' && (
              <ShapesGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('shapes')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'comparison' && (
              <ComparisonGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('comparison')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'animals' && (
              <AnimalsGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('animals')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'party' && (
              <MultiTouchParty
                mascot={progress.mascot}
                durationSeconds={progress.bubbleDurationSeconds}
                paused={isAnyOverlayOpen}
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
                turnMode={activeMode === 'turns'}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('memory')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'soundcards' && (
              <SoundCardsGame
                mascot={progress.mascot}
                cards={soundCards}
                paused={isAnyOverlayOpen}
                onAddSoundCard={handleAddSoundCard}
                onImportSoundCards={handleImportSoundCards}
                onDeleteSoundCard={handleDeleteSoundCard}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'singalong' && (
              <SingAlongGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('singalong')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'talkplace' && (
              <TalkPlaceGame
                mascot={progress.mascot}
                avatarDataUrl={progress.avatarDataUrl}
                paused={isAnyOverlayOpen}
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
                mode={activeMode === '2p' ? '2p' : '1p'}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('whack')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'spotdiff' && (
              <SpotDiffGame
                mascot={progress.mascot}
                durationSeconds={progress.spotDiffSeconds}
                turnMode={activeMode === 'turns'}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('spotdiff')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'brushteeth' && (
              <BrushTeethGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('brushteeth')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'fingermatch' && (
              <FingerMatchGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('fingermatch')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'posematch' && (
              <PoseMatchGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('posematch')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'airbubbles' && (
              <AirBubblesGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('airbubbles')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'facematch' &&
              (activeMode === '2p' ? (
                <FaceTwinsGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('facematch')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <FaceMatchGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('facematch')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'magicblow' &&
              (activeMode === '2p' ? (
                <ShoutRocketGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('magicblow')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <MagicBlowGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('magicblow')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'freezedance' &&
              (activeMode === '2p' ? (
                <WiggleFreezeGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('freezedance')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <FreezeDanceGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('freezedance')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'airxylophone' &&
              (activeMode === '2p' ? (
                <DuetBandGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('airxylophone')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <AirXylophoneGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('airxylophone')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'feedmascot' &&
              (activeMode === '2p' ? (
                <TwinDinosGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('feedmascot')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <FeedMascotGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('feedmascot')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'colorhunt' && (
              <ColorHuntGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('colorhunt')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'balloonpong' &&
              (activeMode === 'keepup' ? (
                <KeepyUppyGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('balloonpong')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : activeMode === 'pass' ? (
                <PassPresentGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('balloonpong')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <BalloonPongGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('balloonpong')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'highfive' && (
              <HighFiveGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('highfive')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'bubblewash' && (
              <BubbleWashGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('bubblewash')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'twinpeekaboo' && (
              <TwinPeekabooGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('twinpeekaboo')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'rowboat' && (
              <RowBoatGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('rowboat')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'hatstack' && (
              <SillyHatStackGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('hatstack')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'butterflyland' &&
              (activeMode === 'land' ? (
                <ButterflyLandingGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('butterflyland')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <ButterflyCatchGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('butterflyland')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'reachfireworks' && (
              <ReachFireworksGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('reachfireworks')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'catchstars' &&
              (activeMode === 'tilt' ? (
                <TiltFlyGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('catchstars')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ) : (
                <CatchStarsGame
                  mascot={progress.mascot}
                  paused={isAnyOverlayOpen}
                  onEarnStar={() => handleEarnStar('catchstars')}
                  onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                  onGoHome={handleConfirmGoHome}
                />
              ))}

            {activeGame === 'fingertrace' && (
              <FingerTraceGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('fingertrace')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'twinpuzzle' && (
              <TwinPuzzleGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                difficulty={progress.puzzleDifficulty}
                onChangeDifficulty={handleChangePuzzleDifficulty}
                onEarnStar={() => handleEarnStar('twinpuzzle')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'pizzachef' && (
              <PizzaChefGame
                mascot={progress.mascot}
                onEarnStar={() => handleEarnStar('pizzachef')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'sorttrain' && (
              <SortTrainGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('sorttrain')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'flashlight' && (
              <FlashlightHuntGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '2p' ? '2p' : '1p'}
                onEarnStar={() => handleEarnStar('flashlight')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'airpinch' && (
              <AirPinchGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '2p' ? '2p' : '1p'}
                onEarnStar={() => handleEarnStar('airpinch')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'rainbowbridge' && (
              <RainbowBridgeGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('rainbowbridge')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'umbrella' && (
              <UmbrellaRescueGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('umbrella')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'bugswat' && (
              <BugSwatGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('bugswat')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'nightflyers' && (
              <NightFlyersGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '2p' ? '2p' : '1p'}
                onEarnStar={() => handleEarnStar('nightflyers')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'armasks' && (
              <ArMasksGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '1p' ? '1p' : '2p'}
                onEarnStar={() => handleEarnStar('armasks')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'frogtongue' && (
              <FrogTongueGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '2p' ? '2p' : '1p'}
                onEarnStar={() => handleEarnStar('frogtongue')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'peeklens' && (
              <PeekLensGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '2p' ? '2p' : '1p'}
                onEarnStar={() => handleEarnStar('peeklens')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'careerplay' && (
              <CareerPlayGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '1p' ? '1p' : '2p'}
                onEarnStar={() => handleEarnStar('careerplay')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'voiceecho' && (
              <VoiceEchoGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('voiceecho')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'icecream' && (
              <IceCreamShopGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('icecream')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'rhythmband' && (
              <RhythmBandGame
                mascot={progress.mascot}
                mode={activeMode === '2p' ? '2p' : '1p'}
                paused={isAnyOverlayOpen}
                onEarnStar={() => handleEarnStar('rhythmband')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'tidyup' && (
              <TidyUpGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('tidyup')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'headboop' && (
              <HeadBoopGame
                mascot={progress.mascot}
                paused={isAnyOverlayOpen}
                mode={activeMode === '1p' ? '1p' : '2p'}
                onEarnStar={() => handleEarnStar('headboop')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}

            {activeGame === 'weatherdress' && (
              <WeatherWardrobeGame
                mascot={progress.mascot}
                turnMode={activeMode === 'turns'}
                onEarnStar={() => handleEarnStar('weatherdress')}
                onOpenPhotoBooth={() => setPhotoBoothOpen(true)}
                onGoHome={handleConfirmGoHome}
              />
            )}
            </Suspense>
          </GameErrorBoundary>
        )}
      </main>

      <ExitConfirmModal
        open={exitModalOpen}
        mascot={progress.mascot}
        onStay={() => setExitModalOpen(false)}
        onConfirmLeave={handleConfirmGoHome}
      />

      <ParentGateModal
        open={parentGateOpen}
        onUnlock={() => {
          setParentGateOpen(false);
          setSettingsModalOpen(true);
        }}
        onCancel={() => setParentGateOpen(false)}
      />

      <Suspense fallback={null}>
        {avatarModalOpen && (
          <AvatarCameraModal
            open={avatarModalOpen}
            currentAvatar={progress.avatarDataUrl}
            onSaveAvatar={handleSaveAvatar}
            onClose={() => setAvatarModalOpen(false)}
          />
        )}

        {photoBoothOpen && (
          <PhotoBoothModal
            open={photoBoothOpen}
            defaultMascot={progress.mascot}
            decorationOverlay={photoBoothDecoration}
            onClose={() => {
              setPhotoBoothOpen(false);
              setPhotoBoothDecoration(null);
            }}
            onPhotoSaved={() => setAlbumRefreshKey((k) => k + 1)}
          />
        )}
      </Suspense>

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
        puzzleDifficulty={progress.puzzleDifficulty}
        talkPlaceSkipDemo={progress.talkPlaceSkipDemo}
        enabledDecorateThemes={progress.enabledDecorateThemes}
        decorateOrnamentCount={progress.decorateOrnamentCount}
        gameOrder={progress.gameOrder}
        disabledGames={progress.disabledGames}
        gameStats={progress.gameStats}
        starsByGame={progress.starsByGame}
        favoriteGames={progress.favoriteGames}
        arOpacityPct={arOpacityPct}
        soundCards={soundCards}
        onChangeBubbleDuration={handleChangeBubbleDuration}
        onChangeMemoryPairs={handleChangeMemoryPairs}
        onChangeMemoryPreviewSeconds={handleChangeMemoryPreviewSeconds}
        onChangeWhackShowSeconds={handleChangeWhackShowSeconds}
        onChangeSpotDiffSeconds={handleChangeSpotDiffSeconds}
        onChangePuzzleDifficulty={handleChangePuzzleDifficulty}
        onChangeTalkPlaceSkipDemo={handleChangeTalkPlaceSkipDemo}
        onToggleDecorateTheme={handleToggleDecorateTheme}
        onChangeDecorateOrnamentCount={handleChangeDecorateOrnamentCount}
        onToggleGameEnabled={handleToggleGameEnabled}
        onChangeGameOrder={handleChangeGameOrder}
        onResetGameOrder={handleResetGameOrder}
        onEnableAllGames={handleEnableAllGames}
        onResetGameStats={handleResetGameStats}
        onChangeArOpacityPct={setArOpacityPct}
        onAddSoundCard={handleAddSoundCard}
        onImportSoundCards={handleImportSoundCards}
        onDeleteSoundCard={handleDeleteSoundCard}
        onOpenVoiceStudio={() => setVoiceStudioOpen(true)}
        onOpenSingVoiceStudio={() => setSingVoiceStudioOpen(true)}
        onResetProgress={handleResetProgress}
        onClose={() => setSettingsModalOpen(false)}
      />

      <Suspense fallback={null}>
        {voiceStudioOpen && (
          <SpeechVoiceRecorderModal
            open={voiceStudioOpen}
            onClose={() => setVoiceStudioOpen(false)}
          />
        )}

        {singVoiceStudioOpen && (
          <SingVoiceRecorderModal
            open={singVoiceStudioOpen}
            onClose={() => setSingVoiceStudioOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
};

export const App: React.FC = () => (
  <LanguageProvider>
    <AppShell />
  </LanguageProvider>
);

export default App;
