import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { VOICE_CLIPS } from '../i18n/translations';
import { playVoice } from '../audio/audioManager';
import { createFaceLandmarker } from '../vision/mediapipeLoader';
import {
  CAREER_DIFFICULTIES,
  CAREER_PACKS,
  CAREER_PROP_BOUNDS,
  CareerFaceSlot,
  CareerPlayGame,
  ENDLESS_MILESTONE_STEP,
  MAX_CAREER_FACES,
  MISSION_GOAL_GROUP,
  MISSION_GOAL_SOLO,
  assignMixCareers,
  createCareerProps,
  createCareerTriggerTracker,
  cycleCareerId,
  evaluateCareerTriggers,
  getCareerMissionGoal,
  helpNearestCareerProp,
  matchFacesToSlots,
  stepCareerProps,
} from '../games/twin/CareerPlayGame';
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

function makeFace(x: number, y: number, side: 'L' | 'R' = 'L'): TwinFace {
  return {
    side,
    x,
    y,
    size: 100,
    foreheadX: x,
    foreheadY: y - 40,
    mouthX: x,
    mouthY: y + 30,
    leftEyeX: x - 20,
    leftEyeY: y - 10,
    rightEyeX: x + 20,
    rightEyeY: y - 10,
    mouthOpen: 0,
    smile: 0,
    blink: 0,
    pucker: 0,
    browsUp: 0,
    tilt: 0,
  };
}

describe('CareerPlayGame packs, triggers, props & multi-face slots', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defines 14 unique occupations with valid voice clips and ascending difficulty thresholds', () => {
    expect(CAREER_PACKS).toHaveLength(14);
    expect(CAREER_PACKS.map((p) => p.id)).toEqual([
      'doctor',
      'firefighter',
      'police',
      'chef',
      'astronaut',
      'pilot',
      'superhero',
      'wizard',
      'pirate',
      'royal',
      'popstar',
      'builder',
      'diver',
      'artist',
    ]);
    expect(new Set(CAREER_PACKS.map((p) => p.emoji)).size).toBe(14);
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
    expect(easy.cooldownSec).toBeLessThan(med.cooldownSec);
    expect(med.cooldownSec).toBeLessThan(hard.cooldownSec);

    expect(MAX_CAREER_FACES).toBe(4);
    expect(ENDLESS_MILESTONE_STEP).toBe(15);
    expect(getCareerMissionGoal('1p')).toBe(MISSION_GOAL_SOLO);
    expect(getCareerMissionGoal('2p')).toBe(MISSION_GOAL_GROUP);
    expect(cycleCareerId('artist')).toBe('doctor');
    expect(cycleCareerId('pilot')).toBe('superhero');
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
      evaluateCareerTriggers({ mouthOpen: 0.5, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 1.5),
    ).toEqual([]);
    // Release re-arms
    expect(
      evaluateCareerTriggers({ mouthOpen: 0.05, blink: 0, pucker: 0, tilt: 0 }, tracker, cfg, 0.1),
    ).toEqual([]);
    expect(
      evaluateCareerTriggers({ mouthOpen: 0.45, blink: 0.55, pucker: 0.5, tilt: 0.35 }, tracker, cfg, 0.1),
    ).toEqual(['mouth', 'blink', 'pucker', 'tilt']);
  });

  it('spawns 4 safe-bound perimeter props, celebrates the nearest one, and respawns after 1.0s', () => {
    const rand = makeRand(0.4);
    const props = createCareerProps('firefighter', rand);
    expect(props).toHaveLength(4);
    expect(CAREER_PROP_BOUNDS.maxY).toBe(0.66);
    for (const p of props) {
      expect(p.nx).toBeGreaterThanOrEqual(CAREER_PROP_BOUNDS.minX);
      expect(p.nx).toBeLessThanOrEqual(CAREER_PROP_BOUNDS.maxX);
      expect(p.ny).toBeGreaterThanOrEqual(CAREER_PROP_BOUNDS.minY);
      expect(p.ny).toBeLessThanOrEqual(CAREER_PROP_BOUNDS.maxY);
      expect(p.status).toBe('active');
    }

    const helped = helpNearestCareerProp(props, 0.14, 0.28, 2.0);
    expect(helped).not.toBeNull();
    expect(helped?.slot).toBe(0);
    expect(helped?.status).toBe('celebrating');
    expect(helped?.celebrateUntil).toBeCloseTo(3.0, 5);

    stepCareerProps(props, 0.1, CAREER_DIFFICULTIES[2], 2.5, 'firefighter', rand);
    expect(props[0].status).toBe('celebrating');

    stepCareerProps(props, 0.1, CAREER_DIFFICULTIES[2], 3.1, 'firefighter', rand);
    expect(props[0].status).toBe('active');
  });

  it('tracks up to 4 faces smoothly with persistent slots and distinct mix-mode roles', () => {
    const slots: CareerFaceSlot[] = [];
    const faces4 = [
      makeFace(120, 200, 'L'),
      makeFace(300, 210, 'L'),
      makeFace(520, 205, 'R'),
      makeFace(740, 215, 'R'),
    ];

    const matchedMix = matchFacesToSlots(faces4, slots, 1.0, 'superhero', 'mix');
    expect(matchedMix).toHaveLength(4);
    expect(matchedMix.map((m) => m.slot.slotId)).toEqual([0, 1, 2, 3]);
    expect(new Set(matchedMix.map((m) => m.slot.careerId)).size).toBe(4);
    expect(matchedMix[0].slot.careerId).toBe('superhero');

    const slot1Role = matchedMix[1].slot.careerId;
    // Slot 1 briefly leaves frame for 1.0s then returns near same spot
    const withoutSlot1 = [makeFace(125, 202, 'L'), makeFace(522, 206, 'R'), makeFace(738, 216, 'R')];
    matchFacesToSlots(withoutSlot1, slots, 2.0, 'superhero', 'mix');
    expect(slots).toHaveLength(4);

    const returned = matchFacesToSlots(
      [makeFace(128, 200, 'L'), makeFace(308, 208, 'L'), makeFace(525, 204, 'R'), makeFace(742, 214, 'R')],
      slots,
      2.6,
      'superhero',
      'mix',
    );
    expect(returned.find((m) => m.slot.slotId === 1)?.slot.careerId).toBe(slot1Role);

    // Same mode syncs all active slots to defaultCareer
    const matchedSame = matchFacesToSlots(faces4, slots, 3.0, 'wizard', 'same');
    expect(matchedSame.every((m) => m.slot.careerId === 'wizard')).toBe(true);

    // assignMixCareers keeps slot 0 on baseCareer and makes all slots distinct
    assignMixCareers(slots, 'pirate', makeRand(0.7));
    const ordered = [...slots].sort((a, b) => a.slotId - b.slotId);
    expect(ordered[0].careerId).toBe('pirate');
    expect(new Set(ordered.map((s) => s.careerId)).size).toBe(4);
  });
});

describe('CareerPlayGame controls, modes & role announcements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests 4 faces by default in 2p group mode and 1 face in 1p mode', () => {
    const { unmount } = render(
      <LanguageProvider>
        <CareerPlayGame
          mascot="finny"
          paused={false}
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(createFaceLandmarker).toHaveBeenCalledWith(4);
    unmount();

    vi.clearAllMocks();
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
    expect(createFaceLandmarker).toHaveBeenCalledWith(1);
    expect(screen.queryByTestId('career-team-mix')).toBeNull();
  });

  it('switches occupations, plays bilingual role voice clips, and toggles Endless/Mission, Mix Squad, and Photo controls', () => {
    const onOpenPhotoBooth = vi.fn();
    render(
      <LanguageProvider>
        <CareerPlayGame
          mascot="finny"
          paused={false}
          mode="2p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('emoji-pick-doctor').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('career-playmode-endless').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('career-team-same').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-2').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByTestId('career-shuffle-btn')).toBeNull();

    // Switch to new occupations
    fireEvent.click(screen.getByTestId('emoji-pick-superhero'));
    expect(screen.getByTestId('emoji-pick-superhero').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('emoji-pick-doctor').getAttribute('aria-pressed')).toBe('false');
    expect(playVoice).toHaveBeenCalledWith('career_superhero', 'yue');

    fireEvent.click(screen.getByTestId('emoji-pick-wizard'));
    expect(screen.getByTestId('emoji-pick-wizard').getAttribute('aria-pressed')).toBe('true');
    expect(playVoice).toHaveBeenCalledWith('career_wizard', 'yue');

    // Toggle Mission vs Endless
    fireEvent.click(screen.getByTestId('career-playmode-mission'));
    expect(screen.getByTestId('career-playmode-mission').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('career-playmode-endless').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByTestId('career-playmode-endless'));
    expect(screen.getByTestId('career-playmode-endless').getAttribute('aria-pressed')).toBe('true');

    // Toggle Mix Squad & Shuffle
    fireEvent.click(screen.getByTestId('career-team-mix'));
    expect(screen.getByTestId('career-team-mix').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('career-shuffle-btn')).toBeTruthy();

    vi.clearAllMocks();
    fireEvent.click(screen.getByTestId('career-shuffle-btn'));
    expect(playVoice).toHaveBeenCalled();

    // Photo button
    fireEvent.click(screen.getByTestId('career-photo-btn'));
    expect(onOpenPhotoBooth).toHaveBeenCalledTimes(1);

    // Difficulty toggles
    fireEvent.click(screen.getByTestId('twin-speed-1'));
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-3'));
    expect(screen.getByTestId('twin-speed-3').getAttribute('aria-pressed')).toBe('true');
  });
});
