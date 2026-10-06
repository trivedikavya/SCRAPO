# Contributing to Scrapo

Thanks for your interest in contributing! This is a small, 100%-client-side
React + Vite app (plus one optional serverless function for GitHub sign-in),
so getting set up locally is quick.

## Prerequisites

- Node.js v18 or higher
- npm

## Local setup

```bash
git clone https://github.com/<your-fork>/Repotext.git
cd Repotext
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). At this point the app
works fully for public repos and for private repos via a manually-pasted
GitHub Personal Access Token — no further configuration needed.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run lint` | Run ESLint |
| `npm run build` | Typecheck (`tsc -b`) and build for production |
| `npm run preview` | Preview the production build locally |

Please make sure `npm run lint` and `npm run build` both pass before opening
a pull request — CI runs the same checks on every PR.

## Optional: setting up "Sign in with GitHub" locally

The app has one optional feature — a "Sign in with GitHub" button that raises
the anonymous GitHub API rate limit (60 requests/hour) to 5,000/hour for the
signed-in user, without them needing to manually create a Personal Access
Token. **This is entirely optional** — the app works fine without it, and
contributors don't need to set this up unless they're specifically working
on the auth flow.

If you do want to test it locally:

### 1. Register your own GitHub OAuth App

1. Go to [github.com/settings/developers](https://github.com/settings/developers) → **OAuth Apps** → **New OAuth App**.
2. Fill in:
   - **Application name**: anything, e.g. `Scrapo (local dev)`
   - **Homepage URL**: `http://localhost:5173`
   - **Authorization callback URL**: `http://localhost:5173`
3. Click **Register application**, then **Generate a new client secret**.
4. Copy the **Client ID** and the **Client Secret** you just generated.

> Note: GitHub OAuth Apps only support one callback URL per app. If you
> later deploy to Vercel, either register a second OAuth App for production
> or update the callback URL when switching between environments.

### 2. Set environment variables

Copy the example file and fill in the values from step 1:

```bash
cp .env.example .env.local
```

```
VITE_GITHUB_CLIENT_ID=your_client_id_here
GITHUB_CLIENT_SECRET=your_client_secret_here
```

`.env.local` is git-ignored — never commit real values.

### 3. Run the serverless function locally

The OAuth code→token exchange happens in `api/github-oauth-token.ts`, a
Vercel serverless function. `npm run dev` (plain Vite) does **not** run
this function, so the "Sign in with GitHub" button will fail locally unless
you use the Vercel CLI instead:

```bash
npm i -g vercel
vercel dev
```

`vercel dev` serves both the Vite frontend and the `/api` function together,
reading `.env.local` automatically.

### 4. Deploying your own instance

On [vercel.com](https://vercel.com), import your fork and add the same two
environment variables (`VITE_GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`) in
**Project Settings → Environment Variables**, using your production domain
as the OAuth App's callback URL instead of `localhost`.

## Why no scope is requested

The GitHub OAuth App requests **no scopes** — it only reads public
information, same as an anonymous request, just at the higher authenticated
rate limit. It cannot read private repositories. For private repos, use the
existing "Private Repository" toggle with a manually-created Personal
Access Token instead.

## Pull requests

- Keep PRs focused — one feature/fix per PR is easier to review.
- Run `npm run lint` and `npm run build` before submitting.
- Describe what changed and why in the PR description.

## Reporting bugs / suggesting features

Please open a GitHub Issue with as much detail as possible (repo URL that
triggered the bug, if applicable, browser/OS, and steps to reproduce).
