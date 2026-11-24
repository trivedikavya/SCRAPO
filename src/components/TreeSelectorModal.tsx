import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { File, Folder, FolderOpen, X, Plus, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { buildTree, countIncludedFiles, type TreeNode } from '../lib/outputParser';

interface TreeSelectorModalProps {
  isOpen: boolean;
  filePaths: string[];
  repoName: string;
  isDark: boolean;
  onConfirm: (excludedPaths: Set<string>) => void;
  onCancel: () => void;
}

interface FlatNode {
  node: TreeNode;
  depth: number;
  row: number;
  parentRow: number | null;
}

const PADDING = 16;
const DEPTH_INDENT = 30;
const ROW_HEIGHT = 36;
const ICON_ANCHOR = 11;
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 1.8;
const ZOOM_STEP = 0.2;

function flattenVisible(nodes: TreeNode[], depth: number, expanded: Set<string>, parentRow: number | null, acc: FlatNode[]): void {
  for (const node of nodes) {
    const row = acc.length;
    acc.push({ node, depth, row, parentRow });
    if (!node.isFile && expanded.has(node.path)) {
      flattenVisible(node.children, depth + 1, expanded, row, acc);
    }
  }
}

function countFiles(nodes: TreeNode[]): number {
  let count = 0;
  for (const node of nodes) count += node.isFile ? 1 : countFiles(node.children);
  return count;
}

/**
 * Pre-conversion file/folder selector, shown right after the file tree is
 * fetched (before any file *content* is fetched). Lets the user exclude
 * anything they don't want in the final bundle - excluded files are never
 * fetched at all, saving both API calls and time, not just hiding them
 * after the fact.
 *
 * Visually a specialized sibling of `FileTreeDiagram` (same node/connector
 * style), but built for a different job: a fixed-size modal with its own
 * zoom controls and scroll-to-pan, plus hover-to-exclude interaction
 * instead of click-to-navigate. Kept as a separate component rather than
 * overloading `FileTreeDiagram` with two very different behavior modes.
 */
export const TreeSelectorModal = ({ isOpen, filePaths, repoName, isDark, onConfirm, onCancel }: TreeSelectorModalProps) => {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [excludedPaths, setExcludedPaths] = useState<Set<string>>(() => new Set());
  const [zoom, setZoom] = useState(1);

  const tree = useMemo(() => buildTree(filePaths), [filePaths]);

  const toggleExpand = (path: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const toggleExclude = (path: string) => {
    setExcludedPaths(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const flat = useMemo(() => {
    const acc: FlatNode[] = [{ node: { name: repoName, path: '', isFile: false, children: tree }, depth: 0, row: 0, parentRow: null }];
    flattenVisible(tree, 1, expanded, 0, acc);
    return acc;
  }, [tree, expanded, repoName]);

  const width = Math.max(480, (Math.max(...flat.map(f => f.depth)) + 1) * DEPTH_INDENT + 320);
  const height = flat.length * ROW_HEIGHT + PADDING * 2;
  const lineColor = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)';

  const includedCount = useMemo(() => countIncludedFiles(filePaths, excludedPaths), [filePaths, excludedPaths]);
  const totalCount = filePaths.length;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[80] flex items-center justify-center p-4"
        style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ duration: 0.2 }}
          onClick={e => e.stopPropagation()}
          // Fixed size - doesn't grow with the tree. Scroll + zoom handle
          // navigation instead, so even huge repos stay contained.
          className="w-full max-w-3xl rounded-2xl flex flex-col"
          style={{
            height: '75vh',
            background: isDark ? '#0a0a0f' : '#fff',
            border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
          }}
        >
          {/* Header */}
          <div className="px-6 pt-5 pb-4 flex-shrink-0" style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)' }}>
            <h2 className="text-lg font-bold mb-1" style={{ color: isDark ? '#f0f0f5' : '#0a0814' }}>
              Choose what goes into your AI bundle
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.55)' }}>
              Hover over any file or folder to exclude it - excluding a folder excludes everything inside it. Scroll to pan around, use the zoom controls below to see more or less at once. Click <strong>Convert</strong> to proceed with everything still selected.
            </p>
          </div>

          {/* Zoom controls */}
          <div className="px-6 py-2 flex items-center gap-2 flex-shrink-0" style={{ borderBottom: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)' }}>
            <button
              onClick={() => setZoom(z => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)))}
              disabled={zoom <= ZOOM_MIN}
              className="p-1.5 rounded-lg disabled:opacity-30 transition-colors"
              style={{ background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)', color: isDark ? 'rgba(240,240,245,0.7)' : 'rgba(0,0,0,0.7)' }}
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs w-12 text-center" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom(z => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)))}
              disabled={zoom >= ZOOM_MAX}
              className="p-1.5 rounded-lg disabled:opacity-30 transition-colors"
              style={{ background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)', color: isDark ? 'rgba(240,240,245,0.7)' : 'rgba(0,0,0,0.7)' }}
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className="p-1.5 rounded-lg transition-colors"
              style={{ background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)', color: isDark ? 'rgba(240,240,245,0.7)' : 'rgba(0,0,0,0.7)' }}
              title="Reset zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Tree - fixed-size scrollable viewport, zoomed content inside */}
          <div className="flex-1 min-h-0 overflow-auto">
            <div
              className="relative"
              style={{ width: width * zoom, height: height * zoom }}
            >
              <div style={{ width, height, transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
                <svg className="absolute inset-0 pointer-events-none" width={width} height={height}>
                  {flat.map(f => {
                    if (f.parentRow === null) return null;
                    const parent = flat[f.parentRow];
                    const xParent = PADDING + parent.depth * DEPTH_INDENT + ICON_ANCHOR;
                    const yParent = PADDING + parent.row * ROW_HEIGHT + ROW_HEIGHT;
                    const xChild = PADDING + f.depth * DEPTH_INDENT;
                    const yChild = PADDING + f.row * ROW_HEIGHT + ROW_HEIGHT / 2;
                    return (
                      <path
                        key={f.node.path || `${f.depth}-${f.row}`}
                        d={`M ${xParent} ${yParent} V ${yChild} H ${xChild}`}
                        fill="none"
                        stroke={lineColor}
                        strokeWidth={1.5}
                      />
                    );
                  })}
                </svg>

                {flat.map(f => {
                  const isRoot = f.parentRow === null && f.depth === 0;
                  const isOpen = isRoot || expanded.has(f.node.path);
                  const canToggle = !f.node.isFile;
                  const fileCount = canToggle ? countFiles(f.node.children) : 0;
                  const isExcluded = !isRoot && excludedPaths.has(f.node.path);

                  return (
                    <div
                      key={f.node.path || 'root'}
                      className="absolute flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium select-none whitespace-nowrap transition-colors group"
                      style={{
                        top: f.row * ROW_HEIGHT + PADDING - 2,
                        left: f.depth * DEPTH_INDENT + PADDING,
                        background: isRoot
                          ? 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(37,99,235,0.2))'
                          : isExcluded
                            ? (isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)')
                            : isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                        border: isRoot
                          ? '1px solid rgba(124,58,237,0.4)'
                          : isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
                        color: isExcluded
                          ? (isDark ? 'rgba(240,240,245,0.3)' : 'rgba(0,0,0,0.3)')
                          : isDark ? 'rgba(240,240,245,0.85)' : '#0a0814',
                        textDecoration: isExcluded ? 'line-through' : 'none',
                        opacity: isExcluded ? 0.6 : 1,
                        cursor: canToggle ? 'pointer' : 'default',
                      }}
                      onClick={() => canToggle && !isRoot && toggleExpand(f.node.path)}
                      title={f.node.path || repoName}
                    >
                      {f.node.isFile
                        ? <File className="w-3.5 h-3.5 flex-shrink-0 text-purple-400/70" />
                        : isOpen
                          ? <FolderOpen className="w-3.5 h-3.5 flex-shrink-0 text-blue-400/70" />
                          : <Folder className="w-3.5 h-3.5 flex-shrink-0 text-blue-400/70" />
                      }
                      <span className={isRoot ? 'font-bold' : ''}>{f.node.name}</span>
                      {canToggle && !isOpen && fileCount > 0 && !isExcluded && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa' }}>
                          {fileCount}
                        </span>
                      )}

                      {/* Hover-to-exclude X / undo-include + (hidden until hovered) */}
                      {!isRoot && (
                        <button
                          onClick={e => { e.stopPropagation(); toggleExclude(f.node.path); }}
                          className="opacity-0 group-hover:opacity-100 flex-shrink-0 ml-0.5 p-0.5 rounded-full transition-opacity"
                          style={{
                            background: isExcluded ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
                            color: isExcluded ? '#22c55e' : '#ef4444',
                          }}
                          title={isExcluded ? 'Include this back' : 'Exclude from bundle'}
                        >
                          {isExcluded ? <Plus className="w-2.5 h-2.5" /> : <X className="w-2.5 h-2.5" />}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            className="px-6 py-4 flex items-center justify-between flex-shrink-0"
            style={{ borderTop: isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.07)' }}
          >
            <span className="text-xs font-medium" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}>
              {includedCount} of {totalCount} files selected
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={onCancel}
                className="px-4 py-2 rounded-xl text-sm font-medium transition-colors"
                style={{ color: isDark ? 'rgba(240,240,245,0.6)' : 'rgba(0,0,0,0.6)' }}
              >
                Cancel
              </button>
              <motion.button
                onClick={() => onConfirm(excludedPaths)}
                disabled={includedCount === 0}
                whileHover={{ scale: includedCount === 0 ? 1 : 1.04 }}
                whileTap={{ scale: includedCount === 0 ? 1 : 0.96 }}
                className="px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: 'linear-gradient(135deg, #7c3aed, #2563eb)',
                  color: '#fff',
                  boxShadow: '0 4px 20px rgba(124,58,237,0.35)',
                }}
              >
                Convert
              </motion.button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
