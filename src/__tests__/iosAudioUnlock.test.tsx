import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetSfxForTests,
  getSharedAudioContext,
  installGlobalAudioUnlock,
  playPop,
  playSuccessChime,
  unlockSfx,
} from '../audio/sfx';
import { unlockMelodyAudio } from '../audio/melodyPlayer';
import { unlockSpeechAudio } from '../audio/speechTokenPlayer';

type MockAudioState = 'suspended' | 'running' | 'interrupted' | 'closed';

class MockAudioContext {
  static instances: MockAudioContext[] = [];
  state: MockAudioState = 'suspended';
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  oscillatorsStarted = 0;
  bufferSourcesStarted = 0;
  resumeCalls = 0;

  constructor() {
    MockAudioContext.instances.push(this);
  }

  resume = vi.fn().mockImplementation(() => {
    this.resumeCalls++;
    if (this.state === 'suspended' || this.state === 'interrupted') {
      this.state = 'running';
    }
    return Promise.resolve();
  });

  createOscillator = vi.fn().mockImplementation(() => ({
    type: 'sine',
    frequency: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
    start: vi.fn(() => {
      this.oscillatorsStarted++;
    }),
    stop: vi.fn(),
  }));

  createGain = vi.fn().mockImplementation(() => ({
    gain: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  }));

  createBuffer = vi.fn().mockImplementation((_ch: number, len: number) => ({
    getChannelData: () => new Float32Array(len),
  }));

  createBufferSource = vi.fn().mockImplementation(() => ({
    buffer: null,
    connect: vi.fn(),
    start: vi.fn(() => {
      this.bufferSourcesStarted++;
    }),
    stop: vi.fn(),
  }));
}

describe('iOS Safari Web Audio unlock, audioSession, and interrupted-state recovery', () => {
  const origAudioContext = window.AudioContext;
  const origAudioSession = Object.getOwnPropertyDescriptor(navigator, 'audioSession');

  beforeEach(() => {
    _resetSfxForTests();
    MockAudioContext.instances = [];
    window.AudioContext = MockAudioContext as unknown as typeof AudioContext;
  });

  afterEach(() => {
    _resetSfxForTests();
    window.AudioContext = origAudioContext;
    if (origAudioSession) {
      Object.defineProperty(navigator, 'audioSession', origAudioSession);
    } else {
      delete (navigator as unknown as { audioSession?: unknown }).audioSession;
    }
  });

  it('sets navigator.audioSession.type to playback (iOS 17+ silent-switch fix) and plays silent buffer on unlockSfx', () => {
    const audioSession = { type: 'ambient' };
    Object.defineProperty(navigator, 'audioSession', {
      configurable: true,
      writable: true,
      value: audioSession,
    });

    unlockSfx();

    expect(audioSession.type).toBe('playback');
    expect(MockAudioContext.instances).toHaveLength(1);
    const ctx = MockAudioContext.instances[0];
    expect(ctx.resumeCalls).toBeGreaterThanOrEqual(1);
    expect(ctx.bufferSourcesStarted).toBeGreaterThanOrEqual(1);
  });

  it('resumes from iOS Safari interrupted state and recreates context if closed', () => {
    const ctx1 = getSharedAudioContext() as unknown as MockAudioContext;
    expect(ctx1).toBeTruthy();
    ctx1.state = 'interrupted';

    // Accessing shared context while interrupted triggers resume() -> running
    const resumed = getSharedAudioContext() as unknown as MockAudioContext;
    expect(resumed).toBe(ctx1);
    expect(ctx1.state).toBe('running');

    // Closed context is cleanly recreated
    ctx1.state = 'closed';
    const ctx2 = getSharedAudioContext() as unknown as MockAudioContext;
    expect(ctx2).not.toBe(ctx1);
    expect(MockAudioContext.instances).toHaveLength(2);
  });

  it('waits for ctx.resume() before scheduling SFX oscillators when suspended or interrupted', async () => {
    let resolveResume!: () => void;
    const ctx = getSharedAudioContext() as unknown as MockAudioContext;
    ctx.state = 'interrupted';
    ctx.resume = vi.fn().mockImplementation(
      () =>
        new Promise<void>((res) => {
          resolveResume = () => {
            ctx.state = 'running';
            res();
          };
        }),
    );

    playPop(2);
    // Not scheduled yet while still interrupted
    expect(ctx.oscillatorsStarted).toBe(0);

    resolveResume();
    await Promise.resolve();
    await Promise.resolve();

    // Scheduled cleanly once resumed to running!
    expect(ctx.oscillatorsStarted).toBe(1);

    // Subsequent calls while running schedule synchronously (0ms latency)
    playSuccessChime();
    expect(ctx.oscillatorsStarted).toBe(5);
  });

  it('shares a single AudioContext across sfx, melodyPlayer, and speechTokenPlayer', () => {
    unlockSfx();
    unlockMelodyAudio();
    unlockSpeechAudio();
    expect(MockAudioContext.instances).toHaveLength(1);
  });

  it('installs and cleans up global touchstart/pointerdown/visibilitychange unlock listeners', () => {
    const teardown = installGlobalAudioUnlock();
    expect(MockAudioContext.instances).toHaveLength(0);

    window.dispatchEvent(new Event('touchstart'));
    expect(MockAudioContext.instances).toHaveLength(1);
    const ctx = MockAudioContext.instances[0];

    // Simulate returning from background while iOS put context in interrupted state
    ctx.state = 'interrupted';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ctx.state).toBe('running');

    teardown();
    const prevBufferCount = ctx.bufferSourcesStarted;
    window.dispatchEvent(new Event('pointerdown'));
    expect(ctx.bufferSourcesStarted).toBe(prevBufferCount);
  });
});
