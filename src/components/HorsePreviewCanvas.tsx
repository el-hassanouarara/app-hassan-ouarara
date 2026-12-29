import { useEffect, useRef } from 'react';
import { drawRealisticHorse } from '../game/renderer';
import type { HorsePalette } from '../game/types';

interface HorsePreviewCanvasProps {
  palette: HorsePalette;
  className?: string;
}

export function HorsePreviewCanvas({
  palette,
  className = 'h-36 w-full',
}: HorsePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!reducedMotion) t += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Subtle warm spotlight halo behind horse
      const halo = ctx.createRadialGradient(
        w * 0.5,
        h * 0.55,
        12,
        w * 0.5,
        h * 0.55,
        w * 0.45
      );
      halo.addColorStop(0, 'rgba(242, 193, 90, 0.14)');
      halo.addColorStop(1, 'rgba(242, 193, 90, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Gentle alive canter in place
      const scale = Math.min(1.48, Math.max(1.05, h / 104));
      drawRealisticHorse(ctx, {
        palette,
        x: w * 0.48,
        groundY: h * 0.87,
        scale,
        gallopPhase: reducedMotion ? 1.15 : t * 4.8,
        speed: reducedMotion ? 0 : 20,
        time: t,
        rimLightColor: 'rgba(255, 232, 168, 0.78)',
        shadowOffsetX: -14,
        shadowStretch: 1.05,
        shadowAlpha: 0.42,
        showShadow: true,
        showChevron: false,
        reducedMotion,
      });

      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [palette]);

  return (
    <canvas
      ref={canvasRef}
      className={`block ${className}`}
      aria-hidden="true"
    />
  );
}
