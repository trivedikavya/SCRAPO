import { useRef } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '../contexts/ThemeContext';

const features = [
  {
    title: 'Open Source Ready',
    desc: 'Works with any public GitHub repo out of the box. Zero configuration.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/>
        <path d="M9 18c-4.51 2-5-2-7-2"/>
      </svg>
    ),
    gradient: 'from-violet-500 to-purple-600',
    glow: 'rgba(124,58,237,0.25)',
  },
  {
    title: 'AI Optimised',
    desc: 'Output structured for Claude, GPT-4, Gemini. Perfect token density.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
        <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
      </svg>
    ),
    gradient: 'from-blue-500 to-cyan-500',
    glow: 'rgba(37,99,235,0.25)',
  },
  {
    title: 'Developer First',
    desc: 'Private repos, token auth, smart binary filtering. Built for real workflows.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
    ),
    gradient: 'from-emerald-500 to-teal-500',
    glow: 'rgba(16,185,129,0.25)',
  },
  {
    title: 'Repo Intelligence',
    desc: 'Auto-excludes node_modules, dist, build artefacts and binary files.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/>
      </svg>
    ),
    gradient: 'from-rose-500 to-pink-500',
    glow: 'rgba(244,63,94,0.25)',
  },
];

interface SpotlightCardProps {
  title: string;
  desc: string;
  icon: React.ReactNode;
  gradient: string;
  glow: string;
  index: number;
}

const SpotlightCard = ({ title, desc, icon, gradient, glow, index }: SpotlightCardProps) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    cardRef.current.style.setProperty('--mouse-x', `${x}%`);
    cardRef.current.style.setProperty('--mouse-y', `${y}%`);
  };

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      whileHover={{ y: -6 }}
      onMouseMove={handleMouseMove}
      className="spotlight-card rounded-2xl p-6 group cursor-default h-full"
      style={{
        background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
        backdropFilter: 'blur(12px)',
        boxShadow: isDark ? `0 0 0 0 ${glow}` : '0 2px 16px rgba(0,0,0,0.06)',
        transition: 'box-shadow 0.3s, border-color 0.3s',
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 40px ${glow}`;
        (e.currentTarget as HTMLElement).style.borderColor = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(124,58,237,0.25)';
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.boxShadow = isDark ? `0 0 0 0 ${glow}` : '0 2px 16px rgba(0,0,0,0.06)';
        (e.currentTarget as HTMLElement).style.borderColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      }}
    >
      <div className="relative z-10 space-y-4">
        {/* Icon */}
        <motion.div
          className={`w-12 h-12 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-lg`}
          whileHover={{ rotate: 8, scale: 1.1 }}
          transition={{ duration: 0.25 }}
        >
          {icon}
        </motion.div>

        {/* Live dot */}
        <div className="flex items-center gap-2">
          <motion.div
            className="w-1.5 h-1.5 rounded-full bg-emerald-400"
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          <span className="text-xs font-medium" style={{ color: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.35)' }}>
            Active
          </span>
        </div>

        <h3
          className="text-lg font-bold"
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            color: isDark ? '#f0f0f5' : '#0a0814',
          }}
        >
          {title}
        </h3>
        <p
          className="text-sm leading-relaxed"
          style={{ color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.6)' }}
        >
          {desc}
        </p>
      </div>
    </motion.div>
  );
};

export const SpotlightFeatureGrid = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section className="py-20 px-6 max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-12"
      >
        <h2
          className="text-3xl md:text-4xl font-bold mb-3"
          style={{
            fontFamily: "'Space Grotesk', sans-serif",
            color: isDark ? '#f0f0f5' : '#0a0814',
          }}
        >
          Everything you need
        </h2>
        <p style={{ color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.55)', fontSize: '1.125rem' }}>
          Powerful, simple, and built for modern AI workflows.
        </p>
      </motion.div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((f, i) => (
          <SpotlightCard key={f.title} {...f} index={i} />
        ))}
      </div>
    </section>
  );
};
