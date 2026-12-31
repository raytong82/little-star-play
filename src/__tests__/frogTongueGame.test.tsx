import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import {
  FROG_DIFFICULTIES,
  FROG_TARGETS,
  FrogTongueGame,
  POND_BOUNDS,
  createPondTargets,
  pickFrogSide,
  reconcilePondTargets,
  stepPondTarget,
} from '../games/FrogTongueGame';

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
  playFrogSlurp: vi.fn(),
  unlockSfx: vi.fn(),
}));

function makeRand(seed = 0.37) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

describe('FrogTongueGame simulation', () => {
  it('defines 6 target packs and strictly ordered difficulty speeds & rest behavior', () => {
    expect(FROG_TARGETS).toHaveLength(6);
    expect(FROG_TARGETS.map((t) => t.id)).toEqual([
      'fly',
      'butterfly',
      'bee',
      'berry',
      'firefly',
      'donut',
    ]);
    const easy = FROG_DIFFICULTIES[1];
    const med = FROG_DIFFICULTIES[2];
    const hard = FROG_DIFFICULTIES[3];

    expect(easy.speed).toBeLessThan(med.speed);
    expect(med.speed).toBeLessThan(hard.speed);
    expect(easy.canRest).toBe(true);
    expect(med.canRest).toBe(true);
    expect(hard.canRest).toBe(false);
    expect(easy.restMinSec).toBeGreaterThan(med.restMinSec);
  });

  it('creates targets inside POND_BOUNDS with initial rests on Easy/Medium and zero on Hard', () => {
    const easy = createPondTargets(1, makeRand(0.1));
    const med = createPondTargets(2, makeRand(0.1));
    const hard = createPondTargets(3, makeRand(0.1));

    expect(easy.filter((t) => t.motionState === 'resting')).toHaveLength(2);
    expect(med.filter((t) => t.motionState === 'resting')).toHaveLength(1);
    expect(hard.filter((t) => t.motionState === 'resting')).toHaveLength(0);

    for (const t of [...easy, ...med, ...hard]) {
      expect(t.x).toBeGreaterThanOrEqual(POND_BOUNDS.minX);
      expect(t.x).toBeLessThanOrEqual(POND_BOUNDS.maxX);
      expect(t.y).toBeGreaterThanOrEqual(POND_BOUNDS.minY);
      expect(t.y).toBeLessThanOrEqual(POND_BOUNDS.maxY);
    }
  });

  it('transitions flying -> resting on lily pad -> flying and wakes immediately on Hard', () => {
    const rand = makeRand(0.45);
    const easyCfg = FROG_DIFFICULTIES[1];
    let target = createPondTargets(1, rand)[3];
    target.motionState = 'flying';
    target.stateTimer = 0.05;

    target = stepPondTarget(target, 0.1, easyCfg, 1000, 1, rand);
    expect(target.motionState).toBe('resting');
    expect(target.restPadIdx).not.toBeNull();
    const rx = target.x;
    const ry = target.y;

    // Stationary while resting
    target = stepPondTarget(target, 0.2, easyCfg, 1200, 1, rand);
    expect(target.x).toBe(rx);
    expect(target.y).toBe(ry);

    // Wakes up when reconciled to Hard
    const woken = reconcilePondTargets([target], 3, rand)[0];
    expect(woken.motionState).toBe('flying');
    expect(woken.stateTimer).toBe(Infinity);
    expect(woken.restPadIdx).toBeNull();

    // Never rests on Hard
    let hardTarget = woken;
    for (let i = 0; i < 40; i++) {
      hardTarget = stepPondTarget(hardTarget, 0.1, FROG_DIFFICULTIES[3], 2000 + i * 100, 1, rand);
      expect(hardTarget.motionState).toBe('flying');
    }

    // Reconciling back to Easy converts Infinity timer to finite
    const backToEasy = reconcilePondTargets([hardTarget], 1, rand)[0];
    expect(Number.isFinite(backToEasy.stateTimer)).toBe(true);
    expect(backToEasy.stateTimer).toBeLessThanOrEqual(easyCfg.flyMaxSec);
  });

  it('picks center frog in 1P mode and left/right twin frogs in 2P mode', () => {
    expect(pickFrogSide('1p', 20)).toBe('center');
    expect(pickFrogSide('1p', 80)).toBe('center');
    expect(pickFrogSide('2p', 25)).toBe('L');
    expect(pickFrogSide('2p', 75)).toBe('R');
  });
});

describe('FrogTongueGame UI', () => {
  it('switches targets, difficulties, renders twin frogs in 2P, and catches targets on tap', () => {
    render(
      <LanguageProvider>
        <FrogTongueGame
          mascot="mimi"
          mode="2p"
          onEarnStar={vi.fn()}
          onOpenPhotoBooth={vi.fn()}
          onGoHome={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByTestId('frogtongue-frog-L')).toBeTruthy();
    expect(screen.getByTestId('frogtongue-frog-R')).toBeTruthy();
    expect(screen.getByTestId('frogtongue-progress').textContent).toContain('0 / 10');

    fireEvent.click(screen.getByTestId('frogtongue-target-berry'));
    expect(screen.getByTestId('frogtongue-target-berry').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('frogtongue-diff-3'));
    expect(screen.getByTestId('frogtongue-diff-3').getAttribute('aria-pressed')).toBe('true');

    fireEvent.pointerDown(screen.getByTestId('frogtongue-critter-0'));
    expect(screen.getByTestId('frogtongue-critter-0').getAttribute('data-status')).toBe('caught');
    expect(screen.getByTestId('frogtongue-progress').textContent).toContain('1 / 10');
  });
});
