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

export const ShoutRocketGame: React.FC<TwinGameProps> = (props) => {
  const { lang } = useLanguage();
  const [ship, setShip] = useState('🚀');
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [done, setDone] = useState<{ title: string; subtitle?: string } | null>(null);
  const st = useRef<St>(fresh());
  const shipRef = useRef(ship);
  shipRef.current = ship;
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
      .getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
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
    doneRef.current = false;
    setDone(null);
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
    if (rms < s.ambient * 1.5 || s.ambient > rms) s.ambient += (rms - s.ambient) * Math.min(1, dt * 0.5);
    const loud = isVoiceAudioPlaying() ? 0 : Math.max(0, rms - s.ambient * 1.6);
    s.level += (Math.min(1, loud / 0.05) - s.level) * Math.min(1, dt * 10);

    const waving = t.hands.some((hd) => hd.speed > 300);
    let gain = s.level * 0.22 + (waving ? 0.05 : 0);
    if (gain > 0.01) s.idle = 0;
    else s.idle += dt;
    if (s.idle > 8) gain += 0.03; // warm-up trickle so nobody gets stuck
    if (!s.finished) s.fuel = Math.min(1, s.fuel + gain * t.speed * dt);

    if (!s.finished && s.fuel >= 1 && !doneRef.current) {
      s.finished = true;
      doneRef.current = true;
      burst(s.particles, w / 2, h * 0.7, 60, CONFETTI_COLORS, 320);
      playSfx(() => playFanfare());
      window.setTimeout(() => setDone({ title: tUi('twinDoneTitle', lang), subtitle: shipRef.current }), 1600);
    }
    if (s.finished) s.launch += dt;

    // sky: stars rise as fuel rises
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 137) % 100) / 100 * w;
      const sy = ((((i * 61) % 100) / 100) * h + performance.now() * 0.02 * (0.3 + s.fuel)) % h;
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    const baseY = h * 0.72;
    const ry = s.finished ? baseY - s.launch * s.launch * h * 0.9 : baseY - s.fuel * h * 0.45;
    const shake = s.level * u * 0.012;
    const rx = w / 2 + (Math.random() - 0.5) * shake * 2;
    drawEmoji(ctx, shipRef.current, rx, ry, u * 0.4, 0, 0.84);
    if (!s.finished && s.level > 0.1) {
      drawEmoji(ctx, '🔥', rx, ry + u * 0.24, u * (0.14 + s.level * 0.14), 0, 0.84);
    }
    drawEmoji(ctx, '🌍', w / 2, h + u * 0.18, u * 0.62, 0, 0.62);
    stepParticles(ctx, s.particles, dt);
    drawProgressBar(ctx, w / 2 - u * 0.35, h * 0.9 - u * 0.02, u * 0.7, u * 0.06, s.fuel, '#fb923c');
    drawLabel(ctx, `⛽ ${Math.round(s.fuel * 100)}%`, w / 2, u * 0.09, u * 0.075);
    drawLabel(ctx, tUi('twinShout', lang), w / 2, u * 0.2, u * 0.065);
    drawProgressBar(ctx, w * 0.04, h * 0.3, u * 0.05, h * 0.4, 0, 'rgba(0,0,0,0)');
    ctx.fillStyle = 'rgba(74, 222, 128, 0.75)';
    ctx.fillRect(w * 0.04, h * 0.7 - h * 0.4 * s.level, u * 0.05, h * 0.4 * s.level);
    drawEmoji(ctx, '🎤', w * 0.04 + u * 0.025, h * 0.76, u * 0.1, 0, 0.84);
  };

  return (
    <TwinShell
      {...props}
      mode="hands"
      introClip="shoutrocket_intro"
      hideCheck
      options={<EmojiPicker items={ROCKETS} value={ship} onChange={setShip} />}
      speedLevel={level}
      onSpeedChange={setLevel}
      onRestart={restart}
      done={done}
      onRender={onRender}
    />
  );
};
