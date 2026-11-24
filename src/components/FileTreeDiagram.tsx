import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { File, Folder, FolderOpen } from 'lucide-react';
import type { TreeNode } from '../lib/outputParser';

interface FileTreeDiagramProps {
  tree: TreeNode[];
  repoName: string;
  isDark: boolean;
  onSelectFile: (path: string) => void;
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

/**
 * Flattens the visible portion of the tree (respecting `expanded`) into a
 * row-ordered list via depth-first traversal, tracking each node's parent
 * row so connector lines can be drawn between them. Collapsed folders'
 * children are skipped entirely - this is what makes the diagram only pay
 * rendering cost for what's actually visible, important for large repos.
 */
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
 * Visual node-and-connector diagram of the repo's folder/file structure -
 * an alternative to the plain indented sidebar list. Rendered as a hybrid
 * of absolutely-positioned HTML chips (for text/icons, which HTML handles
 * far better than SVG) layered over a single SVG containing just the
 * connector lines. No charting library - kept hand-rolled to avoid adding
 * bundle weight.
 *
 * Folders start collapsed except the top level, and only expand on click -
 * this keeps large repositories from rendering hundreds of nodes at once.
 */
export const FileTreeDiagram = ({ tree, repoName, isDark, onSelectFile }: FileTreeDiagramProps) => {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const toggle = (path: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  // Root node (the repo itself) is always expanded - its direct children
  // are the top-level entry points users want to see immediately.
  const flat = useMemo(() => {
    const acc: FlatNode[] = [{ node: { name: repoName, path: '', isFile: false, children: tree }, depth: 0, row: 0, parentRow: null }];
    flattenVisible(tree, 1, expanded, 0, acc);
    return acc;
  }, [tree, expanded, repoName]);

  const width = Math.max(480, (Math.max(...flat.map(f => f.depth)) + 1) * DEPTH_INDENT + 320);
  const height = flat.length * ROW_HEIGHT + PADDING * 2;

  const lineColor = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)';

  return (
    <div className="overflow-auto h-full">
      <div className="relative" style={{ width, height }}>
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

          return (
            <motion.div
              key={f.node.path || 'root'}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              onClick={() => {
                if (f.node.isFile) onSelectFile(f.node.path);
                else if (!isRoot) toggle(f.node.path);
              }}
              className="absolute flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium cursor-pointer select-none whitespace-nowrap transition-colors"
              style={{
                top: f.row * ROW_HEIGHT + PADDING - 2,
                left: f.depth * DEPTH_INDENT + PADDING,
                background: isRoot
                  ? 'linear-gradient(135deg, rgba(124,58,237,0.2), rgba(37,99,235,0.2))'
                  : isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                border: isRoot
                  ? '1px solid rgba(124,58,237,0.4)'
                  : isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
                color: isDark ? 'rgba(240,240,245,0.85)' : '#0a0814',
              }}
              title={f.node.isFile ? f.node.path : (isOpen ? 'Click to collapse' : 'Click to expand')}
            >
              {f.node.isFile
                ? <File className="w-3.5 h-3.5 flex-shrink-0 text-purple-400/70" />
                : isOpen
                  ? <FolderOpen className="w-3.5 h-3.5 flex-shrink-0 text-blue-400/70" />
                  : <Folder className="w-3.5 h-3.5 flex-shrink-0 text-blue-400/70" />
              }
              <span className={isRoot ? 'font-bold' : ''}>{f.node.name}</span>
              {canToggle && !isOpen && fileCount > 0 && (
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-full"
                  style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa' }}
                >
                  {fileCount}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
