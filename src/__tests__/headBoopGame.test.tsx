import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { createFaceLandmarker } from '../vision/mediapipeLoader';
import {
  HEADBOOP_GROUP_GOAL,
  HEADBOOP_SOLO_GOAL,
  HEADBOOP_SPEEDS,
  HEADBOOP_THEMES,
  HeadBoopGame,
  MAX_HEADBOOP_FACES,
  checkHeadBoopCollision,
  createBoopBalloons,
  getHeadBoopGoal,
  stepBoopBalloons,
} from '../games/twin/HeadBoopGame';
import { SillyHatStackGame } from '../games/twin/SillyHatStackGame';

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
  playBalloonBoing: vi.fn(),
  playFanfare: vi.fn(),
  unlockSfx: vi.fn(),
}));
vi.mock('../vision/mediapipeLoader', () => ({
  createHandLandmarker: vi.fn(() => new Promise(() => {})),
  createFaceLandmarker: vi.fn(() => new Promise(() => {})),
}));

describe('HeadBoopGame helpers & physics', () => {
  it('defines 5 themes, ascending speeds, goals, balloon creation, stepping, and forehead collision', () => {
    expect(HEADBOOP_THEMES).toHaveLength(5);
    expect(new Set(HEADBOOP_THEMES.map((t) => t.id)).size).toBe(5);
    expect(HEADBOOP_SPEEDS[1]).toBeLessThan(HEADBOOP_SPEEDS[2]);
    expect(HEADBOOP_SPEEDS[2]).toBeLessThan(HEADBOOP_SPEEDS[3]);
    expect(MAX_HEADBOOP_FACES).toBe(4);
    expect(getHeadBoopGoal('1p')).toBe(HEADBOOP_SOLO_GOAL);
    expect(getHeadBoopGoal('2p')).toBe(HEADBOOP_GROUP_GOAL);

    const balloons = createBoopBalloons(4, 640, 400, 'stars');
    expect(balloons).toHaveLength(4);
    const startY = balloons[0].y;
    stepBoopBalloons(balloons, 0.25, 640, 400, 1);
    expect(balloons[0].y).toBeGreaterThan(startY);

    // Bottom floor softly re-floats balloon instead of losing it
    balloons[0].y = 450;
    balloons[0].vy = 100;
    stepBoopBalloons(balloons, 0.05, 640, 400, 1);
    expect(balloons[0].vy).toBeLessThan(0);

    // Collision check honors cooldown
    expect(checkHeadBoopCollision({ x: 100, y: 100, r: 36, cooldown: 0 }, 120, 110, 40)).toBe(true);
    expect(checkHeadBoopCollision({ x: 100, y: 100, r: 36, cooldown: 0.2 }, 120, 110, 40)).toBe(false);
    expect(checkHeadBoopCollision({ x: 100, y: 100, r: 36, cooldown: 0 }, 300, 300, 40)).toBe(false);
  });
});

describe('HeadBoopGame controls & TwinShell endless toggle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defaults to 2p group mode calling createFaceLandmarker(4) and handles playmode/theme/photo controls', () => {
    const onOpenPhotoBooth = vi.fn();
    render(
      <LanguageProvider>
        <HeadBoopGame
          mascot="finny"
          paused={false}
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(createFaceLandmarker).toHaveBeenCalledWith(4);
    expect(screen.getByTestId('headboop-playmode-endless').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('headboop-playmode-mission'));
    expect(screen.getByTestId('headboop-playmode-mission').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('emoji-pick-stars'));
    expect(screen.getByTestId('emoji-pick-stars').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('headboop-photo-btn'));
    expect(onOpenPhotoBooth).toHaveBeenCalledTimes(1);
  });

  it('calls createFaceLandmarker(1) in 1p mode', () => {
    render(
      <LanguageProvider>
        <HeadBoopGame
          mascot="finny"
          paused={false}
          mode="1p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(createFaceLandmarker).toHaveBeenCalledWith(1);
  });

  it('exposes TwinShell endless mode toggle on upgraded SillyHatStackGame', () => {
    render(
      <LanguageProvider>
        <SillyHatStackGame
          mascot="mimi"
          paused={false}
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    const toggle = screen.getByTestId('twin-endless-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});
