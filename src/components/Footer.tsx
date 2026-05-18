import { motion } from 'framer-motion';

export const Footer = () => (
  <footer className="py-8 text-center border-t border-white/5">
    <motion.p
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="text-sm text-white/35"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      RepoText&nbsp;&nbsp;|&nbsp;&nbsp;Built for developers, by&nbsp;
      <a
        href="https://www.linkedin.com/in/trivedikavya/"
        target="_blank"
        rel="noopener noreferrer"
        className="shimmer-text font-semibold hover:opacity-90 transition-opacity"
        style={{ textDecoration: 'none' }}
      >
        Kavya Trivedi
      </a>
    </motion.p>
  </footer>
);
