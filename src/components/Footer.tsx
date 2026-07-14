import { useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Signature } from './Signature';
import { useTheme } from '../contexts/ThemeContext';

// ── Footer ──────────────────────────────────────────────────────────────────
export const Footer = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const [replayKey, setReplayKey] = useState(0);

  const signatureColor = isDark ? '#a855f7' : '#7c3aed';

  return (
    <footer
      className="py-10 text-center"
      style={{
        borderTop: isDark ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(0,0,0,0.08)',
      }}
    >
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 10 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="flex flex-col items-center gap-4"
      >
        {/* Label */}
        <p
          className="text-sm"
          style={{
            fontFamily: "'Inter', sans-serif",
            color: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)',
          }}
        >
          SCRAPO&nbsp;&nbsp;|&nbsp;&nbsp;Built for developers, by
        </p>

        {/* Animated opentype.js signature — click to replay */}
        <motion.div
          className="group cursor-pointer relative inline-flex items-center max-w-full px-4"
          onClick={() => setReplayKey(k => k + 1)}
          title="Click to replay signature"
          whileHover={{ scale: 1.04 }}
          transition={{ duration: 0.2 }}
        >
          <a
            href="https://www.linkedin.com/in/trivedikavya/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: 'none' }}
            onClick={e => e.stopPropagation()}
          >
            {/* key forces re-mount → replays animation */}
            <Signature
              key={replayKey}
              text="Kavya Trivedi"
              color={signatureColor}
              fontSize={28}
              duration={1.8}
              delay={0}
              inView={false}
            />
          </a>

          {/* Subtle replay hint */}
          <span
            className="absolute left-full top-1/2 -translate-y-1/2 ml-2 text-xs opacity-0 group-hover:opacity-40 transition-opacity duration-300 select-none"
            style={{ color: isDark ? '#fff' : '#333' }}
          >
            ↺
          </span>
        </motion.div>
      </motion.div>
    </footer>
  );
};
