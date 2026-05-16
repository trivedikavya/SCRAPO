/**
 * GitHub API Client Module
 * Handles all interactions with the GitHub REST API v3
 */

// ============================================================================
// TypeScript Interfaces
// ============================================================================

/**
 * Repository information extracted from GitHub URL
 */
export interface RepoInfo {
  owner: string;  // GitHub username or organization
  repo: string;   // Repository name (without .git suffix)
}

/**
 * GitHub file tree entry from the Trees API
 */
export interface GithubFile {
  path: string;   // Relative file path from repository root
  type: string;   // 'blob', 'tree', or 'commit'
  url: string;    // API URL for file content
  sha: string;    // Git SHA hash
  size?: number;  // File size in bytes (optional)
}

/**
 * GitHub file content response from the Contents API
 */
export interface FileContentResponse {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string;
  type: 'file' | 'dir';
  content: string;      // Base64 encoded
  encoding: 'base64';
}

// ============================================================================
// URL Parsing
// ============================================================================

/**
 * Parses a GitHub repository URL and extracts owner and repo name
 * 
 * Supports various URL formats:
 * - https://github.com/owner/repo
 * - http://github.com/owner/repo
 * - github.com/owner/repo
 * - https://github.com/owner/repo.git
 * - https://github.com/owner/repo?tab=readme
 * - https://github.com/owner/repo#section
 * 
 * @param url - GitHub repository URL
 * @returns RepoInfo object with owner and repo, or null if invalid
 */
export function parseGithubUrl(url: string): RepoInfo | null {
  // Match pattern: github.com/{owner}/{repo}
  // Handles optional protocol, .git suffix, query params, and fragments
  const match = url.match(/github\.com\/([^\/]+)\/([^\/\s?#]+)/);
  
  if (!match) {
    return null;
  }
  
  const owner = match[1];
  let repo = match[2];
  
  // Remove .git suffix if present
  repo = repo.replace(/\.git$/, '');
  
  return { owner, repo };
}

// ============================================================================
// File Tree Retrieval
// ============================================================================

/**
 * Fetches the complete file tree for a GitHub repository
 * 
 * Uses the GitHub Trees API with recursive=1 to get all files in a single call.
 * Automatically filters out non-file entries and applies file exclusion rules.
 * 
 * @param owner - Repository owner (username or organization)
 * @param repo - Repository name
 * @param token - Optional GitHub Personal Access Token for private repos
 * @returns Promise resolving to array of filtered file entries
 * @throws Error if API request fails
 */
export async function fetchFileTree(
  owner: string,
  repo: string,
  token?: string
): Promise<GithubFile[]> {
  const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`;
  
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github+json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  const response = await fetch(url, { headers });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMessage = errorData.message || response.statusText;
    throw new Error(errorMessage);
  }
  
  const data = await response.json();
  const tree: GithubFile[] = data.tree || [];
  
  // Filter to include only blob (file) entries and apply exclusion rules
  return tree.filter(file => {
    if (file.type !== 'blob') return false;
    return shouldIncludeFile(file);
  });
}

// ============================================================================
// File Filtering Logic
// ============================================================================

/**
 * Binary file extensions to exclude
 */
const SKIP_EXT = /\.(png|jpg|jpeg|gif|ico|svg|webp|woff|woff2|ttf|eot|mp4|mp3|wav|avi|pdf|zip|gz|tar|7z|lock|min\.js|min\.css|pyc|class|o|exe|dll|so)$/i;

/**
 * Directory names to exclude
 */
const SKIP_DIRS = [
  'node_modules',
  'dist',
  'build',
  '.git',
  'coverage',
  '__pycache__',
  '.next',
  'out',
  '.cache',
  'vendor'
];

/**
 * Determines whether a file should be included in the conversion
 * 
 * Exclusion rules:
 * - Binary files (images, fonts, media, archives)
 * - Lock files (package-lock.json, yarn.lock, etc.)
 * - Minified files (.min.js, .min.css)
 * - Compiled files (.pyc, .class, .o, .exe, etc.)
 * - Files in excluded directories (node_modules, dist, build, etc.)
 * 
 * @param file - GitHub file entry
 * @returns true if file should be included, false otherwise
 */
export function shouldIncludeFile(file: GithubFile): boolean {
  const path = file.path;
  
  // Check file extension against exclusion patterns
  if (SKIP_EXT.test(path)) {
    return false;
  }
  
  // Check if any path segment matches excluded directories
  const pathSegments = path.split('/');
  for (const segment of pathSegments) {
    if (SKIP_DIRS.includes(segment)) {
      return false;
    }
  }
  
  return true;
}

// ============================================================================
// File Content Retrieval
// ============================================================================

/**
 * Fetches the content of a single file from a GitHub repository
 * 
 * Uses the GitHub Contents API to retrieve file content.
 * Content is returned as base64-encoded string and decoded to UTF-8 text.
 * 
 * @param owner - Repository owner
 * @param repo - Repository name
 * @param path - File path relative to repository root
 * @param token - Optional GitHub Personal Access Token
 * @returns Promise resolving to UTF-8 decoded file content, or null if fetch fails
 */
export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  token?: string
): Promise<string | null> {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github+json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  try {
    const response = await fetch(url, { headers });
    
    if (!response.ok) {
      return null;
    }
    
    const data: FileContentResponse = await response.json();
    
    if (!data.content) {
      return null;
    }
    
    // Decode base64 content to UTF-8 text
    return decodeBase64Utf8(data.content);
  } catch (error) {
    console.error(`Failed to fetch ${path}:`, error);
    return null;
  }
}

// ============================================================================
// Base64 UTF-8 Decoding
// ============================================================================

/**
 * Decodes a base64-encoded string to UTF-8 text
 * 
 * GitHub API returns file content as base64-encoded strings with newlines.
 * This function removes newlines, decodes the base64, and converts to UTF-8.
 * 
 * @param base64 - Base64-encoded string (may contain newlines)
 * @returns UTF-8 decoded text
 */
export function decodeBase64Utf8(base64: string): string {
  // Remove newline characters from base64 string
  const cleanBase64 = base64.replace(/\n/g, '');
  
  // Decode base64 to binary string
  const binaryString = atob(cleanBase64);
  
  // Convert binary string to Uint8Array
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  
  // Decode bytes to UTF-8 text
  const decoder = new TextDecoder('utf-8');
  return decoder.decode(bytes);
}
