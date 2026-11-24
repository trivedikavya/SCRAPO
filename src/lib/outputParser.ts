/**
 * Shared helpers for parsing Scrapo's combined output text (the same
 * indented plain-text bundle used for the `.txt` download and the
 * in-browser preview). Extracted into its own module so both
 * `ResultsDashboard` (file tree + preview UI) and `agentsGenerator`
 * (AGENTS.md generation) can read file paths/contents from the exact same
 * already-fetched data, without re-hitting the GitHub API.
 */

export interface TreeNode {
  name: string;
  path: string;
  isFile: boolean;
  children: TreeNode[];
}

/**
 * Parses the combined output text back into a flat list of file paths.
 * The format (set by `App.tsx`'s `handleConvert`) is: a path line followed
 * by its content indented 4 spaces, repeated for every file - so any
 * non-indented, non-empty line (after the first, which is the repo name)
 * is a file path.
 */
export function parseFilePaths(text: string): string[] {
  const lines = text.split('\n');
  const paths: string[] = [];
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.length > 0 && !l.startsWith('    ') && !l.startsWith('\t')) {
      paths.push(l.trim());
    }
  }
  return paths;
}

/** Builds a nested folder/file tree from a flat list of `/`-separated paths. */
export function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const p of paths) {
    const parts = p.split('/');
    let cur = root;
    let built = '';
    for (let i = 0; i < parts.length; i++) {
      built = built ? built + '/' + parts[i] : parts[i];
      const isFile = i === parts.length - 1;
      let node = cur.find(n => n.name === parts[i]);
      if (!node) {
        node = { name: parts[i], path: built, isFile, children: [] };
        cur.push(node);
      }
      cur = node.children;
    }
  }
  return root;
}

/**
 * Extracts the de-indented content of a single file from the combined
 * output text, given its exact path (as returned by `parseFilePaths`).
 * Returns `null` if the path isn't found in the bundle (e.g. it was
 * filtered out or the user never selected it).
 */
export function extractFileContent(outputText: string, path: string): string | null {
  const lines = outputText.split('\n');
  let collecting = false;
  const out: string[] = [];
  let found = false;
  for (const line of lines) {
    if (line.trim() === path) {
      collecting = true;
      found = true;
      continue;
    }
    if (collecting) {
      if (line.length > 0 && !line.startsWith('    ') && !line.startsWith('\t')) break;
      out.push(line.startsWith('    ') ? line.slice(4) : line);
    }
  }
  return found ? out.join('\n') : null;
}

/**
 * Finds the first file path matching any of the given filenames
 * (case-insensitive, matched against the final path segment), searching
 * shallowest paths first. Useful for locating conventionally-named files
 * like `package.json` or `README.md` regardless of their exact folder.
 */
export function findFileByName(paths: string[], names: string[]): string | null {
  const lowerNames = names.map(n => n.toLowerCase());
  const candidates = paths
    .filter(p => lowerNames.includes(p.split('/').pop()?.toLowerCase() ?? ''))
    .sort((a, b) => a.split('/').length - b.split('/').length);
  return candidates[0] ?? null;
}

// ============================================================================
// Pre-conversion file/folder exclusion (used by TreeSelectorModal)
// ============================================================================

/**
 * Whether a given file path should be excluded, given a set of explicitly
 * excluded node paths (which may be files OR folders). Excluding a folder
 * cascades to everything inside it - a file is excluded if its own exact
 * path is in the set, or if any of its ancestor folder paths are.
 */
export function isPathExcluded(path: string, excludedPaths: Set<string>): boolean {
  if (excludedPaths.has(path)) return true;
  const parts = path.split('/');
  let built = '';
  for (let i = 0; i < parts.length - 1; i++) {
    built = built ? built + '/' + parts[i] : parts[i];
    if (excludedPaths.has(built)) return true;
  }
  return false;
}

/** Counts how many file paths remain after applying the exclusion set. */
export function countIncludedFiles(paths: string[], excludedPaths: Set<string>): number {
  if (excludedPaths.size === 0) return paths.length;
  return paths.filter(p => !isPathExcluded(p, excludedPaths)).length;
}
