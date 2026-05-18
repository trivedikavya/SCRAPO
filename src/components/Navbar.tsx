import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

// ── GitHub-inspired logo mark ─────────────────────────────────────────────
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
    {/* GitHub mark SVG styled as the logo */}
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="relative z-10 w-8 h-8"
      style={{ color: 'transparent' }}
    >
      <defs>
        <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <path
        fill="url(#logoGrad)"
        d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-1.29-4.035-1.965-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"
      />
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
            RepoText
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
