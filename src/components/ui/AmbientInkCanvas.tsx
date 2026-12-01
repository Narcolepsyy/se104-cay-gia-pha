import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  opacity: number;
  phase: number;
  kind: 'leaf' | 'petal' | 'mote' | 'ember';
}

/**
 * 60fps ambient particle canvas supporting both bright Xuan-paper ('paper')
 * and AAA historical game twilight ('twilight' — rising golden lantern embers & ink dust).
 * Automatically respects prefers-reduced-motion and never intercepts pointer events.
 */
export const AmbientInkCanvas: React.FC<{
  className?: string;
  count?: number;
  theme?: 'paper' | 'twilight';
}> = ({ className = '', count = 14, theme = 'paper' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let tick = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const paperKinds: Particle['kind'][] = ['leaf', 'leaf', 'petal', 'mote'];
    const twilightKinds: Particle['kind'][] = ['ember', 'ember', 'ember', 'mote', 'leaf'];

    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const kind =
        theme === 'twilight'
          ? twilightKinds[i % twilightKinds.length]
          : paperKinds[i % paperKinds.length];
      const isRising = theme === 'twilight' && (kind === 'ember' || kind === 'mote');
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: isRising ? (Math.random() - 0.35) * 0.24 : -0.18 - Math.random() * 0.28,
        vy: isRising ? -0.18 - Math.random() * 0.36 : 0.14 + Math.random() * 0.24,
        size: isRising ? 1.6 + Math.random() * 2.8 : 4 + Math.random() * 6,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.008,
        opacity: isRising ? 0.28 + Math.random() * 0.5 : 0.14 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        kind,
      };
    });

    const draw = () => {
      tick += 0.025;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx + Math.sin(p.y * 0.012 + p.phase) * 0.15;
        p.y += p.vy;
        p.angle += p.spin;

        if (p.x < -30) p.x = width + 20;
        if (p.x > width + 30) p.x = -20;

        if (p.vy < 0 && p.y < -25) {
          p.y = height + 20;
          p.x = Math.random() * width;
        } else if (p.vy >= 0 && p.y > height + 30) {
          p.y = -20;
          p.x = Math.random() * width;
        }

        const pulse =
          theme === 'twilight'
            ? 0.65 + 0.35 * Math.sin(tick * 1.4 + p.phase)
            : 1;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.opacity * pulse;

        if (p.kind === 'ember') {
          // Warm golden-cinnabar lantern ember with subtle glow halo
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 3.2);
          grad.addColorStop(0, '#FFF1C2');
          grad.addColorStop(0.35, '#E4AD52');
          grad.addColorStop(0.75, 'rgba(184, 58, 38, 0.35)');
          grad.addColorStop(1, 'rgba(184, 58, 38, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'leaf') {
          ctx.fillStyle = theme === 'twilight' ? '#C9A86A' : '#2E5C55';
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.4, 0);
          ctx.quadraticCurveTo(0, -p.size * 0.42, p.size * 1.4, 0);
          ctx.quadraticCurveTo(0, p.size * 0.42, -p.size * 1.4, 0);
          ctx.fill();
        } else if (p.kind === 'petal') {
          ctx.fillStyle = '#9B1F24';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.65, p.size * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = theme === 'twilight' ? '#E5C682' : '#A67C2E';
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [count, theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
