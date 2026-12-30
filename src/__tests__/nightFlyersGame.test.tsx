import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import {
  FLYER_BOUNDS,
  FLYER_PACKS,
  NIGHT_FLYER_DIFFICULTIES,
  NightFlyersGame,
  createFlyers,
  reconcileFlyersForDifficulty,
  stepFlyer,
} from '../games/twin/NightFlyersGame';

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

function makeDeterministicRand(seed = 0.42) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

describe('NightFlyersGame simulation & packs', () => {
  it('creates 6 spread-out flyers inside FLYER_BOUNDS for all 7 packs', () => {
    expect(FLYER_PACKS).toHaveLength(7);
    const expectedPackIds = ['mix', 'butterfly', 'bat', 'bee', 'owl', 'fairy', 'ufo'];
    expect(FLYER_PACKS.map((p) => p.id)).toEqual(expectedPackIds);

    for (const pack of FLYER_PACKS) {
      const flyers = createFlyers(pack.id, 2, makeDeterministicRand(0.3));
      expect(flyers).toHaveLength(6);
      for (const fl of flyers) {
        expect(fl.nx).toBeGreaterThanOrEqual(FLYER_BOUNDS.minX);
        expect(fl.nx).toBeLessThanOrEqual(FLYER_BOUNDS.maxX);
        expect(fl.ny).toBeGreaterThanOrEqual(FLYER_BOUNDS.minY);
        expect(fl.ny).toBeLessThanOrEqual(FLYER_BOUNDS.maxY);
        expect(pack.creatures).toContain(fl.emoji);
      }
      if (pack.id === 'mix') {
        expect(new Set(flyers.map((f) => f.emoji)).size).toBe(6);
      } else {
        expect(new Set(flyers.map((f) => f.emoji)).size).toBe(1);
      }
    }
  });

  it('orders difficulty speed and resting rules strictly from Easy to Hard', () => {
    const easy = NIGHT_FLYER_DIFFICULTIES[1];
    const med = NIGHT_FLYER_DIFFICULTIES[2];
    const hard = NIGHT_FLYER_DIFFICULTIES[3];

    expect(easy.speed).toBeLessThan(med.speed);
    expect(med.speed).toBeLessThan(hard.speed);
    expect(easy.canRest).toBe(true);
    expect(med.canRest).toBe(true);
    expect(hard.canRest).toBe(false);
    expect(easy.restMinSec).toBeGreaterThan(med.restMinSec);
    expect(easy.restMaxSec).toBeGreaterThan(med.restMaxSec);
    expect(easy.litSpeedFactor).toBeLessThan(med.litSpeedFactor);
    expect(med.litSpeedFactor).toBeLessThan(hard.litSpeedFactor);
  });

  it('starts resting flyers on Easy/Medium and zero resting on Hard', () => {
    const easy = createFlyers('mix', 1, makeDeterministicRand(0.1));
    const med = createFlyers('mix', 2, makeDeterministicRand(0.1));
    const hard = createFlyers('mix', 3, makeDeterministicRand(0.1));

    expect(easy.filter((f) => f.state === 'resting')).toHaveLength(2);
    expect(med.filter((f) => f.state === 'resting')).toHaveLength(1);
    expect(hard.filter((f) => f.state === 'resting')).toHaveLength(0);
    expect(hard.every((f) => f.stateTimer === Infinity)).toBe(true);
  });

  it('transitions flying -> resting (stationary) -> flying on Easy & Medium', () => {
    const rand = makeDeterministicRand(0.5);
    for (const diff of [1, 2] as const) {
      const cfg = NIGHT_FLYER_DIFFICULTIES[diff];
      const flyer = createFlyers('bat', diff, rand)[5];
      flyer.state = 'flying';
      flyer.stateTimer = 0.05;

      // Trigger transition into resting
      stepFlyer(flyer, 0.1, cfg, 1.0, false, rand);
      expect(flyer.state).toBe('resting');
      const restX = flyer.nx;
      const restY = flyer.ny;

      // Remains stationary while resting
      stepFlyer(flyer, 0.25, cfg, 1.25, false, rand);
      expect(flyer.nx).toBe(restX);
      expect(flyer.ny).toBe(restY);

      // Transitions back to flying when rest timer expires (unlit)
      flyer.stateTimer = 0.05;
      stepFlyer(flyer, 0.1, cfg, 1.35, false, rand);
      expect(flyer.state).toBe('flying');
    }
  });

  it('never rests on Hard and immediately wakes resting flyers when switching to Hard', () => {
    const rand = makeDeterministicRand(0.7);
    const hardCfg = NIGHT_FLYER_DIFFICULTIES[3];
    const flyers = createFlyers('butterfly', 1, rand);
    expect(flyers.some((f) => f.state === 'resting')).toBe(true);

    reconcileFlyersForDifficulty(flyers, 3, rand);
    expect(flyers.every((f) => f.state === 'flying' && f.stateTimer === Infinity)).toBe(true);

    for (let i = 0; i < 60; i++) {
      stepFlyer(flyers[0], 0.1, hardCfg, i * 0.1, false, rand);
      expect(flyers[0].state).toBe('flying');
    }

    // Switching back from Hard to Easy clamps Infinity timers to finite staggered values
    reconcileFlyersForDifficulty(flyers, 1, rand);
    for (const fl of flyers) {
      expect(Number.isFinite(fl.stateTimer)).toBe(true);
      expect(fl.stateTimer).toBeLessThanOrEqual(NIGHT_FLYER_DIFFICULTIES[1].flyMaxSec);
    }
  });

  it('slows down in beam, catches at dwellSeconds, holds resting flyer when nearly caught, and decays gently unlit', () => {
    const rand = makeDeterministicRand(0.2);
    const cfg = NIGHT_FLYER_DIFFICULTIES[2];

    // Speed slowdown when lit
    const unlitFlyer = createFlyers('owl', 2, rand)[3];
    unlitFlyer.state = 'flying';
    unlitFlyer.nx = 0.5;
    unlitFlyer.ny = 0.5;
    unlitFlyer.vx = 1;
    unlitFlyer.vy = 0;
    unlitFlyer.stateTimer = 10;

    const litFlyer = { ...unlitFlyer, trail: [] };
    stepFlyer(unlitFlyer, 0.1, cfg, 0, false, rand);
    stepFlyer(litFlyer, 0.1, cfg, 0, true, rand);
    expect(litFlyer.nx - 0.5).toBeLessThan(unlitFlyer.nx - 0.5);
    expect(litFlyer.dwell).toBeCloseTo(0.1, 5);

    // Unlit dwell decays gently without going negative
    stepFlyer(litFlyer, 0.1, cfg, 0.1, false, rand);
    expect(litFlyer.dwell).toBeCloseTo(0.1 - 0.1 * cfg.dwellDecayPerSec, 5);
    stepFlyer(litFlyer, 5, cfg, 5.1, false, rand);
    expect(litFlyer.dwell).toBe(0);

    // Hold resting flyer briefly if lit and dwell > 0.06
    const resting = createFlyers('fairy', 1, rand)[0];
    resting.state = 'resting';
    resting.stateTimer = 0.02;
    resting.dwell = 0.2;
    stepFlyer(resting, 0.05, NIGHT_FLYER_DIFFICULTIES[1], 1.0, true, rand);
    expect(resting.state).toBe('resting');
    expect(resting.stateTimer).toBeCloseTo(0.15, 5);

    // Completing dwell marks flyer as found
    const { justFound } = stepFlyer(resting, 0.3, NIGHT_FLYER_DIFFICULTIES[1], 1.3, true, rand);
    expect(justFound).toBe(true);
    expect(resting.found).toBe(true);
  });
});

describe('NightFlyersGame controls', () => {
  it('switches flyer packs and difficulty levels cleanly via TwinShell controls', () => {
    render(
      <LanguageProvider>
        <NightFlyersGame
          mascot="finny"
          paused={false}
          mode="1p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('emoji-pick-mix').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-2').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('emoji-pick-bat'));
    expect(screen.getByTestId('emoji-pick-bat').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('emoji-pick-mix').getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByTestId('emoji-pick-butterfly'));
    expect(screen.getByTestId('emoji-pick-butterfly').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-1'));
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('twin-speed-3'));
    expect(screen.getByTestId('twin-speed-3').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('twin-speed-1').getAttribute('aria-pressed')).toBe('false');
  });
});
