# 🗺️ Roadmap.md — Scrapo (RepoToTXT) Project Execution Plan

This document consolidates the project's planning notes into a single source of truth. Roadmap-style content was previously scattered across `README.md` ("🔮 Roadmap / Future Extensions"), `IMPLEMENTATION_DETAILS.md` ("Future Enhancements"), `TASK_24.1_COMPLETION_SUMMARY.md` ("Next Steps"), `QUICK_START_GUIDE.md` ("Optional Enhancements"), and `.kiro/specs/repo-to-txt/tasks.md` (unchecked test subtasks) — with overlaps and some outdated items (a few "future" ideas, like Framer Motion animations and the dark/light theme toggle, are already implemented in current `src/`).

**Current project status:** Early-stage, solo-developed, MVP-complete. The core feature — converting a public/private GitHub repo into a single AI-ready text/PDF bundle — works end-to-end, entirely client-side (no backend). The project has no automated tests, no CI, and no LICENSE file yet.

---

## Phase 1: Current Changes

Immediate, low-risk tasks doable right now without architectural changes.

### Bugs & correctness
- [x] **Branch handling**: `fetchFileTree()` (`src/lib/github.ts`) now falls back to the repository's actual default branch when the `HEAD` tree lookup 404s, and throws a clear "repository appears empty" message for repos with no commits, instead of a generic failure.
- [x] **No request timeout/abort**: Added a 20s/15s request timeout (tree fetch / per-file fetch) plus a user-facing **Cancel** button during conversion, wired through an `AbortController` in `App.tsx` down to `src/lib/github.ts`.
- [x] **Rate limit visibility**: `getLastRateLimitInfo()` in `src/lib/github.ts` tracks `X-RateLimit-*` headers; the UI now shows a warning banner when 5 or fewer requests remain.
- [x] **Error message clarity**: `buildGithubErrorMessage()` in `src/lib/github.ts` now distinguishes invalid/expired tokens (401), rate limiting vs. permission issues (403), and not-found/private-without-token (404).
- [x] **`build.log` committed to repo root**: Verified — it's a local build artifact only; `.gitignore`'s `*.log` rule already excludes it from git, it was never tracked. No change needed.

### Housekeeping
- [x] **Add a `LICENSE` file**: Added `LICENSE` (Apache License 2.0) and set `"license": "Apache-2.0"` in `package.json`.
- [x] **Fix stale docs**: README's "📂 Project Structure" section updated to reflect the full modularized `src/components/*` list and `ThemeContext`.
- [ ] **Consolidate historical `.md` files** *(recommended, not urgent)*: `BEFORE_AFTER_COMPARISON.md`, `UI_REDESIGN_SUMMARY.md`, `MODULAR_REDESIGN_PROGRESS.md`, `TASK_24.1_COMPLETION_SUMMARY.md`, `INTEGRATION_TEST_REPORT.md`, `COMPONENT_WIRING_DIAGRAM.md`, and `QUICK_START_GUIDE.md` are historical progress reports from earlier redesign iterations that now overlap heavily with this Roadmap and each other. Consider archiving them into a `docs/archive/` folder (or trimming/deleting once no longer useful) to keep the repo root clean — left untouched for now, purely a suggestion for later.

### Quick wins
- [x] Add a loading/empty-state message in `ResultsDashboard.tsx` for repos where every file gets filtered out (zero matching files), instead of a blank tree/preview.
- [ ] Add a favicon/meta description check for SEO (repo already has `favicon.svg`/`favicon2.svg` — confirm which is active in `index.html`; `favicon2.svg` currently appears unused).

---

## Phase 2: Future Changes

Near-term scalability and architectural improvements — bigger effort, not urgent, but should be planned for as the project grows.

### Testing & quality
- [ ] **Automated test suite**: `.kiro/specs/repo-to-txt/design.md` already designed a full testing strategy (Vitest + React Testing Library + MSW for API mocking + fast-check for property-based tests on `parseGithubUrl`/`shouldIncludeFile`) — it was never implemented. This is the single highest-leverage next step before inviting outside contributors.
- [ ] **CI pipeline**: Add `.github/workflows/ci.yml` to run `npm run lint`, `tsc -b`, `npm run build`, and (once added) tests on every push/PR. None exists today.

### Performance & architecture
- [ ] **Parallel file fetching**: Currently `App.tsx`'s `handleConvert` fetches file contents sequentially (for accurate progress reporting). Introduce a bounded-concurrency fetch pool (e.g., 5-10 parallel requests) to speed up large repos while still respecting GitHub rate limits.
- [ ] **Caching**: Cache tree/content responses (in-memory or `sessionStorage`, keyed by repo+ref+path) so re-converting the same repo/branch doesn't re-fetch unchanged files.
- [ ] **Branch/commit/tag selection**: Let users pick a specific branch, tag, or commit SHA instead of always using the default `HEAD`.
- [ ] **File-type inclusion/exclusion UI**: Expose the `SKIP_EXT`/`SKIP_DIRS` filtering rules (`src/lib/github.ts`) as a checklist users can toggle instead of hardcoded constants.
- [ ] **Syntax highlighting**: Use `react-syntax-highlighter` in `ResultsDashboard.tsx`'s per-file preview instead of plain monospace text.
- [ ] **Code-splitting / bundle size**: As more components/libraries are added (jsPDF, opentype.js, framer-motion), consider lazy-loading heavy export-only code (PDF generation) so the initial bundle stays lean.

### Distribution
- [ ] **NPM CLI package** (`npx scrapo`): Convert local folders directly from the terminal — previously listed in README's roadmap.
- [ ] **VS Code extension**: One-click bundle-to-clipboard from the editor sidebar — previously listed in README's roadmap.

---

## Phase 3: Open Source

### Steps to open-source this project (if you decide to)

1. **Pick a license** — this is the actual blocker today; the repo has none. Common choices for a dev-tool project like this: MIT, Apache-2.0, or GPL-3.0. (Not making the pick for you here — see the callout below.) Add a `LICENSE` file and a `license` field in `package.json`, and remove `"private": true`.
2. **Add contributor-facing docs**: `CONTRIBUTING.md` (how to run locally, coding style, PR process), `CODE_OF_CONDUCT.md` (optional but common), and issue/PR templates under `.github/`.
3. **Stabilize before publicizing**: at minimum, finish Phase 1 items and ideally have basic tests + CI (Phase 2) running so external PRs can be verified automatically instead of manually.
4. **Clean up repo history/branding artifacts**: informal commit messages (mixed English/Gujarati, e.g. "LetsGOOOO", "Perfactly Running Bro") are fine for a solo/private project but worth being aware of once public — history isn't usually worth rewriting, but future commits should be clearer.
5. **Add a CI status badge** and update README once CI exists.
6. **Set repo visibility to public**, add a clear GitHub description + topics (`react`, `github-api`, `llm-tools`, `developer-tools`, etc.).
7. **(Optional) Announce it** — dev.to/Reddit/X/Hacker News post, once the project feels stable and documented.

> **License note:** Whether or not you open-source right away, deciding on a license is worth doing now regardless — it clarifies what happens if someone finds/forks the repo before you're ready, or if you change your mind later. This roadmap intentionally doesn't recommend a specific license; that's a call best made based on how much reuse/modification you're comfortable allowing others to do.

### Should you open-source this project? (Pros & Cons)

This is genuinely your call — here's a neutral breakdown to help you weigh it, not a recommendation either way.

**Potential upsides:**
- **Portfolio/resume value** — a public repo with a working, polished tool demonstrates real shipped work.
- **Community contributions** — features listed in Phase 2 (CLI, VS Code extension, syntax highlighting) could be built by others instead of only you.
- **Feedback loop** — public issues/PRs can surface bugs or edge cases (e.g., in `shouldIncludeFile()` filtering) you wouldn't catch alone.
- **Learning** — reviewing external PRs and handling issues is a skill in itself.
- **Low incremental risk** — the app is 100% client-side with no backend secrets or infrastructure to protect; there's no server, database, or API key of yours embedded in the code (users bring their own GitHub PAT, kept in-memory only).

**Potential downsides:**
- **Maintenance burden** — as a solo dev, triaging issues/PRs takes ongoing time you may not want to commit to.
- **No tests yet** — public bug reports on an untested codebase can be more frequent and harder to verify/fix confidently until Phase 2's testing work is done.
- **Low-quality or spam PRs** — public repos, even small ones, occasionally attract low-effort contributions that still take time to review and close.
- **Exposure of informal history** — commit messages and now-superseded redesign docs (`BEFORE_AFTER_COMPARISON.md`, etc.) become permanently visible; not a functional problem, just a polish consideration.
- **No going back easily** — once starred/forked, taking a repo private again is possible but loses any community momentum gained.

**Questions worth answering before deciding:**
- Do you want external contributions, or is this primarily a personal/portfolio project?
- Are you OK spending time reviewing issues/PRs on an ongoing basis, even if infrequent?
- Would you rather finish Phase 1 (and ideally start Phase 2's testing/CI) *before* going public, so the first impression is solid?
- Is there a specific license's terms (e.g., requiring attribution, disallowing commercial forks) that matters to you?

There's no wrong answer — plenty of solo projects stay private indefinitely, and plenty benefit from going public early. This section exists so the decision is made deliberately rather than by default.
