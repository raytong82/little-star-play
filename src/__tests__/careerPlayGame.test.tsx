import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { VOICE_CLIPS } from '../i18n/translations';
import { playVoice } from '../audio/audioManager';
import {
  CAREER_DIFFICULTIES,
  CAREER_PACKS,
  CAREER_PROP_BOUNDS,
  CareerPlayGame,
  createCareerProps,
  createCareerTriggerTracker,
  evaluateCareerTriggers,
  helpNearestCareerProp,
  stepCareerProps,
} from '../games/twin/CareerPlayGame';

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
  playRinseSplash: vi.fn(),
  unlockSfx: vi.fn(),
}));
vi.mock('../vision/mediapipeLoader', () => ({
  createHandLandmarker: vi.fn(() => new Promise(() => {})),
  createFaceLandmarker: vi.fn(() => new Promise(() => {})),
}));

function makeRand(seed = 0.31) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

describe('CareerPlayGame packs, triggers & props', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defines 6 unique occupations with valid voice clips and ascending difficulty thresholds', () => {
    expect(CAREER_PACKS).toHaveLength(6);
    expect(CAREER_PACKS.map((p) => p.id)).toEqual([
      'doctor',
      'firefighter',
      'police',
      'chef',
      'astronaut',
      'pilot',
    ]);
    expect(new Set(CAREER_PACKS.map((p) => p.emoji)).size).toBe(6);
    for (const pack of CAREER_PACKS) {
      expect(pack.voiceClip in VOICE_CLIPS).toBe(true);
    }

    const easy = CAREER_DIFFICULTIES[1];
    const med = CAREER_DIFFICULTIES[2];
    const hard = CAREER_DIFFICULTIES[3];
    expect(easy.mouthOpen).toBeLessThan(med.mouthOpen);
    expect(med.mouthOpen).toBeLessThan(hard.mouthOpen);
    expect(easy.blink).toBeLessThan(med.blink);
    expect(med.blink).toBeLessThan(hard.blink);
    expect(easy.propSpeed).toBeLessThan(med.propSpeed);
    expect(med.propSpeed).toBeLessThan(hard.propSpeed);
  });

  it('edge-triggers mouth, blink, pucker, and tilt with cooldown and release hysteresis', () => {
    const cfg = CAREER_DIFFICULTIES[2];
    const tracker = createCareerTriggerTracker();

    expect(
      evaluateCareerTriggers({ mouthOpen: 0.1, blink: 0.1, pucker: 0.1, tilt: 0.05 }, tracker, cfg, 0.1),
    ).toEqual([]);
    expect(
      evaluateCareerTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual(['mouth']);
    // Holding does not re-trigger
    expect(
      evaluateCareerTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 1.0),
    ).toEqual([]);
    // Release re-arms
    expect(
      evaluateCareerTriggers({ mouthOpen: 0.05, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual([]);
    expect(
      evaluateCareerTriggers({ mouthOpen: 0.45, blink: 0.55, pucker: 0.5, tilt: 0.35 }, tracker, cfg, 0.1),
    ).toEqual(['mouth', 'blink', 'pucker', 'tilt']);
  });

  it('spawns 3 safe-bound props, celebrates the nearest one, and respawns after 1.0s', () => {
    const rand = makeRand(0.4);
    const props = createCareerProps('firefighter', rand);
    expect(props).toHaveLength(3);
    for (const p of props) {
      expect(p.nx).toBeGreaterThanOrEqual(CAREER_PROP_BOUNDS.minX);
      expect(p.nx).toBeLessThanOrEqual(CAREER_PROP_BOUNDS.maxX);
      expect(p.ny).toBeGreaterThanOrEqual(CAREER_PROP_BOUNDS.minY);
      expect(p.ny).toBeLessThanOrEqual(CAREER_PROP_BOUNDS.maxY);
      expect(p.status).toBe('active');
    }

    const helped = helpNearestCareerProp(props, 0.16, 0.34, 2.0);
    expect(helped).not.toBeNull();
    expect(helped?.slot).toBe(0);
    expect(helped?.status).toBe('celebrating');
    expect(helped?.celebrateUntil).toBeCloseTo(3.0, 5);

    stepCareerProps(props, 0.1, CAREER_DIFFICULTIES[2], 2.5, 'firefighter', rand);
    expect(props[0].status).toBe('celebrating');

    stepCareerProps(props, 0.1, CAREER_DIFFICULTIES[2], 3.1, 'firefighter', rand);
    expect(props[0].status).toBe('active');
  });
});

describe('CareerPlayGame controls & role announcements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('switches occupations, plays bilingual role voice clips, and toggles difficulty cleanly', () => {
    render(
      <LanguageProvider>
        <CareerPlayGame
          mascot="finny"
          paused={false}
          mode="1p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('emoji-pick-doctor').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-2').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('emoji-pick-firefighter'));
    expect(screen.getByTestId('emoji-pick-firefighter').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('emoji-pick-doctor').getAttribute('aria-pressed')).toBe('false');
    expect(playVoice).toHaveBeenCalledWith('career_firefighter', 'yue');

    fireEvent.click(screen.getByTestId('emoji-pick-police'));
    expect(screen.getByTestId('emoji-pick-police').getAttribute('aria-pressed')).toBe('true');
    expect(playVoice).toHaveBeenCalledWith('career_police', 'yue');

    fireEvent.click(screen.getByTestId('twin-speed-1'));
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-3'));
    expect(screen.getByTestId('twin-speed-3').getAttribute('aria-pressed')).toBe('true');
  });
});
