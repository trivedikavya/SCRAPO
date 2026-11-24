import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, XCircle } from 'lucide-react';

export interface ToastData {
  message: string;
  type?: 'success' | 'error';
}

interface ToastProps {
  toast: ToastData | null;
}

/**
 * Small, fixed-position toast notification - used for quick confirmations
 * (e.g. "Copied to clipboard") that shouldn't interrupt the current view.
 * Rendering/dismissal timing is controlled by the parent (pass `null` to
 * hide); this component only handles the enter/exit animation and styling.
 */
export const Toast = ({ toast }: ToastProps) => (
  <AnimatePresence>
    {toast && (
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.9 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-medium shadow-lg"
        style={{
          background: toast.type === 'error' ? 'rgba(239,68,68,0.95)' : 'rgba(34,197,94,0.95)',
          color: '#fff',
          backdropFilter: 'blur(12px)',
        }}
        role="status"
        aria-live="polite"
      >
        {toast.type === 'error' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
        {toast.message}
      </motion.div>
    )}
  </AnimatePresence>
);
