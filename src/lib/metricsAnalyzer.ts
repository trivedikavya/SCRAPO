/**
 * Codebase Metrics analyzer - scores a converted repo across 5 dimensions:
 * Vulnerabilities, Unused Packages, Testing, Security, Accessibility.
 *
 * Honesty matters more than completeness here. Two of these (Vulnerabilities,
 * Unused Packages) are backed by real, verifiable data. The other three
 * (Testing, Security, Accessibility) are pattern/heuristic-based static
 * scans, explicitly NOT equivalent to running real test coverage tools, an
 * AST-based security auditor, or a full accessibility tree inspector like
 * axe-core. Every `MetricScore` carries an `isHeuristic` flag and the UI is
 * expected to label heuristic scores clearly rather than presenting them
 * with false precision. An "Optimization" metric was deliberately left out -
 * scoring that meaningfully requires actually running a bundler, which isn't
 * possible from static text alone.
 */
import { parseFilePaths, extractFileContent, findFileByName } from './outputParser';

export interface MetricScore {
  /** 0-100, or `null` when the metric doesn't apply to this repo at all. */
  score: number | null;
  label: string;
  findings: string[];
  /** Real/verified data (e.g. OSV.dev) vs a pattern-based approximation. */
  isHeuristic: boolean;
}

export interface MetricsReport {
  vulnerabilities: MetricScore;
  unusedPackages: MetricScore;
  testing: MetricScore;
  security: MetricScore;
  accessibility: MetricScore;
}

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

// ============================================================================
// 1. Vulnerabilities - real data via OSV.dev's free, public, no-auth API
// ============================================================================

interface DependencyRef {
  name: string;
  version: string;
  ecosystem: 'npm' | 'PyPI' | 'Go';
}

/** Strips common semver range prefixes (^, ~, >=, etc.) to get a bare version. */
function cleanVersion(raw: string): string {
  return raw.replace(/^[\^~>=<\s]+/, '').trim();
}

function extractDependencies(outputText: string, paths: string[]): DependencyRef[] {
  const deps: DependencyRef[] = [];

  const pkgJsonPath = findFileByName(paths, ['package.json']);
  if (pkgJsonPath) {
    const content = extractFileContent(outputText, pkgJsonPath);
    if (content) {
      try {
        const pkg = JSON.parse(content);
        const all: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };
        for (const [name, version] of Object.entries(all)) {
          const clean = cleanVersion(version);
          // Skip non-registry sources (git URLs, "workspace:", "file:", etc.)
          // - OSV can't look those up by version.
          if (/^\d/.test(clean)) deps.push({ name, version: clean, ecosystem: 'npm' });
        }
      } catch {
        // Malformed package.json - skip.
      }
    }
  }

  const requirementsPath = findFileByName(paths, ['requirements.txt']);
  if (requirementsPath) {
    const content = extractFileContent(outputText, requirementsPath);
    if (content) {
      for (const line of content.split('\n')) {
        const match = line.trim().match(/^([a-zA-Z0-9_.-]+)\s*==\s*([0-9][a-zA-Z0-9.+_-]*)/);
        if (match) deps.push({ name: match[1], version: match[2], ecosystem: 'PyPI' });
      }
    }
  }

  return deps;
}

async function analyzeVulnerabilities(
  outputText: string,
  paths: string[],
  signal?: AbortSignal
): Promise<MetricScore> {
  const deps = extractDependencies(outputText, paths).slice(0, 150); // sane upper bound per request

  if (deps.length === 0) {
    return {
      score: null,
      label: 'N/A',
      findings: ['No dependency manifest with pinned/exact versions found (package.json or requirements.txt with `==` pins).'],
      isHeuristic: false,
    };
  }

  try {
    const response = await fetch('https://api.osv.dev/v1/querybatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queries: deps.map(d => ({ package: { name: d.name, ecosystem: d.ecosystem }, version: d.version })),
      }),
      signal,
    });

    if (!response.ok) throw new Error(`OSV.dev returned ${response.status}`);

    const data: { results?: Array<{ vulns?: Array<{ id: string }> }> } = await response.json();
    const results = data.results ?? [];

    const findings: string[] = [];
    let vulnerableCount = 0;
    for (let i = 0; i < results.length; i++) {
      const vulns = results[i].vulns ?? [];
      if (vulns.length > 0) {
        vulnerableCount++;
        const dep = deps[i];
        const ids = vulns.slice(0, 3).map(v => v.id).join(', ');
        findings.push(`${dep.name}@${dep.version} — ${vulns.length} known advisor${vulns.length === 1 ? 'y' : 'ies'} (${ids}${vulns.length > 3 ? ', …' : ''})`);
      }
    }

    if (findings.length === 0) {
      findings.push(`No known vulnerabilities found across ${deps.length} checked dependenc${deps.length === 1 ? 'y' : 'ies'}.`);
    }

    return {
      score: clampScore(100 - (vulnerableCount / deps.length) * 100),
      label: vulnerableCount === 0 ? 'Clean' : `${vulnerableCount} vulnerable package${vulnerableCount === 1 ? '' : 's'}`,
      findings,
      isHeuristic: false,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return {
      score: null,
      label: 'Check failed',
      findings: ['Could not reach OSV.dev to check for known vulnerabilities (network error).'],
      isHeuristic: false,
    };
  }
}

// ============================================================================
// 2. Unused packages - cross-reference package.json deps against actual imports
// ============================================================================

/** Packages commonly referenced only from config files, not JS imports. */
const IGNORE_UNUSED = new Set([
  'typescript', 'eslint', 'prettier', 'vite', 'vitest', 'jest', 'tailwindcss',
  'postcss', 'autoprefixer', 'husky', 'lint-staged', 'nodemon', 'ts-node',
  'cross-env', 'rimraf', 'npm-run-all', 'concurrently',
]);

function extractImportSources(outputText: string, paths: string[]): Set<string> {
  const used = new Set<string>();
  const importRegex = /(?:from\s+|require\(\s*)['"]([^'"]+)['"]/g;

  for (const path of paths) {
    if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(path)) continue;
    const content = extractFileContent(outputText, path);
    if (!content) continue;
    for (const match of content.matchAll(importRegex)) {
      let spec = match[1];
      if (spec.startsWith('.') || spec.startsWith('/')) continue; // relative import, not a package
      // Scoped packages (@scope/name) keep two segments; others keep one.
      spec = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
      used.add(spec);
    }
  }
  return used;
}

function analyzeUnusedPackages(outputText: string, paths: string[]): MetricScore {
  const pkgJsonPath = findFileByName(paths, ['package.json']);
  if (!pkgJsonPath) {
    return { score: null, label: 'N/A', findings: ['No package.json found.'], isHeuristic: false };
  }

  const content = extractFileContent(outputText, pkgJsonPath);
  if (!content) {
    return { score: null, label: 'N/A', findings: ['package.json could not be read.'], isHeuristic: false };
  }

  let allDeps: string[];
  try {
    const pkg = JSON.parse(content);
    allDeps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  } catch {
    return { score: null, label: 'N/A', findings: ['package.json is not valid JSON.'], isHeuristic: false };
  }

  if (allDeps.length === 0) {
    return { score: null, label: 'N/A', findings: ['No dependencies declared.'], isHeuristic: false };
  }

  const used = extractImportSources(outputText, paths);
  const unused = allDeps.filter(d => !used.has(d) && !IGNORE_UNUSED.has(d) && !d.startsWith('@types/'));

  const findings = unused.length > 0
    ? unused.map(d => `${d} — declared in package.json but no matching import found`)
    : [`All ${allDeps.length} dependencies appear to be imported somewhere in the codebase.`];

  // Note the inherent false-positive risk directly in the findings, since
  // some packages are used indirectly (CLI tools, config-only plugins).
  if (unused.length > 0) {
    findings.push('Note: this is import-statement scanning, not a guarantee - some packages may be used via config files or CLI scripts rather than JS imports.');
  }

  return {
    score: clampScore(100 - (unused.length / allDeps.length) * 100),
    label: unused.length === 0 ? 'Clean' : `${unused.length} possibly unused`,
    findings,
    isHeuristic: true,
  };
}

// ============================================================================
// 3. Testing - presence + maturity ladder, NOT real coverage
// ============================================================================

const TEST_FRAMEWORKS = ['jest', 'vitest', 'mocha', 'jasmine', 'cypress', 'playwright', '@testing-library/react', 'pytest'];

function analyzeTesting(outputText: string, paths: string[]): MetricScore {
  const testFiles = paths.filter(p =>
    /\.(test|spec)\.[jt]sx?$/.test(p) ||
    /(^|\/)(__tests__|tests?)\//.test(p) ||
    /test_[a-zA-Z0-9_]+\.py$/.test(p)
  );

  const pkgJsonPath = findFileByName(paths, ['package.json']);
  const pkgContent = pkgJsonPath ? extractFileContent(outputText, pkgJsonPath) : null;
  const requirementsPath = findFileByName(paths, ['requirements.txt']);
  const requirementsContent = requirementsPath ? extractFileContent(outputText, requirementsPath) : null;

  let hasFramework = false;
  if (pkgContent) {
    try {
      const pkg = JSON.parse(pkgContent);
      const allDeps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
      hasFramework = TEST_FRAMEWORKS.some(f => allDeps.includes(f));
    } catch {
      // ignore
    }
  }
  if (!hasFramework && requirementsContent) {
    hasFramework = /\bpytest\b/i.test(requirementsContent);
  }

  const hasCi = paths.some(p => p.startsWith('.github/workflows/'));
  const codeFileCount = paths.filter(p => /\.(ts|tsx|js|jsx|py|go)$/.test(p)).length || 1;
  const ratio = testFiles.length / codeFileCount;

  let score: number;
  let maturity: string;
  let nextStep: string;

  if (!hasFramework && testFiles.length === 0) {
    score = 5;
    maturity = 'Beginner — no tests detected';
    nextStep = 'Add a test framework (Vitest/Jest for JS/TS, pytest for Python) and write smoke tests for your most critical logic first.';
  } else if (ratio < 0.1) {
    score = 35;
    maturity = 'Early — framework present, minimal coverage';
    nextStep = 'Add tests for your core business logic, not just trivial cases.';
  } else if (ratio < 0.3) {
    score = hasCi ? 70 : 55;
    maturity = 'Developing — decent test presence';
    nextStep = hasCi
      ? 'Good foundation. Consider tracking real coverage percentages next.'
      : 'Add CI integration (.github/workflows) to run tests automatically on every push.';
  } else {
    score = hasCi ? 90 : 75;
    maturity = 'Strong — substantial test presence';
    nextStep = hasCi
      ? 'Solid setup. Consider tracking real coverage percentages and adding integration/e2e tests if not already present.'
      : 'Add CI integration to run this test suite automatically on every push.';
  }

  return {
    score,
    label: maturity,
    findings: [
      `${testFiles.length} test file(s) detected out of ~${codeFileCount} code files.`,
      hasFramework ? 'A recognized test framework is present in dependencies.' : 'No recognized test framework found in dependencies.',
      hasCi ? 'CI workflow detected (.github/workflows).' : 'No CI workflow detected.',
      `Next step: ${nextStep}`,
    ],
    isHeuristic: true,
  };
}

// ============================================================================
// 4. Security - regex pattern scan, NOT an AST-based audit
// ============================================================================

const SECRET_PATTERNS = [
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
  /(api[_-]?key|secret|token|password)\s*[:=]\s*['"][A-Za-z0-9_-]{16,}['"]/i,
];

function analyzeSecurity(outputText: string, paths: string[]): MetricScore {
  let secretHits = 0;
  let dangerousFnHits = 0;
  let permissiveCorsHits = 0;
  const oversizedFiles: string[] = [];
  const filesWithSecrets = new Set<string>();

  for (const path of paths) {
    if (!/\.(ts|tsx|js|jsx|py|go|rb|php|java|env)$/.test(path) && !path.toLowerCase().includes('.env')) continue;
    const content = extractFileContent(outputText, path);
    if (!content) continue;

    for (const pattern of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        secretHits++;
        filesWithSecrets.add(path);
        break;
      }
    }

    if (/\beval\s*\(/.test(content) || /dangerouslySetInnerHTML/.test(content) || /document\.write\s*\(/.test(content)) {
      dangerousFnHits++;
    }
    if (/Access-Control-Allow-Origin['"]?\s*[:,=]\s*['"]\*['"]/.test(content)) {
      permissiveCorsHits++;
    }

    const lineCount = content.split('\n').length;
    if (lineCount > 500) oversizedFiles.push(`${path} (${lineCount} lines)`);
  }

  let score = 100;
  score -= Math.min(45, secretHits * 15);
  score -= Math.min(20, dangerousFnHits * 10);
  score -= Math.min(10, permissiveCorsHits * 10);
  score -= Math.min(20, oversizedFiles.length * 5);

  const findings: string[] = [];
  if (secretHits > 0) {
    findings.push(`${secretHits} file(s) contain patterns resembling hardcoded secrets/keys: ${[...filesWithSecrets].slice(0, 5).join(', ')}${filesWithSecrets.size > 5 ? ', …' : ''}. Verify these aren't real credentials committed to the repo.`);
  }
  if (dangerousFnHits > 0) {
    findings.push(`${dangerousFnHits} file(s) use \`eval()\`, \`dangerouslySetInnerHTML\`, or \`document.write()\` - review for injection risk.`);
  }
  if (permissiveCorsHits > 0) {
    findings.push(`${permissiveCorsHits} file(s) set a wildcard (\`*\`) CORS origin - consider restricting to known origins.`);
  }
  if (oversizedFiles.length > 0) {
    findings.push(`${oversizedFiles.length} file(s) exceed 500 lines: ${oversizedFiles.slice(0, 3).join(', ')}${oversizedFiles.length > 3 ? ', …' : ''}. Consider splitting these up.`);
  }
  if (findings.length === 0) {
    findings.push('No obvious hardcoded secrets, dangerous functions, permissive CORS, or oversized files found in this pattern-based scan.');
  }

  return { score: clampScore(score), label: score >= 80 ? 'Good' : score >= 50 ? 'Needs attention' : 'Poor', findings, isHeuristic: true };
}

// ============================================================================
// 5. Accessibility - shallow HTML/JSX checks, N/A for non-frontend repos
// ============================================================================

function analyzeAccessibility(outputText: string, paths: string[]): MetricScore {
  const frontendFiles = paths.filter(p => /\.(html|jsx|tsx)$/.test(p));
  if (frontendFiles.length === 0) {
    return { score: null, label: 'N/A', findings: ['No HTML/JSX/TSX files found - accessibility checks only apply to frontend markup.'], isHeuristic: true };
  }

  let missingAlt = 0;
  let missingLang = 0;
  let unlabeledInputs = 0;

  for (const path of frontendFiles) {
    const content = extractFileContent(outputText, path);
    if (!content) continue;

    const imgTags = content.match(/<img\b[^>]*>/gi) ?? [];
    missingAlt += imgTags.filter(tag => !/\balt\s*=/.test(tag)).length;

    if (/\.html$/.test(path) && /<html\b/i.test(content) && !/<html[^>]*\blang\s*=/i.test(content)) {
      missingLang++;
    }

    const inputTags = content.match(/<input\b[^>]*>/gi) ?? [];
    unlabeledInputs += inputTags.filter(tag => !/\baria-label\s*=/.test(tag) && !/\bplaceholder\s*=/.test(tag)).length;
  }

  let score = 100;
  score -= Math.min(40, missingAlt * 5);
  score -= Math.min(20, missingLang * 20);
  score -= Math.min(40, unlabeledInputs * 5);

  const findings: string[] = [];
  if (missingAlt > 0) findings.push(`${missingAlt} <img> tag(s) missing an \`alt\` attribute.`);
  if (missingLang > 0) findings.push(`${missingLang} HTML file(s) missing a \`lang\` attribute on <html>.`);
  if (unlabeledInputs > 0) findings.push(`${unlabeledInputs} <input> element(s) with no \`aria-label\` or \`placeholder\` found.`);
  if (findings.length === 0) findings.push('No obvious missing alt text, lang attributes, or unlabeled inputs found in this shallow scan.');

  return { score: clampScore(score), label: score >= 80 ? 'Good' : score >= 50 ? 'Needs attention' : 'Poor', findings, isHeuristic: true };
}

// ============================================================================
// Main entry point
// ============================================================================

export async function analyzeMetrics(outputText: string, signal?: AbortSignal): Promise<MetricsReport> {
  const paths = parseFilePaths(outputText);

  // Only Vulnerabilities needs a network call (OSV.dev); the rest are
  // synchronous static scans over already-fetched content.
  const vulnerabilities = await analyzeVulnerabilities(outputText, paths, signal);

  return {
    vulnerabilities,
    unusedPackages: analyzeUnusedPackages(outputText, paths),
    testing: analyzeTesting(outputText, paths),
    security: analyzeSecurity(outputText, paths),
    accessibility: analyzeAccessibility(outputText, paths),
  };
}
