// Lightweight Web Audio API sound effects (pops, chimes, fanfare, gentle bonk)
// Zero external asset latency and works offline on mobile/tablet/desktop.

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: { type: string };
}

// 1-sample silent PCM WAV (44 bytes) used once on older iOS / WKWebView (without navigator.audioSession)
// to promote the hardware audio session from Ambient (muted by Silent switch) to Playback.
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let audioCtx: AudioContext | null = null;
let silentWavUnlocked = false;

function ensurePlaybackAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as NavigatorWithAudioSession;
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers where audioSession is read-only or unsupported
  }
}

function resumeCtxIfNeeded(ctx: AudioContext): Promise<void> {
  // Handle both standard 'suspended' and iOS Safari-specific 'interrupted' states.
  // Always call ctx.resume() directly (never suppress behind a cached promise, because
  // a non-gesture resume() on iOS Safari can stay pending until a real user gesture calls resume()).
  if (ctx.state === 'running') return Promise.resolve();
  try {
    return ctx.resume().catch(() => {});
  } catch {
    return Promise.resolve();
  }
}

/**
 * Shared singleton playback AudioContext used across sfx, melodyPlayer, and speechTokenPlayer.
 * Sharing one playback context avoids hitting iOS Safari's hardware AudioContext limit and
 * ensures a single user gesture / visibility recovery wakes all Web Audio playback.
 */
export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  ensurePlaybackAudioSession();

  if (audioCtx && audioCtx.state === 'closed') {
    audioCtx = null;
  }

  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }

  if (audioCtx && audioCtx.state !== 'running') {
    resumeCtxIfNeeded(audioCtx);
  }
  return audioCtx;
}

export function unlockSfx(): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state !== 'running') {
      resumeCtxIfNeeded(ctx);
    }
    // 1-sample silent buffer unlock required by iOS WebKit on the first user gesture
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // Ignore unlock failures on restricted environments
  }

  // Fallback for iOS 16 / WKWebView where navigator.audioSession is unavailable
  if (!silentWavUnlocked && typeof navigator !== 'undefined' && !('audioSession' in navigator)) {
    silentWavUnlocked = true;
    try {
      const a = new Audio(SILENT_WAV_DATA_URI);
      a.setAttribute('playsinline', '');
      a.volume = 0.01;
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          silentWavUnlocked = false;
        });
      }
    } catch {
      silentWavUnlocked = false;
    }
  }
}

/**
 * Installs global capture-phase gesture and visibility listeners so iOS Safari
 * unlocks Web Audio on the very first touch and automatically recovers after
 * backgrounding, lock-screen, or camera/mic interruptions.
 */
export function installGlobalAudioUnlock(): () => void {
  if (typeof window === 'undefined') return () => {};

  const onGesture = () => {
    unlockSfx();
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      const ctx = getSharedAudioContext();
      if (ctx && ctx.state !== 'running') {
        resumeCtxIfNeeded(ctx);
      }
    }
  };

  const gestureEvents: (keyof WindowEventMap)[] = [
    'touchstart',
    'touchend',
    'pointerdown',
    'click',
    'keydown',
  ];

  for (const ev of gestureEvents) {
    window.addEventListener(ev, onGesture, { capture: true, passive: true });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }
  window.addEventListener('pageshow', onGesture);

  return () => {
    for (const ev of gestureEvents) {
      window.removeEventListener(ev, onGesture, { capture: true });
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility);
    }
    window.removeEventListener('pageshow', onGesture);
  };
}

/**
 * Schedules a Web Audio SFX immediately when running, or waits for ctx.resume()
 * to finish when suspended/interrupted (critical on iOS Safari so first-tap and
 * post-interruption SFX aren't silently swallowed).
 */
function withRunningCtx(play: (ctx: AudioContext) => void): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    try {
      play(ctx);
    } catch {
      // Ignore transient Web Audio scheduling errors
    }
    return;
  }

  resumeCtxIfNeeded(ctx).then(() => {
    if (ctx.state === 'running') {
      try {
        play(ctx);
      } catch {
        // Ignore transient Web Audio scheduling errors
      }
    }
  });
}

/** Test-only helper to reset cached AudioContext state between unit tests. */
export function _resetSfxForTests(): void {
  audioCtx = null;
  silentWavUnlocked = false;
}

export function playPop(pitchOffset = 0) {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 420 + pitchOffset * 45;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.09);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  });
}

export function playSuccessChime() {
  withRunningCtx((ctx) => {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.2, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.3);
    });
  });
}

export function playFanfare() {
  withRunningCtx((ctx) => {
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    const delays = [0, 0.11, 0.22, 0.33, 0.46];
    const durations = [0.14, 0.14, 0.14, 0.14, 0.45];
    const now = ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delays[i]);
      gain.gain.setValueAtTime(0.22, now + delays[i]);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delays[i] + durations[i]);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delays[i]);
      osc.stop(now + delays[i] + durations[i] + 0.02);
    });
  });
}

export function playGentleTryAgain() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  });
}

export function playShutter() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(900, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  });
}

export function playWhackBonk() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    // Gentle cartoon bonk sweep
    const bonkOsc = ctx.createOscillator();
    const bonkGain = ctx.createGain();
    bonkOsc.type = 'sine';
    bonkOsc.frequency.setValueAtTime(460, now);
    bonkOsc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
    bonkGain.gain.setValueAtTime(0.24, now);
    bonkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    bonkOsc.connect(bonkGain);
    bonkGain.connect(ctx.destination);
    bonkOsc.start(now);
    bonkOsc.stop(now + 0.13);

    // Playful dizzy boing warble
    const warbleOsc = ctx.createOscillator();
    const warbleGain = ctx.createGain();
    warbleOsc.type = 'triangle';
    warbleOsc.frequency.setValueAtTime(280, now + 0.06);
    warbleOsc.frequency.linearRampToValueAtTime(520, now + 0.13);
    warbleOsc.frequency.linearRampToValueAtTime(360, now + 0.22);
    warbleGain.gain.setValueAtTime(0.18, now + 0.06);
    warbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    warbleOsc.connect(warbleGain);
    warbleGain.connect(ctx.destination);
    warbleOsc.start(now + 0.06);
    warbleOsc.stop(now + 0.25);
  });
}

export function playBrushScrub() {
  withRunningCtx((ctx) => {
    const duration = 0.09;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.7;
    }

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration);
  });
}

export function playRinseSplash() {
  withRunningCtx((ctx) => {
    const notes = [380, 520, 680, 880];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + i * 0.06 + 0.09);
      gain.gain.setValueAtTime(0.18, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.15);
    });
  });
}

export function playNote(freqHz: number, duration = 0.38) {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmGain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqHz, now);
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freqHz * 2, now);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    harmGain.gain.setValueAtTime(0.08, now);
    harmGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.6);

    osc.connect(gain);
    harmonic.connect(harmGain);
    gain.connect(ctx.destination);
    harmGain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.02);
    harmonic.stop(now + duration * 0.65);
  });
}

export function playChomp() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    // Two cute bouncy crunch taps
    [0, 0.09].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const startFreq = idx === 0 ? 340 : 440;
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.07);
      gain.gain.setValueAtTime(0.24, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  });
}

export function playFreezeChime() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;
    const notes = [1174.66, 880, 659.25]; // D6 A5 E5 sparkly freeze signal
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.2, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.27);
    });
  });
}

const DANCE_BEAT_PENTATONIC = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 440.0, 392.0];

export function playDanceBeatStep(step: number) {
  withRunningCtx((ctx) => {
    const freq = DANCE_BEAT_PENTATONIC[Math.abs(step) % DANCE_BEAT_PENTATONIC.length];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  });
}

export function playBlowSparkle(intensity = 0.6) {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;
    const clamped = Math.min(1, Math.max(0.2, intensity));
    const baseFreq = 520 + clamped * 440;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.4, now + 0.15);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  });
}

export function playCandleBlowOut(candleIndex = 1) {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    // Airy breath-puff noise burst ("pfff")
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
    const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.2, now);
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.13);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.14, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.14);

    // Companion bubbly ascending pop
    const osc = ctx.createOscillator();
    const popGain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 460 + candleIndex * 55;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.75, now + 0.09);

    popGain.gain.setValueAtTime(0.17, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(popGain);
    popGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  });
}

export function playBalloonBoing(pitchStep = 0) {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;
    const baseFreq = 270 + Math.min(pitchStep, 8) * 26;

    // Squishy rubbery balloon bounce sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.13);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Soft warm triangle overtone
    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(baseFreq * 1.5, now);
    overGain.gain.setValueAtTime(0.07, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    overtone.connect(overGain);
    overGain.connect(ctx.destination);
    overtone.start(now);
    overtone.stop(now + 0.1);
  });
}

export type BubbleRevealObjectId =
  | 'elephant'
  | 'lion'
  | 'panda'
  | 'tiger'
  | 'giraffe'
  | 'dolphin'
  | 'firetruck'
  | 'unicorn';

function playToneBurst(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startAt: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.2,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startAt);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startAt + duration);
  }
  gain.gain.setValueAtTime(0.001, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

export function playBubbleRevealJingle(objectId: BubbleRevealObjectId) {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    switch (objectId) {
      case 'panda': {
        // Playful pentatonic bamboo marimba motif
        const notes = [523.25, 659.25, 783.99, 880.0, 783.99, 1046.5];
        const times = [0, 0.13, 0.26, 0.4, 0.56, 0.72];
        const durs = [0.16, 0.16, 0.16, 0.18, 0.16, 0.42];
        notes.forEach((f, i) => {
          playToneBurst(ctx, f, f, now + times[i], durs[i], 'triangle', 0.2);
          playToneBurst(ctx, f * 2, f * 2, now + times[i], durs[i] * 0.6, 'sine', 0.05);
        });
        break;
      }

      case 'tiger': {
        // Playful soft growl sweep + 3-note upbeat fanfare
        const growl = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const growlGain = ctx.createGain();
        growl.type = 'sawtooth';
        growl.frequency.setValueAtTime(185, now);
        growl.frequency.exponentialRampToValueAtTime(110, now + 0.28);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520, now);
        growlGain.gain.setValueAtTime(0.001, now);
        growlGain.gain.linearRampToValueAtTime(0.16, now + 0.04);
        growlGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        growl.connect(filter);
        filter.connect(growlGain);
        growlGain.connect(ctx.destination);
        growl.start(now);
        growl.stop(now + 0.32);

        const fanfare = [392.0, 493.88, 587.33];
        fanfare.forEach((f, i) => {
          playToneBurst(ctx, f, f, now + 0.24 + i * 0.14, i === 2 ? 0.38 : 0.18, 'triangle', 0.2);
        });
        break;
      }

      case 'giraffe': {
        // Ascending tall-neck xylophone scale (C5 -> C6)
        const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];
        scale.forEach((f, i) => {
          playToneBurst(ctx, f, f, now + i * 0.1, i === scale.length - 1 ? 0.42 : 0.16, 'sine', 0.2);
        });
        break;
      }

      case 'dolphin': {
        // Bubbly water splash shimmer + two playful dolphin chirps
        const splashLen = Math.max(1, Math.floor(ctx.sampleRate * 0.22));
        const splashBuf = ctx.createBuffer(1, splashLen, ctx.sampleRate);
        const ch = splashBuf.getChannelData(0);
        for (let i = 0; i < splashLen; i++) {
          ch[i] = (Math.random() * 2 - 1) * (1 - i / splashLen);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = splashBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.exponentialRampToValueAtTime(1800, now + 0.2);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.14, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.22);

        [0.08, 0.34].forEach((offset) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1350, now + offset);
          osc.frequency.exponentialRampToValueAtTime(2150, now + offset + 0.09);
          osc.frequency.exponentialRampToValueAtTime(1550, now + offset + 0.2);
          g.gain.setValueAtTime(0.001, now + offset);
          g.gain.linearRampToValueAtTime(0.16, now + offset + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.22);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.24);
        });
        break;
      }

      case 'firetruck': {
        // Kid-friendly cheerful "wee-woo" fire truck siren
        const steps = [660, 880, 660, 880];
        steps.forEach((f, i) => {
          const startAt = now + i * 0.24;
          const nextF = i % 2 === 0 ? 840 : 680;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, startAt);
          osc.frequency.linearRampToValueAtTime(nextF, startAt + 0.21);
          g.gain.setValueAtTime(0.001, startAt);
          g.gain.linearRampToValueAtTime(0.18, startAt + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.23);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(startAt);
          osc.stop(startAt + 0.24);
        });
        break;
      }

      case 'unicorn': {
        // Sparkling magic harp arpeggio
        const arp = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98];
        arp.forEach((f, i) => {
          playToneBurst(ctx, f, f, now + i * 0.09, 0.36, 'sine', 0.16);
        });
        break;
      }

      case 'elephant':
      case 'lion':
      default: {
        const chord = [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, i) => {
          playToneBurst(ctx, f, f, now + i * 0.09, 0.32, 'triangle', 0.18);
        });
        break;
      }
    }
  });
}

export function playSwatSlap() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    // Crisp short cartoon swatter slap (filtered noise burst)
    const duration = 0.07;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(0.9, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // Playful descending cartoon boing chirp
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now + 0.015);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.17);

    oGain.gain.setValueAtTime(0.22, now + 0.015);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now + 0.015);
    osc.stop(now + 0.2);
  });
}

export function playFrogSlurp() {
  withRunningCtx((ctx) => {
    const now = ctx.currentTime;

    // Quick elastic tongue whip sweep
    const whip = ctx.createOscillator();
    const wGain = ctx.createGain();
    whip.type = 'triangle';
    whip.frequency.setValueAtTime(240, now);
    whip.frequency.exponentialRampToValueAtTime(680, now + 0.11);
    wGain.gain.setValueAtTime(0.22, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    whip.connect(wGain);
    wGain.connect(ctx.destination);
    whip.start(now);
    whip.stop(now + 0.13);

    // Cheerful gulp pop
    const gulp = ctx.createOscillator();
    const gGain = ctx.createGain();
    gulp.type = 'sine';
    gulp.frequency.setValueAtTime(520, now + 0.11);
    gulp.frequency.exponentialRampToValueAtTime(820, now + 0.2);
    gGain.gain.setValueAtTime(0.2, now + 0.11);
    gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    gulp.connect(gGain);
    gGain.connect(ctx.destination);
    gulp.start(now + 0.11);
    gulp.stop(now + 0.22);
  });
}
