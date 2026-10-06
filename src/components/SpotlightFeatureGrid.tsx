import { useRef } from 'react';
import type { CSSProperties } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '../contexts/ThemeContext';

const features = [
  {
    title: 'Open Source Ready',
    desc: 'Works with any public GitHub repo out of the box. Zero configuration.',
    icon: <i className="fa-brands fa-github-alt text-xl"></i>,
    iconColor: 'text-purple-500 dark:text-purple-400',
    iconBg: 'bg-purple-500/10 dark:bg-purple-500/10',
    iconBorder: 'border border-purple-500/20 dark:border-purple-500/30',
    glow: 'rgba(168,85,247,0.25)',
  },
  {
    title: 'AI Optimised',
    desc: 'Output structured for Claude, GPT-4, Gemini. Perfect token density.',
    icon: <i className="fa-solid fa-brain text-xl"></i>,
    iconColor: 'text-pink-500 dark:text-pink-400',
    iconBg: 'bg-pink-500/10 dark:bg-pink-500/10',
    iconBorder: 'border border-pink-500/20 dark:border-pink-500/30',
    glow: 'rgba(236,72,153,0.25)',
  },
  {
    title: 'Developer First',
    desc: 'Private repos, token auth, smart binary filtering. Built for real workflows.',
    icon: <i className="fa-solid fa-code text-xl"></i>,
    iconColor: 'text-blue-500 dark:text-blue-400',
    iconBg: 'bg-blue-500/10 dark:bg-blue-500/10',
    iconBorder: 'border border-blue-500/20 dark:border-blue-500/30',
    glow: 'rgba(59,130,246,0.25)',
  },
  {
    title: 'Repo Intelligence',
    desc: 'Auto-excludes node_modules, dist, build artefacts and binary files.',
    icon: <i className="fa-solid fa-sitemap text-xl"></i>,
    iconColor: 'text-emerald-500 dark:text-emerald-400',
    iconBg: 'bg-emerald-500/10 dark:bg-emerald-500/10',
    iconBorder: 'border border-emerald-500/20 dark:border-emerald-500/30',
    glow: 'rgba(16,185,129,0.25)',
  },
];

interface SpotlightCardProps {
  title: string;
  desc: string;
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  iconBorder: string;
  glow: string;
  index: number;
}

const SpotlightCard = ({ title, desc, icon, iconColor, iconBg, iconBorder, glow, index }: SpotlightCardProps) => {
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

  const hoverBorderColor = isDark
    ? glow.replace('0.25', '0.35')
    : glow.replace('0.25', '0.45');

  const spotlightColor = isDark
    ? glow.replace('0.25', '0.12')
    : glow.replace('0.25', '0.07');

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
        background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.7)',
        border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid rgba(0,0,0,0.06)',
        backdropFilter: 'blur(12px)',
        boxShadow: isDark ? `0 0 0 0 ${glow}` : '0 2px 16px rgba(0,0,0,0.04)',
        transition: 'box-shadow 0.3s, border-color 0.3s, background-color 0.3s',
        ['--spotlight-color' as unknown as keyof CSSProperties]: spotlightColor,
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 40px ${glow}`;
        (e.currentTarget as HTMLElement).style.borderColor = hoverBorderColor;
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLElement).style.boxShadow = isDark ? `0 0 0 0 ${glow}` : '0 2px 16px rgba(0,0,0,0.06)';
        (e.currentTarget as HTMLElement).style.borderColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      }}
    >
      <div className="relative z-10 space-y-4">
        {/* Icon */}
        <motion.div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-md transition-all duration-300 ${iconBg} ${iconBorder} ${iconColor} group-hover:scale-110`}
          whileHover={{ rotate: 8 }}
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
