import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MahoraLogo } from './MahoraLogo';
import { toPersianDigits } from '../utils/format';

interface PreloaderProps {
  onComplete: () => void;
}

interface Particle {
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetAngle: number;
  targetRadius: number;
  size: number;
  alpha: number;
  speed: number;
  phase: number;
  hueShift: number;
}

export const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'curtain' | 'done'>('intro');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(130, Math.max(70, Math.floor((width * height) / 14000)));
    const particles: Particle[] = Array.from({ length: count }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.max(width, height) * (0.35 + Math.random() * 0.45);
      const sx = width / 2 + Math.cos(angle) * dist;
      const sy = height / 2 + Math.sin(angle) * dist;
      return {
        x: sx,
        y: sy,
        startX: sx,
        startY: sy,
        targetAngle: (i / count) * Math.PI * 2 + Math.random() * 0.3,
        targetRadius: 68 + Math.random() * 90,
        size: 0.9 + Math.random() * 2.4,
        alpha: 0.25 + Math.random() * 0.75,
        speed: 0.6 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        hueShift: Math.random(),
      };
    });

    const start = performance.now();
    const duration = 1950;

    const render = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Smooth cubic ease-out for converging swirl
      const ease = 1 - Math.pow(1 - t, 3);

      ctx.clearRect(0, 0, width, height);

      // Soft central champagne radial bloom
      const cx = width / 2;
      const cy = height / 2 - 12;
      const bloom = ctx.createRadialGradient(cx, cy, 10, cx, cy, 280 * (0.5 + ease * 0.65));
      bloom.addColorStop(0, `rgba(229, 184, 135, ${0.18 * ease})`);
      bloom.addColorStop(0.5, `rgba(201, 147, 122, ${0.07 * ease})`);
      bloom.addColorStop(1, 'rgba(11, 9, 10, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, width, height);

      for (const p of particles) {
        const swirlAngle = p.targetAngle + elapsed * 0.00055 * p.speed + (1 - ease) * 2.6;
        const tx = cx + Math.cos(swirlAngle) * p.targetRadius;
        const ty = cy + Math.sin(swirlAngle) * p.targetRadius;

        p.x = p.startX + (tx - p.startX) * ease;
        p.y = p.startY + (ty - p.startY) * ease;

        const twinkle = 0.6 + 0.4 * Math.sin(elapsed * 0.005 * p.speed + p.phase);
        const a = p.alpha * twinkle * (0.3 + 0.7 * ease);

        const color =
          p.hueShift > 0.65
            ? `rgba(246, 223, 193, ${a})`
            : p.hueShift > 0.3
              ? `rgba(229, 184, 135, ${a})`
              : `rgba(201, 147, 122, ${a})`;

        ctx.beginPath();
        ctx.fillStyle = color;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        if (p.size > 2.1) {
          ctx.beginPath();
          ctx.fillStyle = `rgba(229, 184, 135, ${a * 0.22})`;
          ctx.arc(p.x, p.y, p.size * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      setProgress(Math.round(ease * 100));
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    const curtainTimer = window.setTimeout(() => {
      setPhase('curtain');
    }, 2050);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 2950);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.clearTimeout(curtainTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      className="fixed inset-0 z-[100] pointer-events-auto overflow-hidden"
      aria-label="در حال بارگذاری ماهورا"
    >
      {/* Split silk-obsidian curtains */}
      <motion.div
        className="absolute inset-y-0 right-0 w-1/2 bg-[#0B090A] border-l border-[#E5B887]/25"
        initial={{ x: '0%' }}
        animate={{ x: phase === 'curtain' ? '102%' : '0%' }}
        transition={{ duration: 0.92, ease: [0.76, 0, 0.24, 1] }}
      />
      <motion.div
        className="absolute inset-y-0 left-0 w-1/2 bg-[#0B090A] border-r border-[#E5B887]/25"
        initial={{ x: '0%' }}
        animate={{ x: phase === 'curtain' ? '-102%' : '0%' }}
        transition={{ duration: 0.92, ease: [0.76, 0, 0.24, 1] }}
      />

      {/* Center shimmering canvas & SVG stroke-drawn logo */}
      <AnimatePresence>
        {phase === 'intro' && (
          <motion.div
            key="preloader-content"
            className="absolute inset-0 flex flex-col items-center justify-center"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.06, transition: { duration: 0.45, ease: 'easeOut' } }}
          >
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

            <div className="relative z-10 flex flex-col items-center">
              <MahoraLogo variant="stacked" size="xl" animateStroke />

              {/* Hairline progress bar */}
              <div className="mt-8 w-48 sm:w-56">
                <div className="h-[1px] w-full bg-[#E5B887]/18 overflow-hidden relative">
                  <motion.div
                    className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#E5B887] via-[#FFF3E0] to-[#C9937A]"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#E5B887]/75 tracking-wider">
                  <span>آتلیه زیبایی در حال گشودن…</span>
                  <span className="tabular-nums">{toPersianDigits(progress)}٪</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
