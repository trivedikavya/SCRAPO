import { useRef } from 'react';
import { motion, useScroll, useVelocity, useTransform, useSpring, useAnimationFrame, useMotionValue } from 'framer-motion';
import { useTheme } from '../contexts/ThemeContext';

// ── Platform + IDE definitions with real SVG icons ─────────────────────────
const PLATFORMS = [
  {
    name: 'Claude',
    color: '#e8744a',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.239-.08-2.44-1.52-.319-.079-.159.048-.239.209-.08.289v.418l.16.518.369.568.459.399.05.034zm5.421 1.567l-.08.009-2.62 1.537-.14.189.04.229.18.15.259.07 2.98-.908.18-.12.08-.199-.07-.219-.229-.588-.15-.149h-.22zm-1.649-4.346l.379.758.8.807.928.609.21.04 3.239-1.817.4-1.168-.04-.28-1.789-2.097-.18-.13-.249-.01-.18.12-3.439 2.737-.08.431zm9.908-5.498c.548-.688 1.099-1.417 1.509-2.197.35-.668.578-1.418.249-2.118-.159-.339-.339-.558-.558-.708-.329-.23-.698-.299-1.078-.299-.908 0-1.896.638-2.626 1.068l-.019.01v.01l.11.28 3.413 3.954zm-3.24-3.254L6.93 9.728l1.608 1.03 7.12-3.948.18-.14.04-.198-.06-.249-.2-.15-.029-.01-.05-.008-1.02-.03-.06-.009-.01-.01-.02.01zm2.44 2.667l-.359.529-1.368 4.136-.03.488.15.369 1.019 1.019.289.08.359-.11.149-.239.17-5.245-.05-.439-.289-.319-.25-.059-.28.059-.51.731zm-6.85 10.247l.21.399.348.519.389.289.408-.059 5.788-5.558.13-.35-.121-.379-.338-.179-.528.029-6.016 3.649-.11.349.029.27.021.021.01.001-.01-.001-.01-.001zm3.32-.778l-3.82 1.179-.16.04-.009.01v.01l.24.299 2.66.528.25-.05 1.488-1.418.27-.648-.099-.329-.199-.17-.219-.01-.06.01-.01.01-.01.01-.01.01-.01.009-.03.01-.01.01-.06.03-.01.01-.01.01-.01.01-.01.009-.01.01-.01.01-.01.01-.01.01-.01.009-.01.01-.01.01-.01.01-.01.01-.01.009-.01.01-.01.01-.01.01-.01.01-.01.009-.01.01-.01.01-.01.01-.01.01-.01.009-.01.01-.01.01z"/>
      </svg>
    ),
  },
  {
    name: 'Gemini',
    color: '#4285f4',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15H9V8h2v9zm4 0h-2V8h2v9z"/>
      </svg>
    ),
  },
  {
    name: 'ChatGPT',
    color: '#10a37f',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 8.536A4.484 4.484 0 0 1 4.761 6.55l-.016.16v5.521a.799.799 0 0 0 .388.68l5.845 3.372-2.02 1.168a.076.076 0 0 1-.071 0L4.193 14.6A4.5 4.5 0 0 1 2.34 8.536zm16.597 3.855l-5.84-3.37 2.018-1.164a.076.076 0 0 1 .072 0l4.693 2.707a4.5 4.5 0 0 1-.676 8.123v-5.68a.79.79 0 0 0-.267-.616zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.679-2.701a4.5 4.5 0 0 1 6.683 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V7.69a4.5 4.5 0 0 1 7.375-3.453l-.142.08-4.778 2.758a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z"/>
      </svg>
    ),
  },
  {
    name: 'Cursor',
    color: '#9b6dff',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <path d="m4 4 7.07 17 2.51-7.39L21 11.07z"/>
      </svg>
    ),
  },
  {
    name: 'Copilot',
    color: '#6366f1',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.342-3.369-1.342-.454-1.155-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0 1 12 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z"/>
      </svg>
    ),
  },
  {
    name: 'Windsurf',
    color: '#0ea5e9',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <path d="M3 17.5A9.5 9.5 0 0 1 12.5 8H21"/>
        <path d="M21 8a9.5 9.5 0 0 1-9.5 9.5"/>
        <path d="M9 12.5h3"/>
      </svg>
    ),
  },
  {
    name: 'Mistral',
    color: '#ff7043',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <rect x="2" y="2" width="5" height="5" rx="1"/>
        <rect x="9.5" y="2" width="5" height="5" rx="1"/>
        <rect x="17" y="2" width="5" height="5" rx="1"/>
        <rect x="2" y="9.5" width="5" height="5" rx="1"/>
        <rect x="17" y="9.5" width="5" height="5" rx="1"/>
        <rect x="2" y="17" width="5" height="5" rx="1"/>
        <rect x="9.5" y="17" width="5" height="5" rx="1"/>
        <rect x="17" y="17" width="5" height="5" rx="1"/>
      </svg>
    ),
  },
  {
    name: 'Llama',
    color: '#f59e0b',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <path d="M12 2a7 7 0 0 1 7 7c0 2-1 3.5-2.5 4.5C18 15 20 17.5 20 21H4c0-3.5 2-6 3.5-7.5C6 12.5 5 11 5 9a7 7 0 0 1 7-7z"/>
      </svg>
    ),
  },
  {
    name: 'Antigravity',
    color: '#c084fc',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 8v4l3 3"/>
        <path d="M8 12H4M20 12h-4"/>
        <path d="M12 4V2M12 22v-2"/>
      </svg>
    ),
  },
  {
    name: 'AI Studio',
    color: '#4285f4',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
      </svg>
    ),
  },
  {
    name: 'Kiro',
    color: '#38bdf8',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
    ),
  },
  {
    name: 'Codex',
    color: '#22c55e',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <polyline points="16 18 22 12 16 6"/>
        <polyline points="8 6 2 12 8 18"/>
      </svg>
    ),
  },
  {
    name: 'Claude Code',
    color: '#e8744a',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="9" y1="15" x2="15" y2="15"/>
        <line x1="9" y1="11" x2="11" y2="11"/>
      </svg>
    ),
  },
];

function wrap(min: number, max: number, v: number): number {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
}

// Individual platform badge
const PlatformBadge = ({
  name,
  color,
  icon,
}: {
  name: string;
  color: string;
  icon: React.ReactNode;
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <motion.div
      whileHover={{ scale: 1.06, y: -3 }}
      className="flex items-center gap-3 px-5 py-3 rounded-2xl mx-3 flex-shrink-0 cursor-pointer"
      style={{
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
        backdropFilter: 'blur(12px)',
      }}
    >
      {/* Animated icon */}
      <motion.div
        className="flex-shrink-0"
        style={{ color }}
        animate={{ scale: [1, 1.15, 1], opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        {icon}
      </motion.div>

      <span
        className="text-sm font-semibold tracking-wide"
        style={{
          fontFamily: "'Space Grotesk', sans-serif",
          color: isDark ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.75)',
        }}
      >
        {name}
      </span>
    </motion.div>
  );
};

// One scrolling row — truly infinite with 4× duplication
const MarqueeRow = ({ items, speed }: { items: typeof PLATFORMS; speed: number }) => {
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 50, stiffness: 400 });
  const velocityFactor = useTransform(smoothVelocity, [-2000, 0, 2000], [-3, 1, 3], { clamp: false });

  const x = useMotionValue(0);
  const directionFactor = useRef<number>(speed < 0 ? -1 : 1);
  const ITEM_WIDTH = 180; // px per badge
  // Use 4× items so wrapping is seamless at any viewport width
  const quadrupled = [...items, ...items, ...items, ...items];
  const WRAP_MIN = -(items.length * ITEM_WIDTH * 2);
  const WRAP_MAX = -(items.length * ITEM_WIDTH * 0);

  useAnimationFrame((_t, delta) => {
    const vel = velocityFactor.get();
    const baseSpeed = Math.abs(speed);
    let moveBy = (speed < 0 ? -1 : 1) * baseSpeed * (delta / 1000) * 60;

    // Velocity boost from scroll
    if (vel < 0) directionFactor.current = -1;
    else if (vel > 0) directionFactor.current = 1;
    const boost = directionFactor.current * Math.abs(moveBy) * (Math.abs(vel) - 1);
    moveBy += boost;

    x.set(wrap(WRAP_MIN, WRAP_MAX, x.get() + moveBy));
  });

  return (
    <div className="overflow-hidden">
      <motion.div
        className="marquee-track"
        style={{ x }}
      >
        {quadrupled.map((p, i) => (
          <PlatformBadge key={i} name={p.name} color={p.color} icon={p.icon} />
        ))}
      </motion.div>
    </div>
  );
};

export const VelocityMarquee = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section className="py-16 overflow-hidden">
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center text-xs font-semibold tracking-[0.25em] mb-8 uppercase"
        style={{
          fontFamily: "'Space Grotesk', sans-serif",
          color: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)',
        }}
      >
        — Works seamlessly with —
      </motion.p>
      <div className="space-y-4">
        <MarqueeRow items={PLATFORMS} speed={-1.2} />
        <MarqueeRow items={[...PLATFORMS].reverse()} speed={1.2} />
      </div>
    </section>
  );
};
