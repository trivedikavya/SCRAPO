import { useRef } from 'react';
import { motion, useScroll, useVelocity, useTransform, useSpring, useAnimationFrame, useMotionValue } from 'framer-motion';

const PLATFORMS = [
  { name: 'Claude',    color: '#e8744a' },
  { name: 'Gemini',   color: '#4285f4' },
  { name: 'ChatGPT',  color: '#10a37f' },
  { name: 'Cursor',   color: '#9b6dff' },
  { name: 'Copilot',  color: '#6366f1' },
  { name: 'Windsurf', color: '#0ea5e9' },
  { name: 'Mistral',  color: '#ff7043' },
  { name: 'Llama',    color: '#f59e0b' },
];

function wrap(min: number, max: number, v: number): number {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
}

// Individual platform badge
const PlatformBadge = ({ name, color }: { name: string; color: string }) => (
  <motion.div
    whileHover={{ scale: 1.06, y: -3 }}
    className="flex items-center gap-3 px-5 py-3 rounded-2xl mx-3 flex-shrink-0 cursor-pointer"
    style={{
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.08)',
      backdropFilter: 'blur(12px)',
    }}
  >
    {/* Animated dot icon */}
    <motion.div
      className="w-3 h-3 rounded-full flex-shrink-0"
      style={{ background: color }}
      animate={{ scale: [1, 1.3, 1], opacity: [0.8, 1, 0.8] }}
      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
    />
    <span className="text-sm font-semibold text-white/80 tracking-wide"
      style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
      {name}
    </span>
  </motion.div>
);

// One scrolling row
const MarqueeRow = ({ items, speed }: { items: typeof PLATFORMS; speed: number }) => {
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 50, stiffness: 400 });
  const velocityFactor = useTransform(smoothVelocity, [-2000, 0, 2000], [-3, 1, 3], { clamp: false });

  const x = useMotionValue(0);
  const directionFactor = useRef<number>(1);
  const ITEM_WIDTH = 170; // approx px per badge
  const WRAP_MIN = -(items.length * ITEM_WIDTH);
  const WRAP_MAX = 0;

  useAnimationFrame((_t, delta) => {
    const vel = velocityFactor.get();
    let moveBy = directionFactor.current * speed * (delta / 1000) * 60;
    if (vel < 0) directionFactor.current = -1;
    else if (vel > 0) directionFactor.current = 1;
    moveBy += directionFactor.current * Math.abs(moveBy) * (Math.abs(vel) - 1);
    x.set(wrap(WRAP_MIN, WRAP_MAX, x.get() + moveBy));
  });

  const doubled = [...items, ...items];

  return (
    <div className="overflow-hidden">
      <motion.div
        className="marquee-track"
        style={{ x }}
      >
        {doubled.map((p, i) => (
          <PlatformBadge key={i} name={p.name} color={p.color} />
        ))}
      </motion.div>
    </div>
  );
};

export const VelocityMarquee = () => (
  <section className="py-16 overflow-hidden">
    <motion.p
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="text-center text-xs font-semibold tracking-[0.25em] text-white/35 mb-8 uppercase"
    >
      — Works seamlessly with —
    </motion.p>
    <div className="space-y-4">
      <MarqueeRow items={PLATFORMS} speed={-1.2} />
      <MarqueeRow items={[...PLATFORMS].reverse()} speed={1.2} />
    </div>
  </section>
);
