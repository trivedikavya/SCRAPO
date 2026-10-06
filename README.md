#  Scrapo (RepoToTXT)

[![CI](https://github.com/trivedikavya/Repotext/actions/workflows/ci.yml/badge.svg)](https://github.com/trivedikavya/Repotext/actions/workflows/ci.yml)
[![Vite](https://img.shields.io/badge/Vite-8.0-blueviolet?style=flat-square&logo=vite)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind--CSS-3.4-38B2AC?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)

**Scrapo**  is a premium, developer-focused web application designed to instantly convert any GitHub repository into a single, structured, AI-ready text bundle. By preparing codebases for Large Language Models (LLMs) like Claude, GPT-4, and Gemini, it helps developers bypass token overhead while retaining maximum context.

---

##  Motivation / Why I Built This

Premium AI models like Claude and Gemini offer a feature I had come to rely on heavily: paste a GitHub repository link, and the model ingests and analyzes the *entire* codebase for you — no manual copy-pasting of files, no missing context. Over time, this became a core part of how I worked with LLMs on real projects.

The problem is that this feature is usually locked behind Pro or Premium subscription tiers. I kept worrying that a workflow I depended on so much would always require a paid plan, with no guarantee it would stay affordable or even available in the free tier going forward.

So I decided to build it myself. Scrapo replicates that exact capability — take any public (or private, with a token) GitHub repository, recursively pull its files, filter out the noise (binaries, lockfiles, build artifacts), and bundle everything into a single, clean, AI-ready text file — so anyone can get that same "drop a repo link in" experience with any LLM, for free, without depending on which pricing tier they're on.

---

##  Preview & Design Aesthetics
Scrapo has been crafted with a premium developer SaaS layout inspired by modern tools like Vercel, Linear, and GitHub:
- **Atmospheric Dark Theme**: Seamless `#0A0A0F` dark layout with custom grid animations and pulsed glow orbs.
- **Glassmorphism Panels**: UI cards built with frosted glass effects and crisp border micro-borders.
- **Responsive Layout**: Tailored desktop split-screen interface displaying real-time conversions, collapsing down into a single-column layout for tablets and mobile devices.

---

##  Key Features

-  **Recursive Repository Parsing**: Auto-parses full directory structures recursively via the GitHub Trees API.
-  **Smart Filtering Engine**: Instantly filters out binary files (images, audio, video), lockfiles, packages, and build dependencies to maximize token efficiency.
-  **Private Repository Mode**: Simple security toggle with option to pass a GitHub Personal Access Token (PAT) for authenticated tree scans.
-  **Sign in with GitHub** *(optional)*: Raises the GitHub API rate limit from 60 → 5,000 requests/hour for public repos without manually creating a token. See [CONTRIBUTING.md](./CONTRIBUTING.md#optional-setting-up-sign-in-with-github-locally) to set this up for your own deployment.
-  **Real-time Pipeline Visualization**: Dynamic conversion indicator showing filenames and percentage completion step-by-step.
-  **Multi-format Exports**: Single-click downloads for raw `.txt` or monospace formatted `.pdf` copies.
-  **Integrated Code Preview**: Inspect the aggregated structure directly from the browser in a monospace preview.

---

##  Tech Stack

- **Framework**: [React 19](./src/App.tsx) & [Vite](./vite.config.ts)
- **Language**: TypeScript (Strict Typings)
- **Styling**: [Tailwind CSS](./tailwind.config.js) & Custom Glassmorphic [CSS Utilities](./src/index.css)
- **Animations**: Framer Motion
- **Icons**: Lucide React
- **Exporting**: jsPDF (PDF document generation)

---

##  Architectural Workflow

Here is how Scrapo processes and structures your repository:

```mermaid
graph TD
    A[User GitHub URL] --> B[URL Parser]
    B -->|Extracts owner & repository name| C[GitHub Trees API Request]
    C -->|Fetch Recursive Git Tree| D[Smart Filtering Engine]
    D -->|Exclude Binaries / Dependencies / Locks| E[Filtered File List]
    E -->|Sequential fetchFileContent| F[Content Aggregator & Indenter]
    F -->|Compile Output Text| G[Results Dashboard]
    G -->|Plain Text Export| H[.txt Download]
    G -->|Monospace Courier Export| I[.pdf Download]
```

---

##  Getting Started

###  Prerequisites
Make sure you have Node.js (v18 or higher) and npm installed.

###  Running Locally
1. Clone the repository and navigate to the project directory:
   ```bash
   git clone <your-repo-url>
   cd Repotext
   ```
2. Install the workspace dependencies:
   ```bash
   npm install
   ```
3. Boot up the Vite local development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:5173](http://localhost:5173) in your browser.

At this point the app is fully functional for public repos (anonymous, 60 requests/hour) and private repos (via a manually-pasted Personal Access Token). The "Sign in with GitHub" button is optional and requires a bit more setup — see [CONTRIBUTING.md](./CONTRIBUTING.md#optional-setting-up-sign-in-with-github-locally).

###  Building for Production
To generate static production-ready bundles:
```bash
npm run build
```
The output files will be built inside the `/dist` directory, ready to deploy to any static host (Netlify, GitHub Pages, Cloudflare Pages, etc.).

> **Note:** The optional "Sign in with GitHub" feature additionally requires a serverless function (`api/github-oauth-token.ts`) to securely exchange the OAuth code for a token. This repo is set up for **Vercel**, which auto-detects the `/api` folder. Purely static hosts (e.g. GitHub Pages) can still serve the rest of the app fine — the sign-in button just won't work there, and users can keep using the manual Personal Access Token option instead.

---

##  Project Structure

- [`/src/App.tsx`](./src/App.tsx): App root, core conversion state (`url`, `token`, `status`, progress, cancellation), and view switching between the landing page and `ResultsDashboard`.
- [`/src/lib/github.ts`](./src/lib/github.ts): GitHub API client — URL parsing, recursive tree-fetch (with default-branch fallback), per-file content retrieval, request timeouts/cancellation, rate-limit tracking, and file exclusion rules.
- [`/src/contexts/ThemeContext.tsx`](./src/contexts/ThemeContext.tsx): Dark/light theme provider consumed throughout the UI.
- [`/src/components/`](./src/components/): UI components — `ConversionInput` (URL/token form, progress, cancel), `ResultsDashboard` (file tree, preview, exports), `HeroParticleOrb`, `SpotlightFeatureGrid`, `AnimatedBackground`, `Navbar`, `Footer`, `TextRepel`, `VelocityMarquee`, `Signature`.
- [`/src/index.css`](./src/index.css) / [`/src/App.css`](./src/App.css): Design system configuration, animations, custom glassmorphism styles.
- [`/index.html`](./index.html): HTML entry document.

> See [Roadmap.md](./Roadmap.md) for planned architectural changes to this structure.

---

##  Smart Filtering Rules

By default, the client excludes standard build, binary, lock, and configuration formats to avoid context bloat:

| Category | Exclusions |
| :--- | :--- |
| **Dependency Folders** | `node_modules`, `vendor` |
| **Build & Cache** | `dist`, `build`, `.next`, `out`, `coverage`, `.cache`, `__pycache__` |
| **Version Control** | `.git` |
| **Binary Formats** | Images (`.png`, `.jpg`, `.gif`, `.ico`, `.webp`, `.svg`), Audio/Video (`.mp4`, `.mp3`), Archives (`.zip`, `.tar.gz`, `.7z`) |
| **Lock & Minified Files** | `package-lock.json`, `yarn.lock`, `.min.js`, `.min.css` |
| **System Binaries** | `.exe`, `.dll`, `.so`, `.class`, `.pyc`, `.o` |

> [!NOTE]
> File filtering rules can be customized or extended in the [`shouldIncludeFile()`](./src/lib/github.ts#L169) function inside [`src/lib/github.ts`](./src/lib/github.ts).

---

##  Roadmap / Future Extensions

The full, up-to-date project plan — current fixes, upcoming architectural work, and the open-source decision — now lives in **[Roadmap.md](./Roadmap.md)**. Highlights of what's planned:

- [ ] **NPM CLI Package**: Create `scrapo` as a global npm CLI command to dump local files directly from the command line.
- [ ] **VS Code Extension**: Access Scrapo with one-click from the editor sidebar to bundle folders directly into the clipboard.
- [ ] **Custom Extension Checklist**: Allow users to toggle specific file types to fetch/ignore inside the UI settings dashboard.
- [ ] **Syntax Highlighting**: Implement rendering previews utilizing `react-syntax-highlighter` inside the Results panel.

See [Roadmap.md](./Roadmap.md) for the complete Phase 1 (current changes), Phase 2 (future/scalability), and Phase 3 (open-source plan + pros/cons) breakdown.

---

##  Contribution & Feedback

If you have recommendations or want to suggest new filters, feel free to submit a pull request!
For bugs or ideas, please create an Issue. Enjoy your developer-first repository text-scrapper! 
