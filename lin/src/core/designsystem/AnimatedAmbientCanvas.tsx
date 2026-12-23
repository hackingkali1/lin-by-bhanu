import React, { useEffect, useRef } from 'react';
import { AMBIENT_REACTIVITY_CONFIG } from '../model/constants';
import type { AmbientMode, AmbientReactivity, AudioEnergy, TrackArtworkPalette } from '../model/types';

interface AnimatedAmbientCanvasProps {
  palette: TrackArtworkPalette;
  energyRef: React.MutableRefObject<AudioEnergy>;
  mode: AmbientMode;
  isPlaying: boolean;
  isDark: boolean;
  reactivity: AmbientReactivity;
  boosted?: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 255;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

/**
 * Port of AnimatedAmbientCanvasKt: draws 4 organic radial gradient blobs driven
 * by smoothed AudioEnergy (bass + total) from the Web Audio AnalyserNode.
 */
export const AnimatedAmbientCanvas: React.FC<AnimatedAmbientCanvasProps> = ({
  palette,
  energyRef,
  mode,
  isPlaying,
  isDark,
  reactivity,
  boosted = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === 'PURE_OLED') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothBass = 0;
    let smoothTotal = 0;
    let lastTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr * 0.5));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr * 0.5));
    };
    resize();
    window.addEventListener('resize', resize);

    const cfg = AMBIENT_REACTIVITY_CONFIG[reactivity];

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const raw = energyRef.current;
      const targetBass =
        mode === 'AUDIO_REACTIVE' && isPlaying ? Math.min(1.5, raw.bass * cfg.energyScale) : 0.14;
      const targetTotal =
        mode === 'AUDIO_REACTIVE' && isPlaying ? Math.min(1.5, raw.total * cfg.energyScale) : 0.18;

      const bassRate = targetBass > smoothBass ? 14 * cfg.attackScale : 6 * cfg.decayScale;
      const totalRate = targetTotal > smoothTotal ? 10 * cfg.attackScale : 5 * cfg.decayScale;

      smoothBass += (targetBass - smoothBass) * Math.min(1, dt * bassRate);
      smoothTotal += (targetTotal - smoothTotal) * Math.min(1, dt * totalRate);

      const speed = (isPlaying ? 0.28 : 0.08) + smoothTotal * 0.45;
      phase += dt * speed;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const colors =
        palette.colors.length >= 2
          ? palette.colors
          : [palette.brightestAccent || '#00FF00', '#F9721F'];

      const baseAlpha = boosted
        ? isDark
          ? 0.26
          : 0.18
        : isDark
          ? 0.16
          : 0.11;

      const blobs = [
        {
          cx: 0.25 + Math.sin(phase * 0.9) * 0.14,
          cy: 0.25 + Math.cos(phase * 0.7) * 0.12,
          r: (0.42 + smoothBass * 0.18) * Math.max(w, h),
          color: colors[0],
          alpha: Math.min(0.55, baseAlpha + smoothBass * 0.18),
        },
        {
          cx: 0.78 + Math.cos(phase * 0.8) * 0.13,
          cy: 0.34 + Math.sin(phase * 1.1) * 0.14,
          r: (0.38 + smoothTotal * 0.14) * Math.max(w, h),
          color: colors[1 % colors.length],
          alpha: Math.min(0.5, baseAlpha * 0.9 + smoothTotal * 0.14),
        },
        {
          cx: 0.45 + Math.sin(phase * 0.6 + 1.8) * 0.18,
          cy: 0.76 + Math.cos(phase * 0.85 + 0.9) * 0.12,
          r: (0.44 + smoothBass * 0.16) * Math.max(w, h),
          color: colors[2 % colors.length],
          alpha: Math.min(0.48, baseAlpha * 0.85 + smoothBass * 0.15),
        },
        {
          cx: 0.65 + Math.cos(phase * 0.5 + 3.1) * 0.16,
          cy: 0.62 + Math.sin(phase * 0.75 + 2.2) * 0.15,
          r: (0.34 + smoothTotal * 0.15) * Math.max(w, h),
          color: palette.brightestAccent || colors[0],
          alpha: Math.min(0.42, baseAlpha * 0.7 + smoothTotal * 0.12),
        },
      ];

      ctx.globalCompositeOperation = isDark ? 'screen' : 'multiply';
      for (const b of blobs) {
        const x = b.cx * w;
        const y = b.cy * h;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, b.r);
        grad.addColorStop(0, hexToRgba(b.color, b.alpha));
        grad.addColorStop(0.55, hexToRgba(b.color, b.alpha * 0.38));
        grad.addColorStop(1, hexToRgba(b.color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [palette, energyRef, mode, isPlaying, isDark, reactivity, boosted]);

  if (mode === 'PURE_OLED') {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};
