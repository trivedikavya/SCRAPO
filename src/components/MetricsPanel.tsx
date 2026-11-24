import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Gauge, X, Loader2, ChevronUp, ChevronDown,
  ShieldAlert, PackageX, FlaskConical, Lock, Accessibility,
} from 'lucide-react';
import { analyzeMetrics, type MetricsReport } from '../lib/metricsAnalyzer';

interface MetricsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  outputText: string;
  isDark: boolean;
}

const METRIC_META = [
  { key: 'vulnerabilities', title: 'Vulnerabilities', icon: ShieldAlert },
  { key: 'unusedPackages', title: 'Unused Packages', icon: PackageX },
  { key: 'testing', title: 'Testing', icon: FlaskConical },
  { key: 'security', title: 'Security', icon: Lock },
  { key: 'accessibility', title: 'Accessibility', icon: Accessibility },
] as const;

const ScoreRing = ({ score, isDark }: { score: number | null; isDark: boolean }) => {
  const size = 56;
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = score ?? 0;
  const offset = circumference - (pct / 100) * circumference;
  const color = score === null
    ? (isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)')
    : score >= 80 ? '#22c55e' : score >= 50 ? '#eab308' : '#ef4444';

  return (
    <svg width={size} height={size} className="flex-shrink-0">
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}
        strokeWidth={stroke} fill="none"
      />
      {score !== null && (
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          stroke={color} strokeWidth={stroke} fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
      <text
        x="50%" y="50%" textAnchor="middle" dy="0.35em"
        fontSize={score === null ? 11 : 15}
        fontWeight={700}
        fill={isDark ? '#f0f0f5' : '#0a0814'}
      >
        {score === null ? 'N/A' : score}
      </text>
    </svg>
  );
};

/**
 * On-demand codebase health scorecard. Analysis only runs while this panel
 * is open (triggered by the Metrics toolbar button), never eagerly - the
 * Vulnerabilities check in particular makes a live network call to OSV.dev,
 * so this always shows a loading state first rather than blocking the rest
 * of the UI.
 */
export const MetricsPanel = ({ isOpen, onClose, outputText, isDark }: MetricsPanelProps) => {
  const [report, setReport] = useState<MetricsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();

    // Deferred (not called synchronously in the effect body) to avoid
    // cascading-render lint warnings from react-hooks/set-state-in-effect -
    // same pattern used in App.tsx's branch-fetch effect.
    const startTimer = setTimeout(() => {
      setLoading(true);
      setError('');
      setReport(null);

      analyzeMetrics(outputText, controller.signal)
        .then(r => {
          if (controller.signal.aborted) return;
          setReport(r);
          setLoading(false);
        })
        .catch(err => {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : 'Failed to analyze metrics.');
          setLoading(false);
        });
    }, 0);

    return () => {
      clearTimeout(startTimer);
      controller.abort();
    };
  }, [isOpen, outputText]);

  const toggleExpand = (key: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl p-6"
            style={{
              background: isDark ? '#0a0a0f' : '#fff',
              border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
            }}
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Gauge className="w-5 h-5 text-purple-400" />
                <h2 className="text-lg font-bold" style={{ color: isDark ? '#f0f0f5' : '#0a0814' }}>
                  Codebase Metrics
                </h2>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg transition-colors"
                style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loading && (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                <p className="text-sm text-center max-w-xs" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}>
                  Checking dependencies against known vulnerability databases and scanning the codebase...
                </p>
              </div>
            )}

            {error && !loading && (
              <p className="text-sm text-red-400 py-10 text-center">{error}</p>
            )}

            {report && !loading && (
              <div className="space-y-3">
                <p className="text-xs mb-3 leading-relaxed" style={{ color: isDark ? 'rgba(240,240,245,0.4)' : 'rgba(0,0,0,0.45)' }}>
                  "Verified" scores use real external data (OSV.dev's vulnerability database). "Heuristic" scores are pattern-based static scans - not a substitute for real test coverage tools or a full AST-based security/accessibility audit. Click a row for details.
                </p>
                {METRIC_META.map(({ key, title, icon: Icon }) => {
                  const metric = report[key];
                  const isExpanded = expanded.has(key);
                  return (
                    <div
                      key={key}
                      className="rounded-xl p-4"
                      style={{
                        background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)',
                        border: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)',
                      }}
                    >
                      <button className="w-full flex items-center gap-4 text-left" onClick={() => toggleExpand(key)}>
                        <ScoreRing score={metric.score} isDark={isDark} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Icon className="w-4 h-4 text-purple-400/70 flex-shrink-0" />
                            <span className="font-semibold text-sm" style={{ color: isDark ? '#f0f0f5' : '#0a0814' }}>
                              {title}
                            </span>
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                              style={{
                                background: metric.isHeuristic ? 'rgba(234,179,8,0.15)' : 'rgba(34,197,94,0.15)',
                                color: metric.isHeuristic ? '#eab308' : '#22c55e',
                              }}
                            >
                              {metric.isHeuristic ? 'Heuristic' : 'Verified'}
                            </span>
                          </div>
                          <p className="text-xs mt-0.5 truncate" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}>
                            {metric.label}
                          </p>
                        </div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 opacity-50 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 opacity-50 flex-shrink-0" />}
                      </button>
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.ul
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mt-3 pl-1 space-y-1.5 overflow-hidden"
                          >
                            {metric.findings.map((f, i) => (
                              <li key={i} className="text-xs leading-relaxed" style={{ color: isDark ? 'rgba(240,240,245,0.6)' : 'rgba(0,0,0,0.6)' }}>
                                • {f}
                              </li>
                            ))}
                          </motion.ul>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
