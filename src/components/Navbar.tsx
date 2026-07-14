import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

// ── Custom SCRAPO logo mark ─────────────────────────────────────────────
const LogoMark = () => (
  <motion.div
    className="relative w-8 h-8"
    whileHover={{ scale: 1.1 }}
  >
    {/* Glow */}
    <motion.div
      className="absolute inset-0 rounded-full bg-purple-500/40 blur-md"
      animate={{ opacity: [0.4, 0.8, 0.4] }}
      transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
    />
    {/* Custom cat logo SVG */}
    <svg
      viewBox="0 0 120 120"
      className="relative z-10 w-8 h-8"
    >
      <defs>
        <linearGradient id="purpleGradientLogo" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#7e22ce" />
        </linearGradient>
      </defs>
      
      {/* Base Circle (Black) */}
      <circle cx="60" cy="60" r="55" fill="#0a0a0a" />
      
      {/* Geometric Cat Silhouette (White) */}
      <path d="M35 30 L45 50 Q60 45 75 50 L85 30 L80 55 Q95 65 95 85 Q95 100 60 100 Q25 100 25 85 Q25 65 40 55 Z" fill="#ffffff" />
      
      {/* Scraping Data Graph Overlay (Purple & Black) */}
      <circle cx="60" cy="80" r="10" fill="url(#purpleGradientLogo)" />
      <circle cx="42" cy="65" r="6" fill="#0a0a0a" stroke="url(#purpleGradientLogo)" strokeWidth="2.5" />
      <circle cx="78" cy="65" r="6" fill="#0a0a0a" stroke="url(#purpleGradientLogo)" strokeWidth="2.5" />
      
      {/* Extraction Lines */}
      <path d="M47 68 L60 80 L73 68" stroke="url(#purpleGradientLogo)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M60 80 L60 52" stroke="url(#purpleGradientLogo)" strokeWidth="3" strokeLinecap="round" fill="none" />
      
      {/* Top Node */}
      <rect x="56" y="47" width="8" height="8" rx="2" fill="url(#purpleGradientLogo)" />
    </svg>
  </motion.div>
);

export const Navbar = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <motion.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className="sticky top-4 z-50 mx-auto max-w-6xl px-6"
    >
      <div
        className="flex items-center justify-between px-5 py-3 rounded-full"
        style={{
          background: theme === 'dark'
            ? 'rgba(10,8,20,0.75)'
            : 'rgba(255,255,255,0.85)',
          backdropFilter: 'blur(20px)',
          border: theme === 'dark'
            ? '1px solid rgba(255,255,255,0.08)'
            : '1px solid rgba(0,0,0,0.08)',
          boxShadow: theme === 'dark'
            ? '0 4px 24px rgba(0,0,0,0.5)'
            : '0 4px 24px rgba(0,0,0,0.08)',
        }}
      >
        {/* Logo + Name */}
        <motion.div
          className="flex items-center gap-2.5 cursor-pointer"
          whileTap={{ scale: 0.97 }}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <LogoMark />
          <span
            className="font-bold text-lg tracking-tight"
            style={{
              fontFamily: "'Space Grotesk', sans-serif",
              color: theme === 'dark' ? '#f0f0f5' : '#0a0814',
            }}
          >
            SCRAPO
          </span>
        </motion.div>

        {/* Theme Toggle */}
        <motion.button
          onClick={toggleTheme}
          className="p-2 rounded-full transition-colors"
          style={{
            background: theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
            border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.08)',
          }}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          aria-label="Toggle theme"
        >
          <motion.div
            animate={{ rotate: theme === 'dark' ? 0 : 180 }}
            transition={{ duration: 0.35, ease: 'easeInOut' }}
          >
            {theme === 'dark'
              ? <Moon className="w-4 h-4 text-white/70" />
              : <Sun className="w-4 h-4 text-gray-700" />
            }
          </motion.div>
        </motion.button>
      </div>
    </motion.header>
  );
};
