import { useRef, useEffect } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

// ── Props matching Componentry TextRepel API ───────────────────────────────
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

// ── Individual repel character ─────────────────────────────────────────────
const RepelChar = ({
  char,
  delay,
  radius,
  strength,
  mode,
  stiffness,
  damping,
  mass,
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
  letterClassName?: string;
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  // True spring dynamics with configurable stiffness, damping, mass
  const x = useSpring(rawX, { stiffness, damping, mass });
  const y = useSpring(rawY, { stiffness, damping, mass });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < radius && dist > 0) {
        // Quadratic falloff for more natural feel
        const t = (radius - dist) / radius;
        const force = t * t * strength;
        const sign = mode === 'repel' ? -1 : 1;
        rawX.set(sign * (dx / dist) * force);
        rawY.set(sign * (dy / dist) * force);
      } else {
        rawX.set(0);
        rawY.set(0);
      }
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [rawX, rawY, radius, strength, mode]);

  return (
    <motion.span
      ref={ref}
      style={{ x, y, display: 'inline-block' }}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6, ease: 'easeOut' }}
      className={`cursor-default select-none ${letterClassName ?? ''}`}
    >
      {char === ' ' ? '\u00A0' : char}
    </motion.span>
  );
};

// ── TextRepel component ────────────────────────────────────────────────────
export const TextRepel = ({
  text = 'RepoText',
  radius = 120,
  strength = 45,
  mode = 'repel',
  stiffness = 180,
  damping = 14,
  mass = 0.4,
  className,
  letterClassName,
}: TextRepelProps) => {
  return (
    <h1
      className={`font-bold tracking-tight leading-none select-none ${className ?? ''}`}
      style={{
        fontSize: 'clamp(3.5rem, 8vw, 7rem)',
        fontFamily: "'Space Grotesk', sans-serif",
      }}
    >
      {text.split('').map((char, i) => (
        <RepelChar
          key={i}
          char={char}
          delay={0.3 + i * 0.06}
          radius={radius}
          strength={strength}
          mode={mode}
          stiffness={stiffness}
          damping={damping}
          mass={mass}
          letterClassName={letterClassName}
        />
      ))}
    </h1>
  );
};
