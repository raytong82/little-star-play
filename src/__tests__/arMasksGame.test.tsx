import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import {
  AR_MASK_DIFFICULTIES,
  AR_MASK_PACKS,
  ArMasksGame,
  createFaceTriggerTracker,
  evaluateFaceMagicTriggers,
} from '../games/twin/ArMasksGame';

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
  playBalloonBoing: vi.fn(),
  playFanfare: vi.fn(),
  playFrogSlurp: vi.fn(),
  unlockSfx: vi.fn(),
}));
vi.mock('../vision/mediapipeLoader', () => ({
  createHandLandmarker: vi.fn(() => new Promise(() => {})),
  createFaceLandmarker: vi.fn(() => new Promise(() => {})),
}));

describe('ArMasksGame mask packs & trigger logic', () => {
  it('defines 6 unique mask packs and strictly ascending difficulty thresholds', () => {
    expect(AR_MASK_PACKS).toHaveLength(6);
    expect(AR_MASK_PACKS.map((p) => p.id)).toEqual([
      'dragon',
      'lion',
      'frog',
      'bunny',
      'glasses',
      'crown',
    ]);
    expect(new Set(AR_MASK_PACKS.map((p) => p.emoji)).size).toBe(6);

    const easy = AR_MASK_DIFFICULTIES[1];
    const med = AR_MASK_DIFFICULTIES[2];
    const hard = AR_MASK_DIFFICULTIES[3];
    expect(easy.mouthOpen).toBeLessThan(med.mouthOpen);
    expect(med.mouthOpen).toBeLessThan(hard.mouthOpen);
    expect(easy.blink).toBeLessThan(med.blink);
    expect(med.blink).toBeLessThan(hard.blink);
    expect(easy.pucker).toBeLessThan(med.pucker);
    expect(med.pucker).toBeLessThan(hard.pucker);
    expect(easy.tilt).toBeLessThan(med.tilt);
    expect(med.tilt).toBeLessThan(hard.tilt);
  });

  it('edge-triggers mouth, blink, pucker, and tilt with cooldown and release hysteresis', () => {
    const cfg = AR_MASK_DIFFICULTIES[2];
    const tracker = createFaceTriggerTracker();

    // Below threshold triggers nothing
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.1, blink: 0.1, pucker: 0.1, tilt: 0.05 }, tracker, cfg, 0.1),
    ).toEqual([]);

    // Opening mouth triggers once
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual(['mouth']);

    // Holding mouth open does not re-trigger even after cooldown passes
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 1.0),
    ).toEqual([]);

    // Closing below hysteresis re-arms, then opening triggers again
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.1, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual([]);
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.45, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual(['mouth']);

    // Blink, pucker, and tilt can trigger simultaneously
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0, blink: 0.6, pucker: 0.55, tilt: -0.35 }, tracker, cfg, 0.1),
    ).toEqual(['blink', 'pucker', 'tilt']);
  });
});

describe('ArMasksGame controls', () => {
  it('switches mask packs and difficulty levels cleanly via TwinShell controls', () => {
    render(
      <LanguageProvider>
        <ArMasksGame
          mascot="finny"
          paused={false}
          mode="1p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('emoji-pick-dragon').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-2').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('emoji-pick-frog'));
    expect(screen.getByTestId('emoji-pick-frog').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('emoji-pick-dragon').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByTestId('emoji-pick-bunny'));
    expect(screen.getByTestId('emoji-pick-bunny').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-1'));
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-3'));
    expect(screen.getByTestId('twin-speed-3').getAttribute('aria-pressed')).toBe('true');
  });
});
