/**
 * GitHub OAuth ("Sign in with GitHub") client-side helper.
 *
 * Scope requested: none. An OAuth token with no scope only grants access to
 * public information, but it still raises the GitHub API rate limit for the
 * signed-in user from 60 req/hour (anonymous) to 5,000 req/hour - the same
 * boost a manually-pasted Personal Access Token gives, without requiring the
 * user to create one by hand. It cannot read private repositories; use the
 * "Private Repository" + Personal Access Token option for that.
 *
 * Why this talks to a serverless function instead of GitHub directly:
 * GitHub's `/login/oauth/access_token` endpoint requires a `client_secret`
 * to exchange an authorization `code` for an access token, and that
 * endpoint does not support CORS from browsers. A `client_secret` can never
 * be safely embedded in client-side code (anyone could read it from the
 * shipped JS bundle). So the one-time code -> token exchange is delegated
 * to `/api/github-oauth-token`, a minimal serverless function that holds
 * the secret server-side. Every other request in this app (reading repo
 * trees, file contents, the user's own profile) still goes straight from
 * the browser to api.github.com, exactly like the existing manual-token
 * flow - only this one exchange step needs a backend at all.
 */

const CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID;

const STATE_STORAGE_KEY = 'scrapo_oauth_state';
const TOKEN_STORAGE_KEY = 'scrapo_gh_token';
const USER_STORAGE_KEY = 'scrapo_gh_user';

export interface GithubAuthUser {
  login: string;
  avatarUrl: string;
}

export interface GithubAuthSession {
  token: string;
  user: GithubAuthUser;
}

function getRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

/** Whether a GitHub OAuth Client ID has been configured for this deployment. */
export function isGithubAuthConfigured(): boolean {
  return !!CLIENT_ID;
}

/**
 * Redirects the browser to GitHub's OAuth consent screen. No `scope` is
 * requested, so the app only ever gets read access to public data - just
 * enough to raise the API rate limit.
 */
export function startGithubLogin(): void {
  if (!CLIENT_ID) {
    throw new Error(
      'GitHub sign-in is not configured for this deployment (missing VITE_GITHUB_CLIENT_ID). See CONTRIBUTING.md to set up your own OAuth App.'
    );
  }
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_STORAGE_KEY, state);

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: getRedirectUri(),
    state,
  });
  window.location.href = `https://github.com/login/oauth/authorize?${params.toString()}`;
}

/**
 * Checks the current URL for a GitHub OAuth callback (`?code=&state=`). If
 * present and `state` matches what was stored before redirecting, exchanges
 * the code for an access token via the serverless endpoint, fetches the
 * authenticated user's public profile, persists both to `sessionStorage`,
 * and strips the OAuth query params from the URL.
 *
 * Safe to call unconditionally on app mount - resolves to `null` if there's
 * no `code` in the current URL.
 */
export async function completeGithubLoginFromUrl(): Promise<GithubAuthSession | null> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  if (!code) return null;

  const expectedState = sessionStorage.getItem(STATE_STORAGE_KEY);
  sessionStorage.removeItem(STATE_STORAGE_KEY);

  // Always strip the OAuth params from the URL, even on failure, so a page
  // refresh doesn't try to redeem the same (now-consumed) code again.
  const cleanUrl = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
  window.history.replaceState({}, document.title, cleanUrl);

  if (!state || state !== expectedState) {
    throw new Error('GitHub sign-in failed: state mismatch. Please try signing in again.');
  }

  const response = await fetch('/api/github-oauth-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}) as { error?: string });
    throw new Error(data.error || 'GitHub sign-in failed while exchanging the authorization code.');
  }

  const data: { access_token?: string } = await response.json();
  if (!data.access_token) {
    throw new Error('GitHub sign-in failed: no access token returned.');
  }

  const user = await fetchAuthenticatedUser(data.access_token);
  persistSession(data.access_token, user);
  return { token: data.access_token, user };
}

/** Fetches the public profile of the user a token belongs to. */
async function fetchAuthenticatedUser(token: string): Promise<GithubAuthUser> {
  const response = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
    },
  });
  if (!response.ok) {
    throw new Error('Signed in, but could not load your GitHub profile.');
  }
  const data = await response.json();
  return { login: data.login, avatarUrl: data.avatar_url };
}

function persistSession(token: string, user: GithubAuthUser): void {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

/**
 * Restores a previously-established GitHub sign-in from `sessionStorage`
 * (e.g. after a page reload within the same browser tab session). The
 * token never leaves the browser except to call api.github.com directly.
 */
export function restoreGithubSession(): GithubAuthSession | null {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  const rawUser = sessionStorage.getItem(USER_STORAGE_KEY);
  if (!token || !rawUser) return null;
  try {
    return { token, user: JSON.parse(rawUser) as GithubAuthUser };
  } catch {
    return null;
  }
}

/** Clears the current GitHub sign-in session. */
export function logoutGithub(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}
