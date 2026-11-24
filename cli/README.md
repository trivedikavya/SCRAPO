# scrapo

Convert any GitHub repository into a single AI-ready text file, right from your terminal. No install required — just `npx` it.

```bash
npx scrapo
```

You'll be asked for:
1. **A GitHub repository URL** (public or private)
2. **An optional Personal Access Token** — skip with Enter, or provide one to raise the GitHub API rate limit from 60 to 5,000 requests/hour (and to access private repos)
3. **Which branch** to convert (defaults to the repository's default branch)

Scrapo then fetches the repo, filters out binaries/lockfiles/build output/dependency folders automatically, and saves a single `{repo-name}.txt` file in your current directory — ready to paste into ChatGPT, Claude, Gemini, or any other LLM.

## Why

Premium AI models offer a "paste a GitHub URL, get the whole codebase as context" feature — usually locked behind a paid tier. Scrapo replicates that for free, both as a [web app](https://scrapogithubtool.vercel.app/) and now as this CLI for terminal-first workflows (CI pipelines, scripts, or just preferring not to open a browser).

## What gets filtered out automatically

- Dependency folders: `node_modules`, `vendor`, `.venv`, `venv`
- Build/cache output: `dist`, `build`, `.next`, `out`, `.cache`, `__pycache__`, `.pytest_cache`, `.mypy_cache`, `.ruff_cache`
- Binary/media files: images, fonts, audio/video, archives
- ML/data files: `.joblib`, `.pkl`, `.pt`, `.onnx`, `.sqlite`, `.parquet`, etc.
- Lockfiles and minified files: `package-lock.json`, `yarn.lock`, `.min.js`, `.min.css`

Same filtering rules as the [Scrapo web app](https://github.com/trivedikavya/Repotext), so output is consistent between both.

## Requirements

Node.js 18 or higher.

## License

Apache-2.0
