import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { TopBar } from '../components/TopBar';
import { isHandPinching } from '../games/twin/twinKit';
import {
  AIR_PINCH_DROP_GRACE_SECONDS,
  AIR_PINCH_HOVER_SECONDS,
} from '../games/twin/AirPinchGame';
import { FingerTraceGame } from '../games/FingerTraceGame';
import { TwinPuzzleGame } from '../games/TwinPuzzleGame';
import { PizzaChefGame } from '../games/twin/PizzaChefGame';
import { SortTrainGame } from '../games/SortTrainGame';
import { BugSwatGame } from '../games/BugSwatGame';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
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
  playPop: vi.fn(),
  playSuccessChime: vi.fn(),
  playFanfare: vi.fn(),
  playGentleTryAgain: vi.fn(),
  playSwatSlap: vi.fn(),
  unlockSfx: vi.fn(),
}));

describe('TopBar fullscreen toggle (outside & inside games)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows fullscreen toggle both outside and inside games and triggers requestFullscreen when supported', () => {
    const reqFs = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      value: reqFs,
      configurable: true,
    });

    const { rerender } = render(
      <LanguageProvider>
        <TopBar showBack={false} onRequestBack={vi.fn()} totalStars={5} />
      </LanguageProvider>,
    );
    const btnHome = screen.getByTestId('topbar-fullscreen-btn');
    expect(btnHome).toBeTruthy();
    fireEvent.click(btnHome);
    expect(reqFs).toHaveBeenCalledTimes(1);

    rerender(
      <LanguageProvider>
        <TopBar showBack={true} onRequestBack={vi.fn()} totalStars={5} title="Test Game" />
      </LanguageProvider>,
    );
    const btnInGame = screen.getByTestId('topbar-fullscreen-btn');
    expect(btnInGame).toBeTruthy();
    fireEvent.click(btnInGame);
    expect(reqFs).toHaveBeenCalledTimes(2);
  });

  it('shows iPhone Add-to-Home-Screen tip when Fullscreen API is unavailable', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false, configurable: true });
    Object.defineProperty(document, 'webkitFullscreenEnabled', {
      value: false,
      configurable: true,
    });

    render(
      <LanguageProvider>
        <TopBar showBack={true} onRequestBack={vi.fn()} totalStars={2} title="Puzzle" />
      </LanguageProvider>,
    );

    expect(screen.queryByTestId('fullscreen-ios-tip')).toBeNull();
    fireEvent.click(screen.getByTestId('topbar-fullscreen-btn'));
    expect(screen.getByTestId('fullscreen-ios-tip')).toBeTruthy();
    // Toggle off
    fireEvent.click(screen.getByTestId('topbar-fullscreen-btn'));
    expect(screen.queryByTestId('fullscreen-ios-tip')).toBeNull();
  });
});

describe('isHandPinching & AirPinch toddler thresholds', () => {
  it('uses forgiving toddler-friendly pinch, hover, and drop-grace thresholds', () => {
    expect(isHandPinching(20, 120)).toBe(true);
    expect(isHandPinching(45, 100)).toBe(true);
    expect(isHandPinching(80, 100)).toBe(false);
    expect(isHandPinching(5, 5)).toBe(false);
    expect(AIR_PINCH_HOVER_SECONDS).toBeLessThanOrEqual(0.2);
    expect(AIR_PINCH_DROP_GRACE_SECONDS).toBeGreaterThanOrEqual(0.3);
  });
});

describe('New touch & turn-taking games smoke tests', () => {
  it('FingerTraceGame advances dots in turn mode and renders TurnTakingBar', () => {
    render(
      <LanguageProvider>
        <FingerTraceGame
          mascot="finny"
          turnMode
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('turn-badge-pink')).toBeTruthy();
    const dot0 = screen.getByTestId('trace-dot-0');
    expect(dot0.getAttribute('data-done')).toBe('false');
    fireEvent.click(dot0);
    expect(screen.getByTestId('trace-dot-0').getAttribute('data-done')).toBe('true');
  });

  it('TwinPuzzleGame supports drag-and-drop, wrong-slot banner, and 3 difficulty levels', () => {
    const onChangeDiff = vi.fn();
    render(
      <LanguageProvider>
        <TwinPuzzleGame
          mascot="mimi"
          turnMode
          difficulty="easy"
          onChangeDifficulty={onChangeDiff}
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    const mockSlotRect = (slotId: number, left: number, top: number) => {
      const el = screen.getByTestId(`puzzle-slot-${slotId}`);
      el.getBoundingClientRect = () =>
        ({
          left,
          top,
          right: left + 100,
          bottom: top + 100,
          width: 100,
          height: 100,
          x: left,
          y: top,
          toJSON: () => ({}),
        }) as DOMRect;
    };
    mockSlotRect(0, 100, 100);
    mockSlotRect(1, 220, 100);
    mockSlotRect(2, 100, 220);
    mockSlotRect(3, 220, 220);

    // Wrong slot shows gentle TryAgainBanner and does not place piece 0
    const piece0 = screen.getByTestId('puzzle-piece-0');
    fireEvent.pointerDown(piece0, { pointerId: 1, clientX: 50, clientY: 300, pointerType: 'mouse' });
    expect(screen.getByTestId('puzzle-drag-ghost')).toBeTruthy();
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 270, clientY: 150, pointerType: 'mouse' });
    expect(screen.getByTestId('puzzle-slot-1').getAttribute('data-hovered')).toBe('true');
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 270, clientY: 150, pointerType: 'mouse' });
    expect(screen.getByTestId('try-again-banner')).toBeTruthy();
    expect(screen.getByTestId('puzzle-slot-0').getAttribute('data-placed')).toBe('false');

    // Drag piece 0 onto matching slot 0 snaps it cleanly
    fireEvent.pointerDown(screen.getByTestId('puzzle-piece-0'), {
      pointerId: 2,
      clientX: 50,
      clientY: 300,
      pointerType: 'mouse',
    });
    fireEvent.pointerMove(window, { pointerId: 2, clientX: 150, clientY: 150, pointerType: 'mouse' });
    fireEvent.pointerUp(window, { pointerId: 2, clientX: 150, clientY: 150, pointerType: 'mouse' });
    expect(screen.getByTestId('puzzle-slot-0').getAttribute('data-placed')).toBe('true');

    // Switch difficulty: medium -> 6 slots, hard -> 9 slots
    fireEvent.click(screen.getByTestId('puzzle-ingame-diff-medium'));
    expect(onChangeDiff).toHaveBeenCalledWith('medium');
    expect(screen.queryByTestId('puzzle-slot-5')).toBeTruthy();
    expect(screen.queryByTestId('puzzle-slot-6')).toBeNull();

    fireEvent.click(screen.getByTestId('puzzle-ingame-diff-hard'));
    expect(onChangeDiff).toHaveBeenCalledWith('hard');
    expect(screen.queryByTestId('puzzle-slot-8')).toBeTruthy();
  });

  it('PizzaChefGame transitions from sauce (pink) to cheese (yellow)', () => {
    render(
      <LanguageProvider>
        <PizzaChefGame
          mascot="pip"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    for (let i = 0; i < 8; i++) {
      fireEvent.click(screen.getByTestId(`pizza-sauce-spot-${i}`));
    }
    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    for (let i = 0; i < 8; i++) {
      fireEvent.click(screen.getByTestId(`pizza-cheese-spot-${i}`));
    }
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
  });

  it('SortTrainGame accepts the matching train car and advances item count', () => {
    render(
      <LanguageProvider>
        <SortTrainGame
          mascot="finny"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('sorttrain-progress').textContent).toBe('0 / 6');
    const carA = screen.getByTestId('sort-car-a');
    const carB = screen.getByTestId('sort-car-b');
    const targetCar = carA.getAttribute('data-target') === 'true' ? carA : carB;
    fireEvent.click(targetCar);
    expect(screen.getByTestId('sorttrain-progress').textContent).toBe('1 / 6');
  });

  it('BugSwatGame switches targets, speed, and counts swats on pointerDown', () => {
    render(
      <LanguageProvider>
        <BugSwatGame
          mascot="finny"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('bugswat-progress').textContent).toContain('0 / 10');
    fireEvent.click(screen.getByTestId('bugswat-target-ufo'));
    expect(screen.getByTestId('bugswat-target-ufo').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('bugswat-progress').textContent).toContain('🛸');

    fireEvent.click(screen.getByTestId('bugswat-speed-3'));
    expect(screen.getByTestId('bugswat-speed-3').getAttribute('aria-pressed')).toBe('true');

    const critter0 = screen.getByTestId('bugswat-critter-0');
    fireEvent.pointerDown(critter0);
    expect(screen.getByTestId('bugswat-critter-0').getAttribute('data-status')).toBe('dizzy');
    expect(screen.getByTestId('bugswat-progress').textContent).toContain('1 / 10');
  });
});
