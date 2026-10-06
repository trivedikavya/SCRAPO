/**
 * Vercel Serverless Function: GitHub OAuth code -> access token exchange.
 *
 * This is the ONLY part of Scrapo's "Sign in with GitHub" flow that runs on
 * a server instead of in the browser, and it exists purely because GitHub
 * requires a `client_secret` for this one call, and that secret must never
 * be shipped in client-side JS. Everything else (the actual repo/file
 * fetching, the authenticated user's profile lookup) is still called
 * directly from the browser with the resulting token, exactly like the
 * app's existing manual Personal Access Token flow.
 *
 * Required environment variables (set in the Vercel dashboard, never
 * committed):
 *   - VITE_GITHUB_CLIENT_ID   (same value exposed to the client bundle)
 *   - GITHUB_CLIENT_SECRET    (server-only, must NOT have a VITE_ prefix)
 *
 * See CONTRIBUTING.md for how to register your own GitHub OAuth App and
 * obtain these values.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node';

interface GithubTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const clientId = process.env.VITE_GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return res.status(500).json({
      error:
        'GitHub sign-in is not configured on this deployment. Set VITE_GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in your environment.',
    });
  }

  const code = typeof req.body?.code === 'string' ? req.body.code : undefined;
  if (!code) {
    return res.status(400).json({ error: 'Missing "code" in request body.' });
  }

  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    const data = (await response.json()) as GithubTokenResponse;

    if (!response.ok || data.error || !data.access_token) {
      return res.status(400).json({
        error: data.error_description || data.error || 'GitHub rejected the authorization code.',
      });
    }

    return res.status(200).json({ access_token: data.access_token });
  } catch {
    return res.status(502).json({ error: 'Could not reach GitHub to exchange the authorization code.' });
  }
}
