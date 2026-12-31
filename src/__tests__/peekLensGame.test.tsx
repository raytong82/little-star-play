import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import {
  PEEK_LENS_DIFFICULTIES,
  PEEK_SPOTS,
  PEEK_THEMES,
  PeekLensGame,
  createPeekFriends,
  reconcilePeekFriendsForDifficulty,
  stepPeekFriends,
} from '../games/twin/PeekLensGame';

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
  playBlowSparkle: vi.fn(),
  unlockSfx: vi.fn(),
}));
vi.mock('../vision/mediapipeLoader', () => ({
  createHandLandmarker: vi.fn(() => new Promise(() => {})),
  createFaceLandmarker: vi.fn(() => new Promise(() => {})),
}));

function makeRand(seed = 0.29) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

describe('PeekLensGame simulation & themes', () => {
  it('defines 4 X-ray themes and places 6 friends on 6 unique container spots', () => {
    expect(PEEK_THEMES).toHaveLength(4);
    expect(PEEK_THEMES.map((t) => t.id)).toEqual(['gifts', 'trees', 'chests', 'clouds']);
    expect(PEEK_SPOTS).toHaveLength(8);

    for (const theme of PEEK_THEMES) {
      const friends = createPeekFriends(theme.id, 2, makeRand(0.4));
      expect(friends).toHaveLength(6);
      expect(new Set(friends.map((f) => f.spotIndex)).size).toBe(6);
      for (const f of friends) {
        expect(theme.friends).toContain(f.emoji);
        expect(f.state).toBe('hidden');
      }
    }
  });

  it('orders lens size, dwell, and sneak settings from Easy to Hard', () => {
    const easy = PEEK_LENS_DIFFICULTIES[1];
    const med = PEEK_LENS_DIFFICULTIES[2];
    const hard = PEEK_LENS_DIFFICULTIES[3];

    expect(easy.canSneak).toBe(false);
    expect(med.canSneak).toBe(true);
    expect(hard.canSneak).toBe(true);
    expect(med.sneakSpeed).toBeLessThan(hard.sneakSpeed);
    expect(med.stayMinSec).toBeGreaterThan(hard.stayMinSec);
    expect(easy.lensRadiusFactor).toBeGreaterThan(med.lensRadiusFactor);
    expect(med.lensRadiusFactor).toBeGreaterThan(hard.lensRadiusFactor);
  });

  it('keeps friends still on Easy and sneaks only into unoccupied spots without collisions on Med/Hard', () => {
    const rand = makeRand(0.6);
    const easyFriends = createPeekFriends('gifts', 1, rand);
    for (let i = 0; i < 40; i++) {
      stepPeekFriends(easyFriends, 0.2, PEEK_LENS_DIFFICULTIES[1], i * 0.2, new Set(), rand);
    }
    expect(easyFriends.every((f) => f.state === 'hidden' && f.stayTimer === Infinity)).toBe(true);

    const medFriends = createPeekFriends('trees', 2, rand);
    medFriends[0].stayTimer = 0.05;
    stepPeekFriends(medFriends, 0.1, PEEK_LENS_DIFFICULTIES[2], 1.0, new Set(), rand);
    expect(medFriends[0].state).toBe('sneaking');

    // No two friends share the same target spot
    expect(new Set(medFriends.map((f) => f.targetSpotIndex)).size).toBe(6);

    // Switching back to Easy snaps sneaking friend cleanly into its target spot
    reconcilePeekFriendsForDifficulty(medFriends, 1, rand);
    expect(medFriends[0].state).toBe('hidden');
    expect(medFriends[0].spotIndex).toBe(medFriends[0].targetSpotIndex);
    expect(medFriends[0].stayTimer).toBe(Infinity);
  });

  it('holds hidden friend while being scanned and reveals at dwellSeconds', () => {
    const rand = makeRand(0.15);
    const cfg = PEEK_LENS_DIFFICULTIES[2];
    const friends = createPeekFriends('clouds', 2, rand);
    const target = friends[0];
    target.stayTimer = 0.02;
    target.dwell = 0.2;

    // Polite hold when child is actively revealing it
    const foundNone = stepPeekFriends(friends, 0.05, cfg, 1.0, new Set([target.id]), rand);
    expect(foundNone).toEqual([]);
    expect(target.state).toBe('hidden');
    expect(target.stayTimer).toBeCloseTo(0.2, 5);

    // Completing dwell reveals the friend
    const found = stepPeekFriends(friends, 0.35, cfg, 1.35, new Set([target.id]), rand);
    expect(found).toEqual([target.id]);
    expect(target.state).toBe('found');
  });
});

describe('PeekLensGame controls', () => {
  it('switches themes and difficulty levels cleanly via TwinShell controls', () => {
    render(
      <LanguageProvider>
        <PeekLensGame
          mascot="pip"
          paused={false}
          mode="1p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('emoji-pick-gifts').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-2').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('emoji-pick-chests'));
    expect(screen.getByTestId('emoji-pick-chests').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('emoji-pick-clouds'));
    expect(screen.getByTestId('emoji-pick-clouds').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-1'));
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-3'));
    expect(screen.getByTestId('twin-speed-3').getAttribute('aria-pressed')).toBe('true');
  });
});
