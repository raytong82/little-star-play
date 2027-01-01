import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { createFaceLandmarker } from '../vision/mediapipeLoader';
import {
  AR_MASK_DIFFICULTIES,
  AR_MASK_PACKS,
  ArMasksGame,
  MAX_MASK_FACES,
  MaskFaceSlot,
  assignMixMasks,
  createFaceTriggerTracker,
  cycleMaskId,
  evaluateFaceMagicTriggers,
  getMaskMissionGoal,
  matchMaskFacesToSlots,
} from '../games/twin/ArMasksGame';
import type { TwinFace } from '../games/twin/twinKit';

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

function makeFace(x: number, y: number, side: 'L' | 'R' = 'L'): TwinFace {
  return {
    side,
    x,
    y,
    size: 120,
    foreheadX: x,
    foreheadY: y - 50,
    mouthX: x,
    mouthY: y + 32,
    leftEyeX: x - 24,
    leftEyeY: y - 14,
    rightEyeX: x + 24,
    rightEyeY: y - 14,
    mouthOpen: 0,
    smile: 0,
    blink: 0,
    pucker: 0,
    browsUp: 0,
    tilt: 0,
  };
}

describe('ArMasksGame mask packs, difficulty & 4P slot logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defines 12 unique mask packs, cycling, mission goals, and ascending difficulty thresholds & cooldowns', () => {
    expect(AR_MASK_PACKS).toHaveLength(12);
    expect(AR_MASK_PACKS.map((p) => p.id)).toEqual([
      'dragon',
      'lion',
      'frog',
      'bunny',
      'glasses',
      'crown',
      'unicorn',
      'panda',
      'dino',
      'cat',
      'shark',
      'robot',
    ]);
    expect(new Set(AR_MASK_PACKS.map((p) => p.emoji)).size).toBe(12);
    expect(MAX_MASK_FACES).toBe(4);
    expect(getMaskMissionGoal('1p')).toBe(16);
    expect(getMaskMissionGoal('2p')).toBe(24);
    expect(cycleMaskId('dragon')).toBe('lion');
    expect(cycleMaskId('robot')).toBe('dragon');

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
    expect(easy.cooldownSec).toBeLessThan(med.cooldownSec);
    expect(med.cooldownSec).toBeLessThan(hard.cooldownSec);
  });

  it('edge-triggers mouth, blink, pucker, and tilt with cooldown and release hysteresis', () => {
    const cfg = AR_MASK_DIFFICULTIES[2];
    const tracker = createFaceTriggerTracker();

    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.1, blink: 0.1, pucker: 0.1, tilt: 0.05 }, tracker, cfg, 0.1),
    ).toEqual([]);
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual(['mouth']);
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 1.0),
    ).toEqual([]);
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.1, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual([]);
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0.45, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual(['mouth']);
    expect(
      evaluateFaceMagicTriggers({ mouthOpen: 0, blink: 0.6, pucker: 0.55, tilt: -0.35 }, tracker, cfg, 0.1),
    ).toEqual(['blink', 'pucker', 'tilt']);
  });

  it('matches up to 4 faces stably and assigns distinct masks in Mix mode', () => {
    const slots: MaskFaceSlot[] = [];
    const faces = [makeFace(100, 180), makeFace(260, 180), makeFace(420, 180), makeFace(580, 180)];
    const matched = matchMaskFacesToSlots(faces, slots, 1.0, 'dragon', 'mix');
    expect(matched).toHaveLength(4);
    expect(new Set(slots.map((s) => s.maskId)).size).toBe(4);

    // Next frame with slight motion preserves slot identity
    const moved = [makeFace(112, 185), makeFace(255, 178), makeFace(428, 182), makeFace(575, 179)];
    const prevIds = slots.map((s) => s.slotId);
    const matched2 = matchMaskFacesToSlots(moved, slots, 1.2, 'dragon', 'mix');
    expect(matched2.map((m) => m.slot.slotId)).toEqual(prevIds);

    // assignMixMasks gives distinct masks anchored on baseMask
    assignMixMasks(slots, 'unicorn', () => 0.25);
    expect(slots[0].maskId).toBe('unicorn');
    expect(new Set(slots.map((s) => s.maskId)).size).toBe(4);

    // Same mode aligns all matched slots to defaultMask
    matchMaskFacesToSlots(moved, slots, 1.5, 'robot', 'same');
    expect(slots.every((s) => s.maskId === 'robot')).toBe(true);
  });
});

describe('ArMasksGame controls & face landmarker sizing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defaults to 2p group mode calling createFaceLandmarker(4) and exposes play/team/photo/mask controls', () => {
    const onOpenPhotoBooth = vi.fn();
    render(
      <LanguageProvider>
        <ArMasksGame
          mascot="finny"
          paused={false}
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(createFaceLandmarker).toHaveBeenCalledWith(4);
    expect(screen.getByTestId('ar-playmode-endless').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('ar-team-same').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('ar-playmode-mission'));
    expect(screen.getByTestId('ar-playmode-mission').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('ar-team-mix'));
    expect(screen.getByTestId('ar-team-mix').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('ar-shuffle-btn')).toBeTruthy();
    fireEvent.click(screen.getByTestId('ar-shuffle-btn'));

    fireEvent.click(screen.getByTestId('ar-photo-btn'));
    expect(onOpenPhotoBooth).toHaveBeenCalledTimes(1);

    // Bottom scrollable dock includes new masks
    fireEvent.click(screen.getByTestId('emoji-pick-unicorn'));
    expect(screen.getByTestId('emoji-pick-unicorn').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('emoji-pick-robot'));
    expect(screen.getByTestId('emoji-pick-robot').getAttribute('aria-pressed')).toBe('true');
  });

  it('calls createFaceLandmarker(1) in 1p mode and switches speed levels cleanly', () => {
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

    expect(createFaceLandmarker).toHaveBeenCalledWith(1);
    expect(screen.queryByTestId('ar-team-same')).toBeNull();
    expect(screen.getByTestId('emoji-pick-dragon').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-2').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-1'));
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('twin-speed-3'));
    expect(screen.getByTestId('twin-speed-3').getAttribute('aria-pressed')).toBe('true');
  });
});
