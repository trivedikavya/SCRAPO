import { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, FileText, ChevronRight, ChevronDown, File, Folder, Copy, Check, Loader2, Bot, Workflow, AlignLeft, Gauge } from 'lucide-react';
import { useTheme } from '../contexts/useTheme';
import { Toast, type ToastData } from './Toast';
import { parseFilePaths, buildTree, extractFileContent, type TreeNode } from '../lib/outputParser';
import { generateAgentsMd } from '../lib/agentsGenerator';
import { FileTreeDiagram } from './FileTreeDiagram';
import { MetricsPanel } from './MetricsPanel';

interface Props {
  repoName: string;
  outputStats: { files: number; lines: number; size: number };
  outputText: string;
  onClose: () => void;
  onDownloadTxt: () => void;
  onDownloadPdf: () => void;
}

/**
 * Above this size, PDF export is disabled rather than attempted. jsPDF
 * renders line-by-line (see `App.tsx`'s `downloadPdf`), so an output this
 * large could mean tens of thousands of pages - a real risk of freezing or
 * crashing the browser tab. `.txt` export has no such risk (a single Blob
 * write), so it stays available regardless of size.
 */
const PDF_SIZE_LIMIT_BYTES = 2_000_000; // ~2MB of text

// ── File Tree Node ─────────────────────────────────────────────────────────
const TreeItem = ({ node, depth, selected, onSelect, isDark }: {
  node: TreeNode; depth: number; selected: string; onSelect: (p: string) => void; isDark: boolean;
}) => {
  const [open, setOpen] = useState(depth < 2);
  const isSelected = selected === node.path;

  return (
    <div>
      <motion.div
        whileHover={{ x: 2 }}
        onClick={() => node.isFile ? onSelect(node.path) : setOpen(o => !o)}
        className="flex items-center gap-1.5 py-1 px-2 rounded-lg cursor-pointer text-sm transition-colors select-none"
        style={{
          paddingLeft: `${8 + depth * 14}px`,
          background: isSelected ? 'rgba(124,58,237,0.15)' : 'transparent',
          color: isSelected ? '#a78bfa' : isDark ? 'rgba(240,240,245,0.7)' : 'rgba(10,8,20,0.75)',
        }}
      >
        {!node.isFile && (
          <span className="w-3 flex-shrink-0" style={{ color: isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)' }}>
            {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </span>
        )}
        {node.isFile
          ? <File className="w-3.5 h-3.5 flex-shrink-0 text-purple-400/60" />
          : <Folder className="w-3.5 h-3.5 flex-shrink-0 text-blue-400/60" />
        }
        <span className="truncate text-xs">{node.name}</span>
      </motion.div>
      {!node.isFile && open && node.children.map(c => (
        <TreeItem key={c.path} node={c} depth={depth + 1} selected={selected} onSelect={onSelect} isDark={isDark} />
      ))}
    </div>
  );
};

// ── Main Dashboard ─────────────────────────────────────────────────────────
export const ResultsDashboard = ({
  repoName, outputStats, outputText, onClose, onDownloadTxt, onDownloadPdf
}: Props) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [selectedFile, setSelectedFile] = useState('');
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'done'>('idle');
  const [toast, setToast] = useState<ToastData | null>(null);
  // The diagram is only computed/mounted when this tab is active, so
  // switching to it is what actually triggers its (re)generation - it's
  // never built eagerly alongside the code preview.
  const [activeTab, setActiveTab] = useState<'preview' | 'diagram'>('preview');
  const isPdfTooLarge = outputText.length > PDF_SIZE_LIMIT_BYTES;
  const [metricsOpen, setMetricsOpen] = useState(false);

  // Auto-dismiss the toast after a couple seconds.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleCopy = async () => {
    setCopyState('copying');
    try {
      await navigator.clipboard.writeText(outputText);
      setCopyState('done');
      setToast({ message: 'Copied to clipboard', type: 'success' });
    } catch {
      setCopyState('idle');
      setToast({ message: "Couldn't copy — try downloading instead", type: 'error' });
      return;
    }
    setTimeout(() => setCopyState('idle'), 1500);
  };

  const filePaths = useMemo(() => parseFilePaths(outputText), [outputText]);
  const tree = useMemo(() => buildTree(filePaths), [filePaths]);

  // Extract content for selected file
  const previewContent = useMemo(() => {
    if (!selectedFile) return outputText.slice(0, 8000);
    return extractFileContent(outputText, selectedFile) || '(empty file)';
  }, [selectedFile, outputText]);

  const handleDownloadAgentsMd = () => {
    const content = generateAgentsMd(outputText, repoName);
    const blob = new Blob([content], { type: 'text/markdown' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = 'AGENTS.md';
    a.click();
    URL.revokeObjectURL(blobUrl);
    setToast({ message: 'AGENTS.md downloaded', type: 'success' });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="min-h-screen flex flex-col"
      style={{ color: isDark ? '#f0f0f5' : '#0a0814' }}
    >
      {/* ── Top Bar ───────────────────────────────────────────────────── */}
      {/* mt-4: breathing room below the global Navbar above this view */}
      <div
        className="flex flex-wrap items-center justify-between gap-y-3 px-4 sm:px-6 py-4 mt-4 sticky top-0 z-20"
        style={{
          background: isDark ? 'rgba(5,5,8,0.9)' : 'rgba(248,248,252,0.9)',
          backdropFilter: 'blur(16px)',
          borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)',
        }}
      >
        {/* Back */}
        <motion.button
          onClick={onClose}
          whileHover={{ x: -3 }}
          whileTap={{ scale: 0.96 }}
          className="flex items-center gap-2 text-sm font-medium transition-colors"
          style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(10,8,20,0.5)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </motion.button>

        {/* Repo name */}
        <div className="flex items-center gap-2">
          <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
            <defs>
              <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#2563eb" />
              </linearGradient>
            </defs>
            <path fill="url(#rg)" d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-1.29-4.035-1.965-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
          </svg>
          <span className="font-bold text-base truncate max-w-[120px] sm:max-w-none" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            {repoName}
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full whitespace-nowrap"
            style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.25)' }}>
            {outputStats.files} files
          </span>
        </div>

        {/* Downloads - icon-only below `sm` to avoid overflowing/clipping on
            narrow screens; labels return at `sm:` and up. `flex-wrap` is a
            safety net for very narrow viewports or long repo names. */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <motion.button
            onClick={handleCopy}
            disabled={copyState === 'copying'}
            whileHover={{ scale: copyState === 'copying' ? 1 : 1.04 }}
            whileTap={{ scale: copyState === 'copying' ? 1 : 0.96 }}
            title="Copy entire output to clipboard"
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-60"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: isDark ? 'rgba(240,240,245,0.8)' : '#0a0814',
            }}
          >
            {copyState === 'copying'
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : copyState === 'done'
                ? <Check className="w-4 h-4 text-green-400" />
                : <Copy className="w-4 h-4" />
            }
            <span className="hidden sm:inline">Copy</span>
          </motion.button>
          <motion.button
            onClick={handleDownloadAgentsMd}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            title="Download a deterministic AGENTS.md brief for AI coding agents (Cursor, Claude Code, Copilot) - zero API cost"
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-sm font-medium"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: isDark ? 'rgba(240,240,245,0.8)' : '#0a0814',
            }}
          >
            <Bot className="w-4 h-4" />
            <span className="hidden sm:inline">AGENTS.md</span>
          </motion.button>
          <motion.button
            onClick={() => setActiveTab(t => t === 'diagram' ? 'preview' : 'diagram')}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            title="Visual folder/file tree diagram"
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-sm font-medium transition-colors"
            style={{
              background: activeTab === 'diagram' ? 'rgba(124,58,237,0.18)' : 'rgba(255,255,255,0.06)',
              border: activeTab === 'diagram' ? '1px solid rgba(124,58,237,0.4)' : '1px solid rgba(255,255,255,0.1)',
              color: activeTab === 'diagram' ? '#a78bfa' : (isDark ? 'rgba(240,240,245,0.8)' : '#0a0814'),
            }}
          >
            <Workflow className="w-4 h-4" />
            <span className="hidden sm:inline">Diagram</span>
          </motion.button>
          <motion.button
            onClick={() => setMetricsOpen(true)}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            title="Codebase health scorecard: vulnerabilities, unused packages, testing, security, accessibility"
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-sm font-medium"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: isDark ? 'rgba(240,240,245,0.8)' : '#0a0814',
            }}
          >
            <Gauge className="w-4 h-4" />
            <span className="hidden sm:inline">Metrics</span>
          </motion.button>
          <motion.button
            onClick={onDownloadTxt}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-sm font-medium"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: isDark ? 'rgba(240,240,245,0.8)' : '#0a0814',
            }}
          >
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">.txt</span>
          </motion.button>
          <motion.button
            onClick={onDownloadPdf}
            disabled={isPdfTooLarge}
            whileHover={{ scale: isPdfTooLarge ? 1 : 1.04 }}
            whileTap={{ scale: isPdfTooLarge ? 1 : 0.96 }}
            title={isPdfTooLarge ? 'This output is too large for a safe PDF export (risk of freezing the browser) - use .txt instead' : undefined}
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-sm font-semibold disabled:cursor-not-allowed"
            style={{
              background: isPdfTooLarge ? (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)') : 'linear-gradient(135deg, #7c3aed, #2563eb)',
              color: isPdfTooLarge ? (isDark ? 'rgba(240,240,245,0.35)' : 'rgba(0,0,0,0.35)') : '#fff',
              boxShadow: isPdfTooLarge ? 'none' : '0 4px 20px rgba(124,58,237,0.35)',
            }}
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">.pdf</span>
          </motion.button>
        </div>
      </div>

      {/* ── Main Content ─────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0" style={{ height: 'calc(100vh - 128px)' }}>
        {/* Sidebar — file tree */}
        <div
          className="w-56 flex-shrink-0 overflow-y-auto py-3 hidden md:block"
          style={{
            borderRight: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)',
            background: isDark ? 'rgba(5,5,8,0.5)' : 'rgba(248,248,252,0.5)',
          }}
        >
          <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-widest mb-1"
            style={{ color: isDark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.35)' }}>
            Files
          </p>
          {tree.length === 0 ? (
            <p className="px-4 py-2 text-xs" style={{ color: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.4)' }}>
              No files to display.
            </p>
          ) : (
            tree.map(node => (
              <TreeItem key={node.path} node={node} depth={0} selected={selectedFile} onSelect={setSelectedFile} isDark={isDark} />
            ))
          )}
        </div>

        {/* Code preview / Diagram */}
        <div className={activeTab === 'diagram' ? 'flex-1 min-h-0' : 'flex-1 overflow-y-auto p-6'}>
          {tree.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-2 px-6">
              <File className="w-8 h-8 opacity-30" />
              <p className="text-sm font-medium" style={{ color: isDark ? 'rgba(240,240,245,0.6)' : 'rgba(0,0,0,0.55)' }}>
                No matching files found
              </p>
              <p className="text-xs max-w-sm" style={{ color: isDark ? 'rgba(240,240,245,0.35)' : 'rgba(0,0,0,0.4)' }}>
                Every file in this repository was excluded by the smart filtering rules (binaries, lockfiles, build output, etc.), so there's nothing to preview or download.
              </p>
            </div>
          ) : activeTab === 'diagram' ? (
            <FileTreeDiagram
              tree={tree}
              repoName={repoName}
              isDark={isDark}
              onSelectFile={(path) => { setSelectedFile(path); setActiveTab('preview'); }}
            />
          ) : (
            <>
              <div className="flex items-center gap-2 mb-4" style={{ color: isDark ? 'rgba(240,240,245,0.3)' : 'rgba(0,0,0,0.35)' }}>
                <AlignLeft className="w-3.5 h-3.5" />
                <span className="text-[11px] font-semibold uppercase tracking-widest">Code Preview</span>
              </div>
              {selectedFile && (
                <div className="flex items-center gap-2 mb-4">
                  <File className="w-4 h-4 text-purple-400/60" />
                  <span className="text-sm text-purple-400/80 font-mono">{selectedFile}</span>
                </div>
              )}
              <pre
                className="text-xs leading-relaxed font-mono whitespace-pre-wrap break-all"
                style={{ color: isDark ? 'rgba(240,240,245,0.75)' : '#333' }}
              >
                {previewContent}
                {outputText.length > 8000 && !selectedFile && (
                  <span style={{ color: 'rgba(240,240,245,0.25)' }}>
                    {'\n\n... Select a file from the sidebar to view its full contents ...'}
                  </span>
                )}
              </pre>
            </>
          )}
        </div>
      </div>

      {/* ── Stats bar ────────────────────────────────────────────────── */}
      <div
        className="flex items-center justify-center gap-8 px-6 py-3 text-sm"
        style={{
          borderTop: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)',
          background: isDark ? 'rgba(5,5,8,0.9)' : 'rgba(248,248,252,0.9)',
          color: isDark ? 'rgba(240,240,245,0.4)' : 'rgba(10,8,20,0.4)',
        }}
      >
        {[
          { label: 'Files', value: outputStats.files },
          { label: 'Lines', value: `${(outputStats.lines / 1000).toFixed(1)}K` },
          { label: 'Size', value: `${(outputStats.size / 1024).toFixed(1)} KB` },
        ].map(s => (
          <div key={s.label} className="flex items-center gap-2">
            <span className="font-semibold" style={{ color: isDark ? 'rgba(240,240,245,0.75)' : 'rgba(10,8,20,0.8)' }}>{s.value}</span>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <Toast toast={toast} />
      <MetricsPanel isOpen={metricsOpen} onClose={() => setMetricsOpen(false)} outputText={outputText} isDark={isDark} />
    </motion.div>
  );
};
