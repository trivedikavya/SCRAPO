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

/**
 * GitHub API rate limit snapshot, parsed from response headers.
 */
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  /** Unix timestamp (seconds) when the limit resets */
  reset: number;
}

/**
 * A single branch entry from the GitHub Branches API.
 */
export interface GithubBranch {
  name: string;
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
  const match = url.match(/github\.com\/([^/]+)\/([^/\s?#]+)/);
  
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
// Shared request helpers
// ============================================================================

/** Default timeout for the (single) file-tree request. */
const TREE_TIMEOUT_MS = 20_000;
/** Default timeout for individual per-file content requests. */
const FILE_TIMEOUT_MS = 15_000;

/** Module-level snapshot of the most recently observed rate limit state. */
let lastRateLimitInfo: RateLimitInfo | null = null;

/**
 * Returns the most recent GitHub API rate limit info seen by this client,
 * if any request has completed yet. Useful for surfacing "running low on
 * requests" warnings in the UI.
 */
export function getLastRateLimitInfo(): RateLimitInfo | null {
  return lastRateLimitInfo;
}

/** Module-level flag: was the most recent `fetchFileTree` call's response truncated by GitHub? */
let lastTreeTruncated = false;

/**
 * Whether the most recent `fetchFileTree` call returned a truncated file
 * list (GitHub does this for extremely large repos - 100,000+ entries, or
 * a tree payload over ~7MB - instead of erroring). Lets the UI warn that
 * the conversion may be missing files, rather than silently appearing
 * complete.
 */
export function wasTreeTruncated(): boolean {
  return lastTreeTruncated;
}

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept': 'application/vnd.github+json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function updateRateLimitInfo(response: Response): void {
  const limit = response.headers.get('x-ratelimit-limit');
  const remaining = response.headers.get('x-ratelimit-remaining');
  const reset = response.headers.get('x-ratelimit-reset');
  if (limit !== null && remaining !== null && reset !== null) {
    lastRateLimitInfo = {
      limit: Number(limit),
      remaining: Number(remaining),
      reset: Number(reset),
    };
  }
}

/**
 * Wraps `fetch` with a request timeout, without relying on newer
 * `AbortSignal.any`/`AbortSignal.timeout` APIs (broader browser support).
 * Also respects an optional externally-provided signal (e.g. a user
 * clicking "Cancel"), which is propagated as a distinct AbortError so
 * callers can tell a user cancellation apart from a timeout.
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  if (externalSignal?.aborted) {
    throw new DOMException('The operation was aborted.', 'AbortError');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (timedOut) {
      throw new Error('The GitHub API took too long to respond. Please try again.', { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Thrown specifically when a GitHub API response indicates the rate limit
 * has been fully exhausted (403 with `x-ratelimit-remaining: 0`), as
 * distinct from other failures (invalid token, repo not found, etc.). Lets
 * the UI reliably show a "Sign in with GitHub" call-to-action exactly when
 * it's actually relevant, instead of guessing based on error message text.
 */
export class GithubRateLimitError extends Error {}

/** Whether a response represents a fully-exhausted rate limit (403, 0 remaining). */
function isRateLimitResponse(response: Response): boolean {
  return response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0';
}

/**
 * Builds a human-readable error message for a failed GitHub API response,
 * distinguishing invalid/expired tokens, rate limiting, and missing repos
 * instead of surfacing a generic failure.
 */
function buildGithubErrorMessage(
  response: Response,
  errorData: { message?: string },
  hasToken: boolean
): string {
  const status = response.status;

  if (status === 401) {
    return 'Invalid or expired GitHub token. Please check your Personal Access Token and try again.';
  }

  if (status === 403) {
    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0') {
      // Deliberately no exact request counts or reset timestamps here - just
      // the plain fact plus the fix. The reactive "Sign in with GitHub"
      // button (shown by the UI layer via GithubRateLimitError) covers the
      // call to action; this text stays short and number-free.
      return hasToken
        ? 'GitHub API rate limit exceeded. Please try again later.'
        : 'GitHub API rate limit exceeded. Sign in with GitHub for more requests.';
    }
    return 'Access forbidden. Your token may not have permission to read this repository.';
  }

  if (status === 404) {
    return hasToken
      ? 'Repository not found. Double-check the URL and that your token has access to it.'
      : 'Repository not found. If it is private, enable "Private Repository" and provide a Personal Access Token.';
  }

  return errorData.message || response.statusText || `Request failed with status ${response.status}.`;
}

// ============================================================================
// File Tree Retrieval
// ============================================================================

/**
 * Looks up a repository's default branch, whether it has any commits yet,
 * and its approximate size. Used as a fallback when the `HEAD` ref fails to
 * resolve a tree (e.g. for edge cases around empty or newly created
 * repositories), to pre-select the default branch in the branch-picker
 * dropdown, and to surface a pre-flight "this is a large repo" warning
 * before conversion even starts.
 */
export async function getRepoMeta(
  owner: string,
  repo: string,
  token?: string,
  signal?: AbortSignal
): Promise<{ defaultBranch: string; isEmpty: boolean; sizeKb: number } | null> {
  try {
    const response = await fetchWithTimeout(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers: buildHeaders(token) },
      TREE_TIMEOUT_MS,
      signal
    );
    if (!response.ok) return null;
    const data = await response.json();
    // Note: GitHub's `size` field here is the whole repo's on-disk size in
    // KB (including git history/objects), not just the files that would
    // actually end up in the conversion - treat it as an approximation for
    // the pre-flight warning, not an exact predictor of output size.
    return { defaultBranch: data.default_branch, isEmpty: data.size === 0, sizeKb: data.size ?? 0 };
  } catch {
    return null;
  }
}

/**
 * Fetches the complete file tree for a GitHub repository
 * 
 * Uses the GitHub Trees API with recursive=1 to get all files in a single call.
 * Automatically filters out non-file entries and applies file exclusion rules.
 * If no specific `ref` is requested (i.e. the default `HEAD`) and it fails to
 * resolve (e.g. unusual default branch setups), falls back to looking up and
 * retrying with the repo's actual default branch, and gives a clear message
 * for genuinely empty repositories. If the caller explicitly requested a
 * specific branch/tag/SHA via `ref` and it doesn't resolve, that fallback is
 * skipped in favor of a clear "branch not found" error instead of silently
 * substituting a different branch than the one requested.
 * 
 * @param owner - Repository owner (username or organization)
 * @param repo - Repository name
 * @param token - Optional GitHub Personal Access Token for private repos
 * @param signal - Optional AbortSignal to support user-initiated cancellation
 * @param ref - Branch, tag, or commit SHA to read from. Defaults to `'HEAD'`
 *   (the repository's default branch).
 * @returns Promise resolving to array of filtered file entries
 * @throws Error if API request fails
 */
export async function fetchFileTree(
  owner: string,
  repo: string,
  token?: string,
  signal?: AbortSignal,
  ref: string = 'HEAD'
): Promise<GithubFile[]> {
  const headers = buildHeaders(token);

  const requestTree = (r: string) =>
    fetchWithTimeout(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${r}?recursive=1`,
      { headers },
      TREE_TIMEOUT_MS,
      signal
    );

  let response = await requestTree(ref);

  if (!response.ok && response.status === 404) {
    const meta = await getRepoMeta(owner, repo, token, signal);
    if (meta?.isEmpty) {
      throw new Error('This repository appears to be empty (no commits yet), so there is nothing to convert.');
    }
    if (ref === 'HEAD' && meta?.defaultBranch) {
      // Only HEAD gets the "try the actual default branch" fallback - an
      // explicitly user-chosen ref that 404s should surface as a clear
      // error below instead of silently substituting a different branch.
      response = await requestTree(meta.defaultBranch);
    } else if (ref !== 'HEAD') {
      throw new Error(`Branch "${ref}" was not found in this repository.`);
    }
  }

  updateRateLimitInfo(response);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = buildGithubErrorMessage(response, errorData, !!token);
    throw isRateLimitResponse(response) ? new GithubRateLimitError(message) : new Error(message);
  }

  const data = await response.json();
  const tree: GithubFile[] = data.tree || [];
  // GitHub truncates the tree response for extremely large repos (100,000+
  // entries, or a tree payload over ~7MB) and sets `truncated: true` instead
  // of erroring - tracked here so the UI can warn that the file list may be
  // incomplete, rather than silently returning a partial result.
  lastTreeTruncated = !!data.truncated;

  // Filter to include only blob (file) entries and apply exclusion rules
  return tree.filter(file => {
    if (file.type !== 'blob') return false;
    return shouldIncludeFile(file);
  });
}

// ============================================================================
// Branch Listing
// ============================================================================

/**
 * Fetches up to 100 branches for a repository, used to populate the
 * branch-picker dropdown. Repositories with more than 100 branches will only
 * show the first page - acceptable for v1 since the vast majority of repos
 * have far fewer branches than that.
 * 
 * @param owner - Repository owner
 * @param repo - Repository name
 * @param token - Optional GitHub Personal Access Token
 * @param signal - Optional AbortSignal
 * @returns Promise resolving to an array of branch names
 */
export async function fetchBranches(
  owner: string,
  repo: string,
  token?: string,
  signal?: AbortSignal
): Promise<GithubBranch[]> {
  const response = await fetchWithTimeout(
    `https://api.github.com/repos/${owner}/${repo}/branches?per_page=100`,
    { headers: buildHeaders(token) },
    TREE_TIMEOUT_MS,
    signal
  );

  updateRateLimitInfo(response);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = buildGithubErrorMessage(response, errorData, !!token);
    throw isRateLimitResponse(response) ? new GithubRateLimitError(message) : new Error(message);
  }

  const data = (await response.json()) as Array<{ name: string }>;
  return data.map(b => ({ name: b.name }));
}

// ============================================================================
// File Filtering Logic
// ============================================================================

/**
 * Binary file extensions to exclude. Includes common image/font/media/
 * archive formats, lockfiles, minified/compiled output, plus ML model
 * weights and database/data files that are common in data-science repos
 * (.joblib, .pkl, .pt, .pth, .h5, .onnx, .sqlite, .db, .parquet) - these
 * are large, binary, and useless as LLM context just like images are.
 */
const SKIP_EXT = /\.(png|jpg|jpeg|gif|ico|svg|webp|bmp|tiff|woff|woff2|ttf|eot|mp4|mp3|wav|avi|pdf|zip|gz|tar|7z|lock|min\.js|min\.css|pyc|class|o|exe|dll|so|joblib|pkl|pt|pth|h5|onnx|sqlite|sqlite3|db|parquet|bin|dat)$/i;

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
  'vendor',
  '.venv',
  'venv',
  '.pytest_cache',
  '.mypy_cache',
  '.ruff_cache',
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
 * Uses the GitHub Contents API to retrieve file content. For files 1MB or
 * smaller, GitHub inlines base64-encoded content directly in the response,
 * which is decoded to UTF-8 text here. For files between 1MB-100MB, GitHub
 * does NOT inline the content (the `content` field comes back empty) - in
 * that case, this falls back to fetching the file's `download_url` directly
 * (a raw.githubusercontent.com CDN link that's also included in the same
 * response), instead of silently treating the file as unreadable. Files
 * over 100MB aren't supported by this API at all and will still return
 * `null`, same as before.
 * 
 * Individual file failures (404, timeout, decode errors) are swallowed and
 * return `null` so a single bad file doesn't abort the whole conversion.
 * A user-initiated cancellation (via `signal`), however, is re-thrown so the
 * caller can stop the overall conversion loop immediately.
 * 
 * @param owner - Repository owner
 * @param repo - Repository name
 * @param path - File path relative to repository root
 * @param token - Optional GitHub Personal Access Token
 * @param signal - Optional AbortSignal to support user-initiated cancellation
 * @returns Promise resolving to UTF-8 decoded file content, or null if fetch fails
 */
export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  token?: string,
  signal?: AbortSignal
): Promise<string | null> {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const headers = buildHeaders(token);
  
  try {
    const response = await fetchWithTimeout(url, { headers }, FILE_TIMEOUT_MS, signal);
    
    if (!response.ok) {
      return null;
    }
    
    const data: FileContentResponse = await response.json();
    
    if (data.content) {
      // Decode base64 content to UTF-8 text
      return decodeBase64Utf8(data.content);
    }

    // Content is empty but the request succeeded: this is GitHub's behavior
    // for files between 1MB-100MB (see docstring above). Fall back to the
    // raw download_url instead of dropping the file entirely.
    if (data.download_url) {
      const rawResponse = await fetchWithTimeout(
        data.download_url,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
        FILE_TIMEOUT_MS,
        signal
      );
      // This request goes to raw.githubusercontent.com, not api.github.com,
      // so it doesn't consume/report the api.github.com rate limit.
      if (!rawResponse.ok) return null;
      return await rawResponse.text();
    }

    return null;
  } catch (error) {
    if (signal?.aborted) {
      // Propagate user-initiated cancellation so the conversion loop stops.
      throw error;
    }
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
