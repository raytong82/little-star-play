import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import {
  ECHO_ANIMALS,
  ECHO_GOAL,
  MAX_RECORD_MS,
  VoiceEchoGame,
  clampEchoRate,
} from '../games/VoiceEchoGame';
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
  WARDROBE_SLOTS,
  WEATHER_SCENES,
  WeatherWardrobeGame,
  makeStepChoices,
} from '../games/WeatherWardrobeGame';
import { encodeAudioBufferToWav, renderPitchShiftedWav } from '../storage/voiceEchoDb';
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
  playVoiceSequence: vi.fn().mockResolvedValue(undefined),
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

describe('VoiceEchoGame & WAV memory encoder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defines 6 animal buddies, 8s max record cap, and clamps playback echo rates safely', () => {
    expect(ECHO_ANIMALS).toHaveLength(6);
    expect(ECHO_GOAL).toBe(6);
    expect(MAX_RECORD_MS).toBe(8000);
    expect(new Set(ECHO_ANIMALS.map((a) => a.id)).size).toBe(6);
    expect(clampEchoRate(0.2)).toBe(0.65);
    expect(clampEchoRate(1.42)).toBe(1.42);
    expect(clampEchoRate(3.0)).toBe(1.8);
    expect(clampEchoRate(Number.NaN)).toBe(1);
  });

  it('encodes an AudioBuffer into a valid RIFF/WAVE Blob and safely falls back when OfflineAudioContext is absent', async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 0.25]);
    const fakeBuffer = {
      numberOfChannels: 1,
      sampleRate: 24000,
      length: samples.length,
      duration: samples.length / 24000,
      getChannelData: () => samples,
    } as unknown as AudioBuffer;

    const wav = encodeAudioBufferToWav(fakeBuffer);
    expect(wav.type).toBe('audio/wav');
    expect(wav.size).toBe(44 + samples.length * 2);
    const bytes = new Uint8Array(await wav.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe('WAVE');

    const shifted = await renderPitchShiftedWav(fakeBuffer, 1.42);
    expect(shifted.type).toBe('audio/wav');
    expect(shifted.size).toBeGreaterThanOrEqual(44);
  });

  it('uses direct tap-the-buddy control without Hear Buddy or separate Tap to Talk buttons, and opens Memories modal', async () => {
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

    expect(screen.getByTestId('voiceecho-buddy-btn')).toBeTruthy();
    expect(screen.queryByTestId('voiceecho-demo-btn')).toBeNull();
    expect(screen.queryByTestId('voiceecho-record-btn')).toBeNull();

    expect(screen.getByTestId('voiceecho-animal-parrot').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('voiceecho-animal-robot'));
    expect(screen.getByTestId('voiceecho-animal-robot').getAttribute('aria-pressed')).toBe('true');

    const toggle = screen.getByTestId('voiceecho-endless-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    // Tapping buddy without getUserMedia in jsdom shows friendly mic error instead of crashing
    fireEvent.click(screen.getByTestId('voiceecho-buddy-btn'));
    expect(await screen.findByTestId('voiceecho-status-text')).toBeTruthy();

    // Opens and closes Memories modal cleanly
    fireEvent.click(screen.getByTestId('voiceecho-memories-btn'));
    expect(await screen.findByTestId('voiceecho-memories-modal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '關閉' }));
    expect(screen.queryByTestId('voiceecho-memories-modal')).toBeNull();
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

describe('TidyUpGame (Living Room strict drag-and-drop)', () => {
  it('renders living room scene, shows hint on tap-without-drag, and places item on drag-and-drop', () => {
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

    expect(screen.getByTestId('tidy-livingroom-scene')).toBeTruthy();
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');

    const firstItemBtn = document.querySelector('[data-testid^="tidy-item-"]') as HTMLButtonElement;
    expect(firstItemBtn).toBeTruthy();
    const itemId = firstItemBtn.getAttribute('data-testid')!.replace(/^tidy-item-/, '').replace(/-\d+$/, '');
    const def = TIDY_ITEMS.find((it) => it.id === itemId)!;

    // Mock bounding rects for all 4 living room furniture drop zones
    const rects: Record<string, DOMRect> = {
      books: { x: 20, y: 60, left: 20, top: 60, right: 160, bottom: 260, width: 140, height: 200, toJSON: () => ({}) } as DOMRect,
      toys: { x: 20, y: 320, left: 20, top: 320, right: 160, bottom: 440, width: 140, height: 120, toJSON: () => ({}) } as DOMRect,
      fruit: { x: 300, y: 200, left: 300, top: 200, right: 480, bottom: 300, width: 180, height: 100, toJSON: () => ({}) } as DOMRect,
      clothes: { x: 640, y: 260, left: 640, top: 260, right: 780, bottom: 420, width: 140, height: 160, toJSON: () => ({}) } as DOMRect,
    };
    for (const bin of TIDY_BINS) {
      screen.getByTestId(`tidy-bin-${bin.id}`).getBoundingClientRect = () => rects[bin.id];
    }

    // Strict drag-and-drop: tapping without dragging highlights the target furniture instead of placing
    fireEvent.pointerDown(firstItemBtn, { clientX: 400, clientY: 400 });
    fireEvent.pointerUp(window, { clientX: 400, clientY: 400 });
    expect(document.querySelectorAll('[data-testid^="tidy-item-"]').length).toBe(8);
    expect(screen.getByTestId(`tidy-bin-${def.bin}`).getAttribute('data-hint')).toBe('true');

    // Drag onto matching furniture zone places item and alternates turn
    const targetRect = rects[def.bin];
    const tx = targetRect.left + targetRect.width / 2;
    const ty = targetRect.top + targetRect.height / 2;
    fireEvent.pointerDown(firstItemBtn, { clientX: 400, clientY: 400 });
    fireEvent.pointerMove(window, { clientX: tx, clientY: ty });
    expect(screen.getByTestId('tidy-drag-ghost')).toBeTruthy();
    expect(screen.getByTestId(`tidy-bin-${def.bin}`).getAttribute('data-hovered')).toBe('true');
    fireEvent.pointerUp(window, { clientX: tx, clientY: ty });

    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    expect(document.querySelectorAll('[data-testid^="tidy-item-"]').length).toBe(7);
  });
});

describe('WeatherWardrobeGame (HK Weather & Virtual Girl)', () => {
  it('defines 3 HK weathers and dresses the virtual girl step-by-step across top, bottom, shoes, and accessory', () => {
    expect(WEATHER_SCENES.map((s) => s.id)).toEqual(['hot', 'cold', 'rainy']);
    expect(WARDROBE_SLOTS).toEqual(['top', 'bottom', 'shoes', 'accessory']);
    expect(WARDROBE_ITEMS).toHaveLength(12);
    for (const slot of WARDROBE_SLOTS) {
      expect(makeStepChoices(slot)).toHaveLength(3);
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

    expect(screen.getByTestId('weather-virtual-girl')).toBeTruthy();
    expect(screen.getByTestId('weather-step-top').getAttribute('data-active')).toBe('true');

    // Hot day step 1: wrong choice (raincoat) does not advance step
    fireEvent.click(screen.getByTestId('wardrobe-item-raincoat'));
    expect(screen.getByTestId('weather-step-top').getAttribute('data-active')).toBe('true');

    // Hot day correct sequence: tshirt -> shorts -> sandals -> sunhat
    fireEvent.click(screen.getByTestId('wardrobe-item-tshirt'));
    expect(screen.getByTestId('girl-worn-tshirt')).toBeTruthy();
    expect(screen.getByTestId('weather-step-bottom').getAttribute('data-active')).toBe('true');
    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');

    fireEvent.click(screen.getByTestId('wardrobe-item-shorts'));
    expect(screen.getByTestId('girl-worn-shorts')).toBeTruthy();
    expect(screen.getByTestId('weather-step-shoes').getAttribute('data-active')).toBe('true');

    fireEvent.click(screen.getByTestId('wardrobe-item-sandals'));
    expect(screen.getByTestId('girl-worn-sandals')).toBeTruthy();
    expect(screen.getByTestId('weather-step-accessory').getAttribute('data-active')).toBe('true');

    fireEvent.click(screen.getByTestId('wardrobe-item-sunhat'));
    expect(screen.getByTestId('girl-worn-sunhat')).toBeTruthy();

    // Switch weather to Cold
    fireEvent.click(screen.getByTestId('weather-spin-btn'));
    expect(screen.getByTestId('wardrobe-item-sweater')).toBeTruthy();
    expect(screen.getByTestId('weather-step-top').getAttribute('data-active')).toBe('true');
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
