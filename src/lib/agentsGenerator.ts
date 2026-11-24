/**
 * Deterministic AGENTS.md generator - zero LLM calls, zero API cost.
 *
 * Everything here runs against data Scrapo has already fetched for the
 * conversion (the combined output text), using plain parsing/regex/JSON
 * heuristics instead of asking an AI to "understand" the repo. This is
 * intentionally approximate rather than perfect - it's meant to give AI
 * coding agents (Cursor, Claude Code, GitHub Copilot, Codex) a fast,
 * free orientation brief, not a definitive architectural analysis.
 */
import { parseFilePaths, buildTree, extractFileContent, findFileByName, type TreeNode } from './outputParser';

// ============================================================================
// Stack detection
// ============================================================================

const NODE_DEPENDENCY_LABELS: Record<string, string> = {
  react: 'React',
  'react-dom': 'React DOM',
  next: 'Next.js',
  vue: 'Vue.js',
  nuxt: 'Nuxt.js',
  '@angular/core': 'Angular',
  svelte: 'Svelte',
  express: 'Express.js',
  fastify: 'Fastify',
  '@nestjs/core': 'NestJS',
  vite: 'Vite',
  webpack: 'Webpack',
  tailwindcss: 'Tailwind CSS',
  typescript: 'TypeScript',
  prisma: 'Prisma (ORM, dev CLI)',
  '@prisma/client': 'Prisma Client',
  mongoose: 'Mongoose (MongoDB ODM)',
  sequelize: 'Sequelize (ORM)',
  'drizzle-orm': 'Drizzle ORM',
  graphql: 'GraphQL',
  'framer-motion': 'Framer Motion',
  redux: 'Redux',
  '@reduxjs/toolkit': 'Redux Toolkit',
  zustand: 'Zustand',
  jest: 'Jest (testing)',
  vitest: 'Vitest (testing)',
  '@testing-library/react': 'React Testing Library',
  eslint: 'ESLint',
  axios: 'Axios',
  '@supabase/supabase-js': 'Supabase',
  firebase: 'Firebase',
};

const PYTHON_DEPENDENCY_LABELS: Record<string, string> = {
  fastapi: 'FastAPI',
  flask: 'Flask',
  django: 'Django',
  sqlalchemy: 'SQLAlchemy',
  pydantic: 'Pydantic',
  numpy: 'NumPy',
  pandas: 'pandas',
  pytest: 'pytest',
  uvicorn: 'Uvicorn',
  celery: 'Celery',
  requests: 'requests',
  'scikit-learn': 'scikit-learn',
  torch: 'PyTorch',
  tensorflow: 'TensorFlow',
};

interface NodeStackInfo {
  stack: string[];
  commands: string[];
}

function detectNodeStack(pkgJsonContent: string): NodeStackInfo {
  const stack: string[] = [];
  const commands: string[] = [];
  try {
    const pkg = JSON.parse(pkgJsonContent);
    const deps: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [name, label] of Object.entries(NODE_DEPENDENCY_LABELS)) {
      if (deps[name] && !stack.includes(label)) stack.push(label);
    }
    if (pkg.scripts && typeof pkg.scripts === 'object') {
      for (const [name, cmd] of Object.entries(pkg.scripts)) {
        commands.push(`\`npm run ${name}\` — ${cmd}`);
      }
    }
  } catch {
    // Malformed/unparseable package.json - skip silently, this is best-effort.
  }
  return { stack, commands };
}

function detectPythonStack(requirementsContent: string | null, pyprojectContent: string | null): string[] {
  const stack: string[] = [];
  const names = new Set<string>();

  if (requirementsContent) {
    for (const line of requirementsContent.split('\n')) {
      const trimmed = line.trim().toLowerCase();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = trimmed.match(/^([a-z0-9_.-]+)/);
      if (match) names.add(match[1]);
    }
  }

  if (pyprojectContent) {
    // Heuristic: pull any quoted package-name-looking tokens out of
    // dependency-ish sections. Not a real TOML parser - good enough for
    // detecting well-known framework names.
    const matches = pyprojectContent.matchAll(/["']([a-zA-Z0-9_.-]+)["']\s*[=:]/g);
    for (const m of matches) names.add(m[1].toLowerCase());
  }

  for (const [name, label] of Object.entries(PYTHON_DEPENDENCY_LABELS)) {
    if (names.has(name) && !stack.includes(label)) stack.push(label);
  }
  return stack;
}

// ============================================================================
// Run / build / test commands
// ============================================================================

function detectPythonCommands(paths: string[], requirementsContent: string | null): string[] {
  const commands: string[] = [];
  const hasManagePy = paths.some(p => p.split('/').pop() === 'manage.py');
  const hasPytest = (requirementsContent ?? '').toLowerCase().includes('pytest');

  if (hasManagePy) {
    commands.push('`python manage.py runserver` — start the Django dev server');
    commands.push('`python manage.py test` — run the Django test suite');
  }
  if (hasPytest) {
    commands.push('`pytest` — run the test suite');
  }
  return commands;
}

// ============================================================================
// Directory structure (2-level summary)
// ============================================================================

const FOLDER_LABELS: Record<string, string> = {
  'src/app': 'App router pages / application entry',
  'src/pages': 'Pages (pages router)',
  'src/components': 'UI components',
  'src/lib': 'Shared library/utility code',
  'src/hooks': 'Custom hooks',
  'src/contexts': 'Context providers',
  api: 'API routes / serverless functions',
  prisma: 'Database schema (Prisma)',
  public: 'Static public assets',
  tests: 'Test suite',
  test: 'Test suite',
  __tests__: 'Test suite',
  '.github/workflows': 'CI/CD pipelines',
};

function countFiles(nodes: TreeNode[]): number {
  let count = 0;
  for (const node of nodes) {
    count += node.isFile ? 1 : countFiles(node.children);
  }
  return count;
}

function renderTree(nodes: TreeNode[], depth: number, maxDepth: number, lines: string[]): void {
  // Folders first, then files, each alphabetical - easier to scan than
  // insertion order.
  const sorted = [...nodes].sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
    return a.name.localeCompare(b.name);
  });

  for (const node of sorted) {
    const indent = '  '.repeat(depth);
    if (node.isFile) {
      lines.push(`${indent}${node.name}`);
      continue;
    }
    const label = FOLDER_LABELS[node.path];
    lines.push(`${indent}${node.name}/${label ? `  — ${label}` : ''}`);
    if (depth + 1 < maxDepth) {
      renderTree(node.children, depth + 1, maxDepth, lines);
    } else if (node.children.length > 0) {
      lines.push(`${'  '.repeat(depth + 1)}... (${countFiles(node.children)} more file${countFiles(node.children) === 1 ? '' : 's'})`);
    }
  }
}

function buildDirectoryTree(paths: string[], maxDepth = 2): string {
  const tree = buildTree(paths);
  const lines: string[] = [];
  renderTree(tree, 0, maxDepth, lines);

  // Keep this section bounded for very large repos.
  const MAX_LINES = 60;
  if (lines.length > MAX_LINES) {
    return lines.slice(0, MAX_LINES).join('\n') + `\n... (${lines.length - MAX_LINES} more entries omitted)`;
  }
  return lines.join('\n');
}

// ============================================================================
// Coding conventions
// ============================================================================

function extractConventions(paths: string[], outputText: string): string[] {
  const conventions: string[] = [];
  const basenames = paths.map(p => p.split('/').pop() ?? '');

  const tsconfigPath = findFileByName(paths, ['tsconfig.json']);
  if (tsconfigPath) {
    const content = extractFileContent(outputText, tsconfigPath);
    if (content) {
      // Strip // and /* */ comments so JSON.parse can handle tsconfig's
      // common JSONC style; best-effort only.
      const stripped = content
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      try {
        const parsed = JSON.parse(stripped);
        if (parsed?.compilerOptions?.strict) {
          conventions.push('TypeScript strict mode is enabled - follow strict typing conventions.');
        }
      } catch {
        // Non-standard tsconfig (extends-only, etc.) - skip.
      }
    }
  }

  if (basenames.some(b => /^\.eslintrc(\.(json|js|cjs|yaml|yml))?$/.test(b) || b === 'eslint.config.js' || b === 'eslint.config.ts')) {
    conventions.push('ESLint is configured - run the lint script and follow its rules before committing.');
  }
  if (basenames.some(b => /^\.prettierrc(\.(json|js|cjs|yaml|yml))?$/.test(b) || b === 'prettier.config.js')) {
    conventions.push('Prettier is configured for code formatting.');
  }
  if (basenames.some(b => b === 'ruff.toml' || b === '.ruff.toml')) {
    conventions.push('Ruff is configured for Python linting/formatting.');
  }

  return conventions;
}

// ============================================================================
// Project overview (from README)
// ============================================================================

function extractOverview(outputText: string, paths: string[]): string {
  const readmePath = findFileByName(paths, ['README.md', 'readme.md', 'Readme.md']);
  if (!readmePath) return 'No README.md found in this repository.';

  const content = extractFileContent(outputText, readmePath);
  if (!content) return 'No README.md found in this repository.';

  const paragraphs = content
    .split(/\n\s*\n/)
    .map(p => p.trim())
    // Skip badge rows, headers, and other non-prose lines.
    .filter(p => p && !p.startsWith('#') && !p.startsWith('[![') && !p.startsWith('!['))
    .slice(0, 2);

  const overview = paragraphs.join('\n\n');
  if (!overview) return 'README.md exists but no plain-text summary paragraph was found.';
  return overview.length > 600 ? overview.slice(0, 600) + '…' : overview;
}

// ============================================================================
// Main entry point
// ============================================================================

export function generateAgentsMd(outputText: string, repoName: string): string {
  const paths = parseFilePaths(outputText);

  const pkgJsonPath = findFileByName(paths, ['package.json']);
  const pkgJsonContent = pkgJsonPath ? extractFileContent(outputText, pkgJsonPath) : null;
  const nodeStack = pkgJsonContent ? detectNodeStack(pkgJsonContent) : { stack: [], commands: [] };

  const requirementsPath = findFileByName(paths, ['requirements.txt']);
  const requirementsContent = requirementsPath ? extractFileContent(outputText, requirementsPath) : null;
  const pyprojectPath = findFileByName(paths, ['pyproject.toml']);
  const pyprojectContent = pyprojectPath ? extractFileContent(outputText, pyprojectPath) : null;
  const pythonStack = detectPythonStack(requirementsContent, pyprojectContent);
  const pythonCommands = detectPythonCommands(paths, requirementsContent);

  const hasGoMod = paths.some(p => p.split('/').pop() === 'go.mod');

  const stack = [...nodeStack.stack, ...pythonStack];
  if (hasGoMod) stack.push('Go');

  const commands = [...nodeStack.commands, ...pythonCommands];
  const conventions = extractConventions(paths, outputText);
  const overview = extractOverview(outputText, paths);
  const tree = buildDirectoryTree(paths);

  const sections: string[] = [];

  sections.push(`# AGENTS.md`);
  sections.push(
    `> Auto-generated project brief for AI coding agents (Cursor, Claude Code, GitHub Copilot, Codex). Generated deterministically by [Scrapo](https://scrapogithubtool.vercel.app/) - no LLM calls, no API cost.`
  );
  sections.push(`\n## Project\n\n**${repoName}**`);
  sections.push(`\n## Overview\n\n${overview}`);
  sections.push(
    `\n## Tech Stack\n\n${stack.length > 0 ? stack.map(s => `- ${s}`).join('\n') : '- Could not be determined automatically from the available manifest files.'}`
  );
  sections.push(
    `\n## Run / Build / Test Commands\n\n${commands.length > 0 ? commands.map(c => `- ${c}`).join('\n') : '- No `package.json` scripts or known Python test runner detected.'}`
  );
  sections.push(`\n## Project Structure (top ${2} levels)\n\n\`\`\`\n${tree || '(no files)'}\n\`\`\``);
  sections.push(
    `\n## Coding Conventions\n\n${conventions.length > 0 ? conventions.map(c => `- ${c}`).join('\n') : '- No linter/formatter config detected automatically - check the repo directly for conventions.'}`
  );
  sections.push(
    `\n---\n*This file is a best-effort, deterministically-generated summary - it may be incomplete or miss nuance a human (or a deeper AI read of the full codebase) would catch. Re-generate it anytime from a fresh conversion.*`
  );

  return sections.join('\n');
}
