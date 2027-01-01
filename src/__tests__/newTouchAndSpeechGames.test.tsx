import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { ECHO_ANIMALS, ECHO_GOAL, VoiceEchoGame, clampEchoRate } from '../games/VoiceEchoGame';
import {
  ICE_CREAM_CONES,
  ICE_CREAM_FLAVORS,
  ICE_CREAM_TOPPINGS,
  IceCreamShopGame,
  TOTAL_CONES,
} from '../games/twin/IceCreamShopGame';
import {
  BAND_INSTRUMENTS,
  BAND_SONGS,
  RhythmBandGame,
} from '../games/RhythmBandGame';
import {
  TIDY_BINS,
  TIDY_ITEMS,
  TidyUpGame,
  makeTidyRound,
} from '../games/TidyUpGame';
import {
  WARDROBE_ITEMS,
  WEATHER_SCENES,
  WeatherWardrobeGame,
  makeWeatherChoices,
} from '../games/WeatherWardrobeGame';
import { ButterflyColorGame } from '../games/ButterflyColorGame';
import { MemoryGame } from '../games/MemoryGame';
import { SpotDiffGame } from '../games/SpotDiffGame';
import { WhackAMoleGame } from '../games/WhackAMoleGame';
import { savePhoto } from '../storage/photoDb';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
vi.mock('../storage/photoDb', () => ({
  savePhoto: vi.fn().mockResolvedValue(undefined),
  listPhotos: vi.fn().mockResolvedValue([]),
  deletePhoto: vi.fn().mockResolvedValue(undefined),
  clearAllPhotos: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../audio/audioManager', () => ({
  playVoice: vi.fn(),
  playRandomPraise: vi.fn(),
  setAudioMuted: vi.fn(),
  stopVoice: vi.fn(),
  stopAnimalAudio: vi.fn(),
  isAudioMuted: vi.fn(() => false),
  isVoiceAudioPlaying: vi.fn(() => false),
}));
vi.mock('../audio/sfx', () => ({
  getSharedAudioContext: vi.fn(() => null),
  playPop: vi.fn(),
  playSuccessChime: vi.fn(),
  playGentleTryAgain: vi.fn(),
  playFanfare: vi.fn(),
  playWhackBonk: vi.fn(),
  playNote: vi.fn(),
  unlockSfx: vi.fn(),
}));

describe('VoiceEchoGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defines 6 animal buddies and clamps playback echo rates safely', () => {
    expect(ECHO_ANIMALS).toHaveLength(6);
    expect(ECHO_GOAL).toBe(6);
    expect(new Set(ECHO_ANIMALS.map((a) => a.id)).size).toBe(6);
    expect(clampEchoRate(0.2)).toBe(0.65);
    expect(clampEchoRate(1.42)).toBe(1.42);
    expect(clampEchoRate(3.0)).toBe(1.8);
    expect(clampEchoRate(Number.NaN)).toBe(1);
  });

  it('switches animal buddies, toggles endless mode, and triggers demo playback', () => {
    render(
      <LanguageProvider>
        <VoiceEchoGame
          mascot="finny"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('voiceecho-animal-parrot').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('voiceecho-animal-robot'));
    expect(screen.getByTestId('voiceecho-animal-robot').getAttribute('aria-pressed')).toBe('true');

    const toggle = screen.getByTestId('voiceecho-endless-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('voiceecho-demo-btn'));
    expect(screen.getByTestId('voiceecho-record-btn')).toBeTruthy();
  });
});

describe('IceCreamShopGame', () => {
  it('builds a cone step-by-step and alternates Pink/Yellow turns', () => {
    expect(ICE_CREAM_CONES).toHaveLength(3);
    expect(ICE_CREAM_FLAVORS).toHaveLength(6);
    expect(ICE_CREAM_TOPPINGS).toHaveLength(5);
    expect(TOTAL_CONES).toBe(3);

    render(
      <LanguageProvider>
        <IceCreamShopGame
          mascot="mimi"
          turnMode
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('icecream-cone-waffle'));

    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('icecream-flavor-strawberry'));

    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('icecream-flavor-matcha'));

    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('icecream-topping-cherry'));

    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    const serveBtn = screen.getByTestId('icecream-serve-btn');
    fireEvent.click(serveBtn);
    expect(screen.getByTestId('icecream-stage')).toBeTruthy();
  });
});

describe('RhythmBandGame', () => {
  it('supports Free Jam, Follow Glow, and 1P/2P split instrument pads', () => {
    expect(BAND_INSTRUMENTS).toHaveLength(5);
    expect(BAND_SONGS).toHaveLength(3);

    const { rerender } = render(
      <LanguageProvider>
        <RhythmBandGame
          mascot="pip"
          mode="1p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('band-mode-free').getAttribute('aria-pressed')).toBe('true');
    fireEvent.pointerDown(screen.getByTestId('band-pad-drum'));
    expect(screen.queryByTestId('band-pad-p2-drum')).toBeNull();

    fireEvent.click(screen.getByTestId('band-mode-follow'));
    expect(screen.getByTestId('band-mode-follow').getAttribute('aria-pressed')).toBe('true');

    rerender(
      <LanguageProvider>
        <RhythmBandGame
          mascot="pip"
          mode="2p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('band-pad-drum')).toBeTruthy();
    expect(screen.getByTestId('band-pad-p2-drum')).toBeTruthy();
    fireEvent.pointerDown(screen.getByTestId('band-pad-p2-bell'));
  });
});

describe('TidyUpGame', () => {
  it('generates balanced 8-item rounds and places items into matching bins in turn mode', () => {
    expect(TIDY_BINS).toHaveLength(4);
    expect(new Set(TIDY_BINS.map((b) => b.emoji)).size).toBe(4);
    const round = makeTidyRound(8);
    expect(round).toHaveLength(8);
    for (const bin of TIDY_BINS) {
      expect(round.filter((it) => it.bin === bin.id).length).toBeGreaterThanOrEqual(2);
    }

    render(
      <LanguageProvider>
        <TidyUpGame
          mascot="finny"
          turnMode
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    const firstItemBtn = document.querySelector('[data-testid^="tidy-item-"]') as HTMLButtonElement;
    expect(firstItemBtn).toBeTruthy();
    const itemId = firstItemBtn.getAttribute('data-testid')!.replace(/^tidy-item-/, '').replace(/-\d+$/, '');
    const def = TIDY_ITEMS.find((it) => it.id === itemId)!;

    fireEvent.click(firstItemBtn);
    fireEvent.click(screen.getByTestId(`tidy-bin-${def.bin}`));

    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    expect(document.querySelectorAll('[data-testid^="tidy-item-"]').length).toBe(7);
  });
});

describe('WeatherWardrobeGame', () => {
  it('creates 2 matching + 2 distractor choices and advances weather wheel & outfits', () => {
    expect(WEATHER_SCENES).toHaveLength(4);
    for (const scene of WEATHER_SCENES) {
      const choices = makeWeatherChoices(scene.id);
      expect(choices).toHaveLength(4);
      expect(choices.filter((c) => c.weather === scene.id)).toHaveLength(2);
    }

    render(
      <LanguageProvider>
        <WeatherWardrobeGame
          mascot="mimi"
          turnMode
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    // Starts on sunny
    const sunnyItem = WARDROBE_ITEMS.find((i) => i.weather === 'sunny')!;
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId(`wardrobe-item-${sunnyItem.id}`));
    expect(screen.getByTestId(`wardrobe-item-${sunnyItem.id}`).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');

    // Spin wheel to rainy
    fireEvent.click(screen.getByTestId('weather-spin-btn'));
    const rainyItem = WARDROBE_ITEMS.find((i) => i.weather === 'rainy')!;
    expect(screen.getByTestId(`wardrobe-item-${rainyItem.id}`)).toBeTruthy();
  });
});

describe('Upgraded classic games & ButterflyColorGame', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('supports 4 new coloring templates, rainbow swatch, and Save to Album', async () => {
    render(
      <LanguageProvider>
        <ButterflyColorGame
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    for (const tpl of ['dino', 'unicorn', 'firetruck', 'castle']) {
      expect(screen.getByTestId(`coloring-tpl-${tpl}`)).toBeTruthy();
    }
    fireEvent.click(screen.getByTestId('coloring-tpl-unicorn'));
    fireEvent.click(screen.getByTestId('coloring-swatch-rainbow'));
    fireEvent.click(screen.getByTestId('coloring-save-album-btn'));

    await waitFor(() => {
      expect(savePhoto).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('coloring-saved-toast')).toBeTruthy();
    });
  });

  it('renders TurnTakingBar on MemoryGame and SpotDiffGame in turnMode and split meadow on WhackAMoleGame 2P', () => {
    const { unmount } = render(
      <LanguageProvider>
        <MemoryGame
          mascot="finny"
          pairCount={3}
          previewSeconds={0}
          turnMode
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    unmount();

    const { unmount: unmount2 } = render(
      <LanguageProvider>
        <SpotDiffGame
          mascot="mimi"
          durationSeconds={30}
          turnMode
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    unmount2();

    render(
      <LanguageProvider>
        <WhackAMoleGame
          mascot="pip"
          showSeconds={3}
          mode="2p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('whack-split-meadow')).toBeTruthy();
    expect(screen.getByTestId('whack-hole-0')).toBeTruthy();
    expect(screen.getByTestId('whack-hole-5')).toBeTruthy();
  });
});
