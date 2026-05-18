import { motion } from 'framer-motion';
import { useTheme } from '../contexts/ThemeContext';

export const AnimatedBackground = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
      {/* Base */}
      <div className="absolute inset-0" style={{ background: isDark ? '#050508' : '#f8f8fc' }} />

      {/* Grid lines */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isDark
            ? `linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
               linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)`
            : `linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px),
               linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px)`,
          backgroundSize: '60px 60px',
        }}
      />

      {/* Radial fade mask over grid */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 80% 60% at 50% 50%, transparent 30%, #050508 80%)'
            : 'radial-gradient(ellipse 80% 60% at 50% 50%, transparent 30%, #f8f8fc 80%)',
        }}
      />

      {/* Orb 1 — purple top-left */}
      <motion.div
        className="absolute rounded-full glow-orb"
        style={{
          width: 600, height: 600,
          top: '-15%', left: '-10%',
          background: isDark
            ? 'radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(124,58,237,0.08) 0%, transparent 70%)',
          filter: 'blur(40px)',
        }}
        animate={{ x: [0, 30, 0], y: [0, 20, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Orb 2 — blue bottom-right */}
      <motion.div
        className="absolute rounded-full glow-orb"
        style={{
          width: 700, height: 700,
          bottom: '-20%', right: '-15%',
          background: isDark
            ? 'radial-gradient(circle, rgba(37,99,235,0.15) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(37,99,235,0.06) 0%, transparent 70%)',
          filter: 'blur(50px)',
          animationDelay: '2s',
        }}
        animate={{ x: [0, -25, 0], y: [0, -30, 0] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Orb 3 — violet center */}
      <motion.div
        className="absolute rounded-full"
        style={{
          width: 400, height: 400,
          top: '30%', left: '50%',
          transform: 'translate(-50%, -50%)',
          background: isDark
            ? 'radial-gradient(circle, rgba(168,85,247,0.08) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(168,85,247,0.04) 0%, transparent 70%)',
          filter: 'blur(60px)',
        }}
        animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.9, 0.5] }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Noise overlay */}
      <div className="noise-overlay" />
    </div>
  );
};
