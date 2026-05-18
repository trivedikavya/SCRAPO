import { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';

interface Particle {
  x: number; y: number;
  tx: number; ty: number;
  vx: number; vy: number;
  r: number;
  hue: number;
}

const GITHUB_PATH =
  'M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-1.29-4.035-1.965-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z';

export const HeroParticleOrb = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -9999, y: -9999 });
  const rafRef = useRef<number | undefined>(undefined);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SIZE = 260;
    const DPR = window.devicePixelRatio || 1;
    canvas.width = SIZE * DPR;
    canvas.height = SIZE * DPR;
    canvas.style.width = SIZE + 'px';
    canvas.style.height = SIZE + 'px';
    ctx.scale(DPR, DPR);

    // ── Draw GitHub logo on offscreen canvas ──────────────
    const off = document.createElement('canvas');
    off.width = SIZE; off.height = SIZE;
    const offCtx = off.getContext('2d')!;
    const scale = SIZE / 26;
    offCtx.save();
    offCtx.translate(SIZE / 2, SIZE / 2);
    offCtx.scale(scale, scale);
    offCtx.translate(-12, -12);
    offCtx.fillStyle = '#fff';
    offCtx.fill(new Path2D(GITHUB_PATH));
    offCtx.restore();

    // ── Sample pixel positions ────────────────────────────
    const { data } = offCtx.getImageData(0, 0, SIZE, SIZE);
    const positions: { x: number; y: number }[] = [];
    const step = 4;
    for (let y = 0; y < SIZE; y += step) {
      for (let x = 0; x < SIZE; x += step) {
        if (data[(y * SIZE + x) * 4 + 3] > 128) {
          positions.push({ x, y });
        }
      }
    }

    // ── Create particles ──────────────────────────────────
    particlesRef.current = positions.map(p => ({
      x: SIZE / 2 + (Math.random() - 0.5) * SIZE * 2,
      y: SIZE / 2 + (Math.random() - 0.5) * SIZE * 2,
      tx: p.x, ty: p.y,
      vx: 0, vy: 0,
      r: Math.random() * 1.8 + 0.6,
      hue: Math.random() < 0.6 ? 270 : 220, // purple or blue
    }));

    // ── Animation loop ────────────────────────────────────
    const animate = () => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      const elapsed = (Date.now() - startRef.current) / 1000;
      const intro = Math.min(1, elapsed / 1.8);
      const { x: mx, y: my } = mouseRef.current;
      const REPEL = 90, FORCE = 12;

      for (const p of particlesRef.current) {
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        p.vx += dx * (intro < 1 ? 0.05 : 0.1);
        p.vy += dy * (intro < 1 ? 0.05 : 0.1);

        if (intro >= 1) {
          const cdx = p.x - mx;
          const cdy = p.y - my;
          const dist = Math.hypot(cdx, cdy);
          if (dist < REPEL && dist > 0) {
            const f = ((REPEL - dist) / REPEL) * FORCE;
            p.vx += (cdx / dist) * f;
            p.vy += (cdy / dist) * f;
          }
        }

        p.vx *= 0.82; p.vy *= 0.82;
        p.x += p.vx; p.y += p.vy;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 85%, 65%, ${0.75 * intro})`;
        ctx.fill();
      }
      rafRef.current = requestAnimationFrame(animate);
    };
    animate();

    // ── Mouse tracking ────────────────────────────────────
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onLeave = () => { mouseRef.current = { x: -9999, y: -9999 }; };
    window.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseleave', onLeave);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <motion.div
      className="relative flex items-center justify-center"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1.2, ease: 'easeOut' }}
    >
      <div className="absolute w-64 h-64 rounded-full bg-purple-600/20 blur-[80px] glow-orb" />
      <div className="absolute w-48 h-48 rounded-full bg-blue-600/15 blur-[60px] glow-orb" style={{ animationDelay: '1s' }} />
      <canvas ref={canvasRef} className="particle-canvas relative z-10" />
    </motion.div>
  );
};
