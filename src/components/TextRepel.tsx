import { useRef, useEffect } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

// ── Individual repel character ─────────────────────────────────────────────
const RepelChar = ({ char, delay }: { char: string; delay: number }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 280, damping: 18 });
  const y = useSpring(rawY, { stiffness: 280, damping: 18 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const radius = 90;
      if (dist < radius && dist > 0) {
        const force = ((radius - dist) / radius) * 38;
        rawX.set(-(dx / dist) * force);
        rawY.set(-(dy / dist) * force);
      } else {
        rawX.set(0);
        rawY.set(0);
      }
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [rawX, rawY]);

  return (
    <motion.span
      ref={ref}
      style={{ x, y, display: 'inline-block' }}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6, ease: 'easeOut' }}
      className="cursor-default select-none"
    >
      {char === ' ' ? '\u00A0' : char}
    </motion.span>
  );
};

// ── TextRepel component ────────────────────────────────────────────────────
export const TextRepel = () => {
  const text = 'RepoText';

  return (
    <h1 className="font-bold tracking-tight leading-none select-none"
      style={{ fontSize: 'clamp(3.5rem, 8vw, 7rem)', fontFamily: "'Space Grotesk', sans-serif" }}>
      {text.split('').map((char, i) => (
        <RepelChar key={i} char={char} delay={0.3 + i * 0.06} />
      ))}
    </h1>
  );
};
