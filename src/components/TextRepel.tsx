import { useRef, useEffect } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

interface TextRepelProps {
  text?: string;
  radius?: number;
  strength?: number;
  mode?: 'repel' | 'attract';
  stiffness?: number;
  damping?: number;
  mass?: number;
  className?: string;
  letterClassName?: string;
}

const RepelChar = ({
  char,
  delay,
  radius,
  strength,
  mode,
  stiffness,
  damping,
  mass,
  index,
  letterClassName,
}: {
  char: string;
  delay: number;
  radius: number;
  strength: number;
  mode: 'repel' | 'attract';
  stiffness: number;
  damping: number;
  mass: number;
  index: number;
  letterClassName?: string;
}) => {
  const ref = useRef<HTMLSpanElement>(null);

  // --- Entrance: use framer-motion declarative animate only for opacity/scaleY/scaleX
  //     Y is handled entirely by our motion values below (no conflict)
  const repelX = useMotionValue(0);
  const repelY = useMotionValue(0);
  const x = useSpring(repelX, { stiffness, damping, mass });
  const y = useSpring(repelY, { stiffness, damping, mass });

  const rawScale = useMotionValue(1);
  const scale = useSpring(rawScale, { stiffness: stiffness * 1.6, damping: damping + 4, mass: mass * 0.5 });

  // ── Mouse repel + squash ─────────────────────────────────────────────────
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < radius && dist > 0) {
        const t = (radius - dist) / radius;
        const force = t * t * strength;
        const sign = mode === 'repel' ? -1 : 1;
        repelX.set(sign * (dx / dist) * force);
        repelY.set(sign * (dy / dist) * force);
        rawScale.set(1 - t * 0.18);
      } else {
        repelX.set(0);
        repelY.set(0);
        rawScale.set(1);
      }
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [repelX, repelY, rawScale, radius, strength, mode]);

  // ── Idle float drift (starts after entrance delay + anim duration) ────────
  useEffect(() => {
    let raf: number;
    let startTs: number | null = null;
    const freq = 0.00055 + index * 0.00022;
    const amp = 3.5 + Math.abs(Math.sin(index * 1.4)) * 2.5;
    const phase = index * 0.65;
    // Delay float until after entrance animation finishes
    const timer = setTimeout(() => {
      const tick = (ts: number) => {
        if (!startTs) startTs = ts;
        const elapsed = ts - startTs;
        repelY.set(Math.sin(elapsed * freq * Math.PI * 2 + phase) * amp);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, (delay + 1.0) * 1000);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [repelY, index, delay]);

  return (
    <motion.span
      ref={ref}
      // Entrance: only opacity + scale (no y — that's our motion values)
      initial={{ opacity: 0, scaleY: 1.45, scaleX: 0.68 }}
      animate={{ opacity: 1, scaleY: 1, scaleX: 1 }}
      transition={{
        delay,
        duration: 0.7,
        ease: [0.15, 1.8, 0.3, 0.95],  // overshoot for jelly bounce feel
        opacity: { duration: 0.2, delay, ease: 'linear' },
      }}
      style={{
        x,
        y,
        scale,
        display: 'inline-block',
        transformOrigin: 'center bottom',
        background: 'linear-gradient(135deg, #7c3aed, #2563eb, #a855f7)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
      }}
      className={`select-none ${letterClassName ?? ''}`}
    >
      {char === ' ' ? '\u00A0' : char}
    </motion.span>
  );
};

export const TextRepel = ({
  text = 'RepoText',
  radius = 120,
  strength = 48,
  mode = 'repel',
  stiffness = 195,
  damping = 12,
  mass = 0.35,
  className,
  letterClassName,
}: TextRepelProps) => {
  return (
    <h1
      className={`font-bold tracking-tight leading-none select-none ${className ?? ''}`}
      style={{
        fontSize: 'clamp(3.5rem, 8vw, 7rem)',
        fontFamily: "'Space Grotesk', sans-serif",
        cursor: 'default',
      }}
    >
      {text.split('').map((char, i) => (
        <RepelChar
          key={i}
          char={char}
          delay={0.25 + i * 0.07}
          radius={radius}
          strength={strength}
          mode={mode}
          stiffness={stiffness}
          damping={damping}
          mass={mass}
          index={i}
          letterClassName={letterClassName}
        />
      ))}
    </h1>
  );
};
