import { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';

interface Particle {
  x: number; y: number;
  tx: number; ty: number;
  vx: number; vy: number;
  r: number;
  hue: number;
}

// Custom SCRAPO Logo Path components
const CAT_SILHOUETTE = 'M35 30 L45 50 Q60 45 75 50 L85 30 L80 55 Q95 65 95 85 Q95 100 60 100 Q25 100 25 85 Q25 65 40 55 Z';
const NODE_CENTER = 'M 60,80 m -10,0 a 10,10 0 1,0 20,0 a 10,10 0 1,0 -20,0';
const NODE_LEFT = 'M 42,65 m -6,0 a 6,6 0 1,0 12,0 a 6,6 0 1,0 -12,0';
const NODE_RIGHT = 'M 78,65 m -6,0 a 6,6 0 1,0 12,0 a 6,6 0 1,0 -12,0';
const NODE_TOP = 'M58 47 h4 a2 2 0 0 1 2 2 v4 a2 2 0 0 1 -2 2 h-4 a2 2 0 0 1 -2 -2 v-4 a2 2 0 0 1 2 -2 z';
const LINE_LEFT = 'M47 68 L60 80 L73 68';
const LINE_VERTICAL = 'M60 80 L60 52';

export const HeroParticleOrb = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -9999, y: -9999 });
  const rafRef = useRef<number | undefined>(undefined);
  const startRef = useRef<number>(0);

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

    // ── Draw SCRAPO Custom logo on offscreen canvas ───────
    const off = document.createElement('canvas');
    off.width = SIZE; off.height = SIZE;
    const offCtx = off.getContext('2d')!;
    const scale = SIZE / 120;
    offCtx.save();
    offCtx.scale(scale, scale);

    // 1. Draw outer circle
    offCtx.fillStyle = '#fff';
    offCtx.beginPath();
    offCtx.arc(60, 60, 52, 0, Math.PI * 2);
    offCtx.fill();

    // 2. Subtract Cat silhouette to make it hollow / negative space
    offCtx.globalCompositeOperation = 'destination-out';
    offCtx.fill(new Path2D(CAT_SILHOUETTE));

    // 3. Restore to normal drawing for inner components
    offCtx.globalCompositeOperation = 'source-over';
    offCtx.fillStyle = '#fff';
    offCtx.strokeStyle = '#fff';
    offCtx.lineWidth = 3;
    offCtx.lineCap = 'round';
    offCtx.lineJoin = 'round';

    // A. Draw inner nodes (floating inside the hollow cat silhouette)
    offCtx.fill(new Path2D(NODE_CENTER));
    offCtx.fill(new Path2D(NODE_LEFT));
    offCtx.fill(new Path2D(NODE_RIGHT));
    offCtx.fill(new Path2D(NODE_TOP));

    // B. Draw connecting lines
    offCtx.stroke(new Path2D(LINE_LEFT));
    offCtx.stroke(new Path2D(LINE_VERTICAL));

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
    startRef.current = Date.now();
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
