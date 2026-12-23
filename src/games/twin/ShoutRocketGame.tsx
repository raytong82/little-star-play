import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { tUi } from '../../i18n/translations';
import { playFanfare, playPop } from '../../audio/sfx';
import { isVoiceAudioPlaying } from '../../audio/audioManager';
import {
  CONFETTI_COLORS,
  EmojiPicker,
  Particle,
  TwinCtx,
  TwinGameProps,
  TwinShell,
  burst,
  drawEmoji,
  drawLabel,
  drawProgressBar,
  playSfx,
  stepParticles,
} from './twinKit';

const ROCKETS = [
  { id: '🚀', emoji: '🚀' },
  { id: '🎈', emoji: '🎈' },
  { id: '🛸', emoji: '🛸' },
];

interface St {
  fuel: number;
  idle: number;
  launch: number;
  ambient: number;
  level: number;
  finished: boolean;
  particles: Particle[];
}
const fresh = (): St => ({ fuel: 0, idle: 0, launch: 0, ambient: 0.01, level: 0, finished: false, particles: [] });

const MAX_EXHAUST_PARTICLES = 160;
const FLAME_SPARK_COLORS = ['#fef08a', '#facc15', '#fb923c', '#f97316', '#ef4444'];

export function computeRocketBoost(
  rms: number,
  ambient: number,
  waving: boolean,
  voicePlaying: boolean,
): { levelTarget: number; gainPerSec: number } {
  const loud = voicePlaying ? 0 : Math.max(0, rms - ambient * 1.25);
  const levelTarget = Math.min(1, loud / 0.028);
  const gainPerSec = levelTarget * 0.52 + (waving ? 0.24 : 0);
  return { levelTarget, gainPerSec };
}

function drawThrusterFlame(
  ctx: CanvasRenderingContext2D,
  x: number,
  nozzleY: number,
  u: number,
  intensity: number,
  launching: boolean,
): void {
  const flicker = 0.86 + Math.random() * 0.28;
  const scale = (launching ? 1.55 : 0.65 + intensity * 0.85) * flicker;
  const flameH = u * 0.26 * scale;
  const flameW = u * 0.1 * (0.75 + intensity * 0.35 + (launching ? 0.25 : 0));

  ctx.save();
  // Soft radial engine glow halo
  const halo = ctx.createRadialGradient(
    x,
    nozzleY + flameH * 0.22,
    flameW * 0.15,
    x,
    nozzleY + flameH * 0.28,
    flameH * 0.95,
  );
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
  halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.42)');
  halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, nozzleY + flameH * 0.25, flameH * 0.95, 0, Math.PI * 2);
  ctx.fill();

  // Outer red-orange flame cone
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(x - flameW, nozzleY);
  ctx.quadraticCurveTo(x - flameW * 0.85, nozzleY + flameH * 0.62, x, nozzleY + flameH);
  ctx.quadraticCurveTo(x + flameW * 0.85, nozzleY + flameH * 0.62, x + flameW, nozzleY);
  ctx.closePath();
  ctx.fill();

  // Red-orange tip shimmer
  ctx.fillStyle = 'rgba(239, 68, 68, 0.7)';
  ctx.beginPath();
  ctx.moveTo(x - flameW * 0.72, nozzleY + flameH * 0.12);
  ctx.quadraticCurveTo(x, nozzleY + flameH * 1.18, x + flameW * 0.72, nozzleY + flameH * 0.12);
  ctx.closePath();
  ctx.fill();

  // Middle bright gold cone
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(x - flameW * 0.62, nozzleY);
  ctx.quadraticCurveTo(x - flameW * 0.45, nozzleY + flameH * 0.52, x, nozzleY + flameH * 0.76);
  ctx.quadraticCurveTo(x + flameW * 0.45, nozzleY + flameH * 0.52, x + flameW * 0.62, nozzleY);
  ctx.closePath();
  ctx.fill();

  // Hot white-yellow inner core
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.moveTo(x - flameW * 0.34, nozzleY);
  ctx.quadraticCurveTo(x, nozzleY + flameH * 0.48, x + flameW * 0.34, nozzleY);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export const ShoutRocketGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [ship, setShip] = useState('🚀');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const shipRef = useRef(ship);
  shipRef.current = ship;
  const tapBoostRef = useRef(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const bufRef = useRef<Float32Array | null>(null);
  const doneRef = useRef(false);

  // On-device mic loudness only (never recorded or uploaded)
  useEffect(() => {
    let cancelled = false;
    let ctx: AudioContext | null = null;
    let stream: MediaStream | null = null;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC || !navigator.mediaDevices?.getUserMedia) return;
    ctx = new AC();
    ctx.resume().catch(() => {});
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } })
      .then((s) => {
        if (cancelled || !ctx) {
          s.getTracks().forEach((tr) => tr.stop());
          return;
        }
        stream = s;
        const src = ctx.createMediaStreamSource(s);
        const an = ctx.createAnalyser();
        an.fftSize = 1024;
        const mute = ctx.createGain();
        mute.gain.value = 0;
        src.connect(an);
        an.connect(mute);
        mute.connect(ctx.destination);
        bufRef.current = new Float32Array(an.fftSize);
        analyserRef.current = an;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      analyserRef.current = null;
      stream?.getTracks().forEach((tr) => tr.stop());
      ctx?.close().catch(() => {});
    };
  }, []);

  const restart = useCallback(() => {
    playSfx(() => playPop(2));
    st.current = fresh();
    tapBoostRef.current = 0;
    doneRef.current = false;
    setDone(null);
  }, []);

  const handleTapBoost = useCallback(() => {
    playSfx(() => playPop(3));
    tapBoostRef.current = 0.95;
  }, []);

  const onRender = (dt: number, ctx: CanvasRenderingContext2D, w: number, h: number, t: TwinCtx) => {
    const s = st.current;
    const u = Math.min(w, h);

    // voice loudness above the room's own noise
    let rms = 0;
    const an = analyserRef.current;
    const buf = bufRef.current;
    if (an && buf) {
      an.getFloatTimeDomainData(buf);
      let mean = 0;
      for (let i = 0; i < buf.length; i++) mean += buf[i];
      mean /= buf.length;
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += (buf[i] - mean) ** 2;
      rms = Math.sqrt(sum / buf.length);
    }
    if (rms < s.ambient * 1.4 || s.ambient > rms) s.ambient += (rms - s.ambient) * Math.min(1, dt * 0.5);

    if (tapBoostRef.current > 0) {
      tapBoostRef.current = Math.max(0, tapBoostRef.current - dt * 1.25);
    }

    const waving = t.hands.some((hd) => hd.speed > 165);
    const { levelTarget, gainPerSec } = computeRocketBoost(
      rms,
      s.ambient,
      waving,
      isVoiceAudioPlaying(),
    );
    const combinedTarget = Math.max(levelTarget, tapBoostRef.current);
    const smoothRate = combinedTarget > s.level ? 14 : 6;
    s.level += (combinedTarget - s.level) * Math.min(1, dt * smoothRate);

    let gain = Math.max(gainPerSec, tapBoostRef.current * 0.52);
    if (gain > 0.01) s.idle = 0;
    else s.idle += dt;
    if (s.idle > 5) gain += 0.06; // warm-up trickle so nobody gets stuck
    if (!s.finished) s.fuel = Math.min(1, s.fuel + gain * t.speed * dt);

    const boostIntensity = s.finished
      ? 1
      : Math.min(1, Math.max(s.level, waving ? 0.65 : 0, tapBoostRef.current));

    if (!s.finished && s.fuel >= 1 && !doneRef.current) {
      s.finished = true;
      doneRef.current = true;
      burst(s.particles, w / 2, h * 0.7, 60, CONFETTI_COLORS, 320);
      playSfx(() => playFanfare());
      window.setTimeout(() => setDone({ title: tUi('twinDoneTitle', lang), subtitle: shipRef.current }), 1600);
    }
    if (s.finished) s.launch += dt;

    // sky: stars rise faster and stretch into vertical speed streaks when boosting
    const starSpeed = 0.025 * (0.4 + s.fuel + boostIntensity * 2.2);
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 137) % 100) / 100 * w;
      const sy = ((((i * 61) % 100) / 100) * h + performance.now() * starSpeed) % h;
      const r = 2 + (i % 3);
      if (boostIntensity > 0.25 || s.finished) {
        const streakLen = u * (0.02 + boostIntensity * 0.065) * (s.finished ? 1.5 : 1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = r * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + streakLen);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const baseY = h * 0.72;
    const ry = s.finished ? baseY - s.launch * s.launch * h * 0.9 : baseY - s.fuel * h * 0.45;
    const shake = (s.finished ? 1 : boostIntensity) * u * 0.014;
    const rx = w / 2 + (Math.random() - 0.5) * shake * 2;
    const nozzleY = ry + u * 0.14;

    // Emit fiery exhaust sparks & smoke puffs streaming downward
    if ((boostIntensity > 0.08 || s.finished) && s.particles.length < MAX_EXHAUST_PARTICLES) {
      const count = s.finished ? 5 : Math.max(1, Math.round(boostIntensity * 3));
      for (let i = 0; i < count; i++) {
        if (s.particles.length >= MAX_EXHAUST_PARTICLES) break;
        const isSmoke = Math.random() < 0.25;
        s.particles.push({
          x: rx + (Math.random() - 0.5) * u * 0.09,
          y: nozzleY + u * 0.05,
          vx: (Math.random() - 0.5) * u * 0.22,
          vy: u * (0.45 + boostIntensity * 0.9 + Math.random() * 0.45),
          r: isSmoke ? u * (0.025 + Math.random() * 0.022) : u * (0.011 + Math.random() * 0.014),
          color: isSmoke
            ? 'rgba(226, 232, 240, 0.65)'
            : FLAME_SPARK_COLORS[Math.floor(Math.random() * FLAME_SPARK_COLORS.length)],
          life: isSmoke ? 0.55 + Math.random() * 0.3 : 0.28 + Math.random() * 0.25,
        });
      }
    }

    drawEmoji(ctx, '🌍', w / 2, h + u * 0.18, u * 0.62, 0, 0.74);
    stepParticles(ctx, s.particles, dt);

    // Draw blazing thruster flame behind/beneath the rocket (including during blast-off!)
    if (boostIntensity > 0.06 || s.finished) {
      drawThrusterFlame(ctx, rx, nozzleY, u, boostIntensity, s.finished);
    }

    drawEmoji(ctx, shipRef.current, rx, ry, u * 0.4, 0, 0.98);

    // Fuel progress bar with active-burn glow highlight
    const barX = w / 2 - u * 0.35;
    const barY = h * 0.9 - u * 0.02;
    const barW = u * 0.7;
    const barH = u * 0.06;
    if (boostIntensity > 0.12 && !s.finished) {
      ctx.save();
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 18 + Math.sin(performance.now() * 0.018) * 6;
      drawProgressBar(ctx, barX, barY, barW, barH, s.fuel, '#f97316');
      ctx.restore();
    } else {
      drawProgressBar(ctx, barX, barY, barW, barH, s.fuel, '#fb923c');
    }

    const fuelLabel =
      boostIntensity > 0.12 && !s.finished
        ? `🔥⛽ ${Math.round(s.fuel * 100)}%`
        : `⛽ ${Math.round(s.fuel * 100)}%`;
    drawLabel(ctx, fuelLabel, w / 2, u * 0.09, u * 0.075);
    drawLabel(ctx, tUi('twinShout', lang), w / 2, u * 0.2, u * 0.065);
    drawProgressBar(ctx, w * 0.04, h * 0.3, u * 0.05, h * 0.4, 0, 'rgba(0,0,0,0)');
    ctx.fillStyle = boostIntensity > 0.12 ? 'rgba(251, 146, 60, 0.9)' : 'rgba(74, 222, 128, 0.78)';
    ctx.fillRect(w * 0.04, h * 0.7 - h * 0.4 * s.level, u * 0.05, h * 0.4 * s.level);
    drawEmoji(ctx, '🎤', w * 0.04 + u * 0.025, h * 0.76, u * 0.1, 0, 0.95);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="shoutrocket_intro"
      hideCheck
      options={
        <div className="flex items-center gap-2">
          <EmojiPicker items={ROCKETS} value={ship} onChange={setShip} />
          <button
            type="button"
            data-testid="rocket-tap-boost-btn"
            onClick={handleTapBoost}
            aria-label="Boost rocket"
            className="kid-btn flex items-center justify-center rounded-full bg-orange-500 hover:bg-orange-400 active:scale-95 text-white font-black text-lg sm:text-xl w-10 h-10 sm:w-11 sm:h-11 border-2 border-yellow-200 shadow-md cursor-pointer"
          >
            🔥
          </button>
        </div>
      }
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
