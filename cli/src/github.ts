/**
 * GitHub API client for the Scrapo CLI - a trimmed-down port of the web
 * app's `src/lib/github.ts`. Deliberately duplicated here rather than
 * shared via a workspace package for now: this only uses Web-standard APIs
 * (`fetch`, `AbortController`, `atob`, `TextDecoder`) that are native in
 * Node.js 18+, so the logic ports over almost unchanged. If the CLI gains
 * real traction and the two copies drift, that's the point to extract a
 * shared package - not before.
 */

export interface RepoInfo {
  owner: string;
  repo: string;
}

export interface GithubFile {
  path: string;
  type: string;
  url: string;
  sha: string;
  size?: number;
}

interface FileContentResponse {
  content: string;
  encoding: string;
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
}

export interface GithubBranch {
  name: string;
}

export function parseGithubUrl(url: string): RepoInfo | null {
  const match = url.match(/github\.com\/([^/]+)\/([^/\s?#]+)/);
  if (!match) return null;
  const owner = match[1];
  const repo = match[2].replace(/\.git$/, '');
  return { owner, repo };
}

const TREE_TIMEOUT_MS = 20_000;
const FILE_TIMEOUT_MS = 15_000;

let lastRateLimitInfo: RateLimitInfo | null = null;

export function getLastRateLimitInfo(): RateLimitInfo | null {
  return lastRateLimitInfo;
}

function buildHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function updateRateLimitInfo(response: Response): void {
  const limit = response.headers.get('x-ratelimit-limit');
  const remaining = response.headers.get('x-ratelimit-remaining');
  const reset = response.headers.get('x-ratelimit-reset');
  if (limit !== null && remaining !== null && reset !== null) {
    lastRateLimitInfo = { limit: Number(limit), remaining: Number(remaining), reset: Number(reset) };
  }
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
  if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw new Error('The GitHub API took too long to respond. Please try again.', { cause: error });
    throw error;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export class GithubRateLimitError extends Error {}

function isRateLimitResponse(response: Response): boolean {
  return response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0';
}

function buildErrorMessage(response: Response, errorData: { message?: string }, hasToken: boolean): string {
  if (response.status === 401) return 'Invalid or expired GitHub token.';
  if (response.status === 403) {
    if (response.headers.get('x-ratelimit-remaining') === '0') {
      return hasToken
        ? 'GitHub API rate limit exceeded. Please try again later.'
        : 'GitHub API rate limit exceeded. Re-run with --token (or enter a token when prompted) for 5,000 requests/hour instead of 60.';
    }
    return 'Access forbidden. Your token may not have permission to read this repository.';
  }
  if (response.status === 404) {
    return hasToken
      ? 'Repository not found. Double-check the URL and that your token has access to it.'
      : 'Repository not found. If it is private, provide a Personal Access Token.';
  }
  return errorData.message || response.statusText || `Request failed with status ${response.status}.`;
}

export async function getRepoMeta(
  owner: string, repo: string, token?: string, signal?: AbortSignal
): Promise<{ defaultBranch: string; isEmpty: boolean } | null> {
  try {
    const response = await fetchWithTimeout(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers: buildHeaders(token) },
      TREE_TIMEOUT_MS,
      signal
    );
    if (!response.ok) return null;
    const data = (await response.json()) as { default_branch: string; size: number };
    return { defaultBranch: data.default_branch, isEmpty: data.size === 0 };
  } catch {
    return null;
  }
}

export async function fetchFileTree(
  owner: string, repo: string, token?: string, signal?: AbortSignal, ref: string = 'HEAD'
): Promise<GithubFile[]> {
  const headers = buildHeaders(token);
  const requestTree = (r: string) =>
    fetchWithTimeout(`https://api.github.com/repos/${owner}/${repo}/git/trees/${r}?recursive=1`, { headers }, TREE_TIMEOUT_MS, signal);

  let response = await requestTree(ref);

  if (!response.ok && response.status === 404) {
    const meta = await getRepoMeta(owner, repo, token, signal);
    if (meta?.isEmpty) throw new Error('This repository appears to be empty (no commits yet).');
    if (ref === 'HEAD' && meta?.defaultBranch) {
      response = await requestTree(meta.defaultBranch);
    } else if (ref !== 'HEAD') {
      throw new Error(`Branch "${ref}" was not found in this repository.`);
    }
  }

  updateRateLimitInfo(response);

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as { message?: string };
    const message = buildErrorMessage(response, errorData, !!token);
    throw isRateLimitResponse(response) ? new GithubRateLimitError(message) : new Error(message);
  }

  const data = (await response.json()) as { tree?: GithubFile[] };
  const tree: GithubFile[] = data.tree || [];
  return tree.filter(file => file.type === 'blob' && shouldIncludeFile(file));
}

export async function fetchBranches(owner: string, repo: string, token?: string, signal?: AbortSignal): Promise<GithubBranch[]> {
  const response = await fetchWithTimeout(
    `https://api.github.com/repos/${owner}/${repo}/branches?per_page=100`,
    { headers: buildHeaders(token) },
    TREE_TIMEOUT_MS,
    signal
  );
  updateRateLimitInfo(response);
  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as { message?: string };
    const message = buildErrorMessage(response, errorData, !!token);
    throw isRateLimitResponse(response) ? new GithubRateLimitError(message) : new Error(message);
  }
  const data = (await response.json()) as Array<{ name: string }>;
  return data.map(b => ({ name: b.name }));
}

// Same exclusion rules as the web app - keeps CLI and web output consistent.
const SKIP_EXT = /\.(png|jpg|jpeg|gif|ico|svg|webp|bmp|tiff|woff|woff2|ttf|eot|mp4|mp3|wav|avi|pdf|zip|gz|tar|7z|lock|min\.js|min\.css|pyc|class|o|exe|dll|so|joblib|pkl|pt|pth|h5|onnx|sqlite|sqlite3|db|parquet|bin|dat)$/i;
const SKIP_DIRS = [
  'node_modules', 'dist', 'build', '.git', 'coverage', '__pycache__', '.next',
  'out', '.cache', 'vendor', '.venv', 'venv', '.pytest_cache', '.mypy_cache', '.ruff_cache',
];

export function shouldIncludeFile(file: GithubFile): boolean {
  if (SKIP_EXT.test(file.path)) return false;
  return !file.path.split('/').some(segment => SKIP_DIRS.includes(segment));
}

export async function fetchFileContent(
  owner: string, repo: string, path: string, token?: string, signal?: AbortSignal
): Promise<string | null> {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  try {
    const response = await fetchWithTimeout(url, { headers: buildHeaders(token) }, FILE_TIMEOUT_MS, signal);
    if (!response.ok) return null;
    const data = (await response.json()) as FileContentResponse;
    if (!data.content) return null;
    return decodeBase64Utf8(data.content);
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}

export function decodeBase64Utf8(base64: string): string {
  const cleanBase64 = base64.replace(/\n/g, '');
  const binaryString = atob(cleanBase64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}
