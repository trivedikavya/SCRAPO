import { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { motion, AnimatePresence } from 'framer-motion';
import {
  parseGithubUrl,
  fetchFileTree,
  fetchFileContent,
  fetchBranches,
  getRepoMeta,
  getLastRateLimitInfo,
  wasTreeTruncated,
  GithubRateLimitError,
  type GithubBranch,
  type GithubFile,
} from './lib/github';

/** Repos above this size get a non-blocking "this is a large repo" heads-up. */
const LARGE_REPO_WARNING_THRESHOLD_KB = 20_000; // ~20MB
/** Files fetched simultaneously during conversion (speeds up large repos). */
const FETCH_CONCURRENCY = 5;

/**
 * Runs `worker` over `items` with at most `concurrency` running at once,
 * instead of one-at-a-time. A small hand-rolled pool rather than a
 * dependency like `p-limit` - keeps bundle size down for ~15 lines of logic.
 */
async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  let nextIndex = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const i = nextIndex++;
      await worker(items[i], i);
    }
  });
  await Promise.all(runners);
}
import {
  completeGithubLoginFromUrl,
  isGithubAuthConfigured,
  logoutGithub,
  restoreGithubSession,
  startGithubLogin,
  type GithubAuthUser,
} from './lib/githubAuth';
import { isPathExcluded } from './lib/outputParser';

import { ThemeProvider } from './contexts/ThemeContext';
import { useTheme } from './contexts/useTheme';
import { AnimatedBackground } from './components/AnimatedBackground';
import { Navbar } from './components/Navbar';
import { HeroParticleOrb } from './components/HeroParticleOrb';
import { TextRepel } from './components/TextRepel';
import { ConversionInput } from './components/ConversionInput';
import { TreeSelectorModal } from './components/TreeSelectorModal';
import { VelocityMarquee } from './components/VelocityMarquee';
import { SpotlightFeatureGrid } from './components/SpotlightFeatureGrid';
import { ResultsDashboard } from './components/ResultsDashboard';
import { Footer } from './components/Footer';

function AppContent() {
  const [url, setUrl] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [token, setToken] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [progressMsg, setProgressMsg] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [outputStats, setOutputStats] = useState({ files: 0, lines: 0, size: 0 });
  const [outputText, setOutputText] = useState('');
  const [repoName, setRepoName] = useState('');
  const [rateLimitWarning, setRateLimitWarning] = useState('');
  const [isRateLimitError, setIsRateLimitError] = useState(false);
  const [largeRepoWarning, setLargeRepoWarning] = useState('');
  const [githubToken, setGithubToken] = useState<string | null>(null);
  const [githubUser, setGithubUser] = useState<GithubAuthUser | null>(null);
  const [branches, setBranches] = useState<GithubBranch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('');
  const [branchesLoading, setBranchesLoading] = useState(false);
  // Holds the fetched file tree while the TreeSelectorModal is open, waiting
  // for the user to confirm which files/folders to include before any file
  // *content* gets fetched.
  const [treeSelectorOpen, setTreeSelectorOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<GithubFile[]>([]);
  const [pendingRepoInfo, setPendingRepoInfo] = useState<{ owner: string; repo: string } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const branchFetchControllerRef = useRef<AbortController | null>(null);
  const lastBranchFetchKeyRef = useRef<string | null>(null);
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // A pasted Personal Access Token (only used when "Private Repository" is
  // enabled) always takes precedence, since it's the only way to read
  // private repos. Otherwise, a signed-in OAuth token (public data only)
  // is used automatically to raise the rate limit for anonymous users.
  const effectiveToken = isPrivate && token ? token : (githubToken ?? undefined);

  // Restore or complete a "Sign in with GitHub" session on mount. This
  // covers two cases: (1) the user just got redirected back from GitHub's
  // consent screen with a `?code=` in the URL, and (2) a page reload within
  // the same tab session where a token was already stored.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fromCallback = await completeGithubLoginFromUrl();
        if (fromCallback) {
          if (!cancelled) {
            setGithubToken(fromCallback.token);
            setGithubUser(fromCallback.user);
          }
          return;
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'GitHub sign-in failed.');
          setStatus('error');
        }
        return;
      }
      const restored = restoreGithubSession();
      if (restored && !cancelled) {
        setGithubToken(restored.token);
        setGithubUser(restored.user);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isAbortError = (err: unknown): boolean =>
    err instanceof DOMException && err.name === 'AbortError';

  const handleCancel = () => {
    abortControllerRef.current?.abort();
  };

  const handleGithubLogin = () => {
    try {
      startGithubLogin();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'GitHub sign-in is not configured.');
      setStatus('error');
    }
  };

  const handleGithubLogout = () => {
    logoutGithub();
    setGithubToken(null);
    setGithubUser(null);
  };

  // Debounced branch-list fetch: whenever the URL resolves to a new
  // owner/repo, fetch its branches (and default branch) so the dropdown can
  // be shown pre-filled. Fails silently - the dropdown just won't appear
  // and conversion still works fine against the default branch (HEAD).
  useEffect(() => {
    const repoInfo = parseGithubUrl(url);
    if (!repoInfo) {
      branchFetchControllerRef.current?.abort();
      lastBranchFetchKeyRef.current = null;
      // Deferred (not called synchronously in the effect body) to avoid
      // cascading-render lint warnings from react-hooks/set-state-in-effect.
      const resetTimer = setTimeout(() => {
        setBranches([]);
        setSelectedBranch('');
        setDefaultBranch('');
        setBranchesLoading(false);
        setLargeRepoWarning('');
      }, 0);
      return () => clearTimeout(resetTimer);
    }

    const key = `${repoInfo.owner}/${repoInfo.repo}`;
    if (key === lastBranchFetchKeyRef.current) return;

    const timer = setTimeout(() => {
      lastBranchFetchKeyRef.current = key;
      branchFetchControllerRef.current?.abort();
      const controller = new AbortController();
      branchFetchControllerRef.current = controller;

      setBranchesLoading(true);
      setBranches([]);
      setSelectedBranch('');
      setDefaultBranch('');
      setLargeRepoWarning('');

      (async () => {
        try {
          const [branchList, meta] = await Promise.all([
            fetchBranches(repoInfo.owner, repoInfo.repo, effectiveToken, controller.signal),
            getRepoMeta(repoInfo.owner, repoInfo.repo, effectiveToken, controller.signal),
          ]);
          if (controller.signal.aborted) return;
          setBranches(branchList);
          const resolvedDefault = meta?.defaultBranch;
          if (resolvedDefault && branchList.some(b => b.name === resolvedDefault)) {
            setSelectedBranch(resolvedDefault);
            setDefaultBranch(resolvedDefault);
          } else if (branchList.length > 0) {
            setSelectedBranch(branchList[0].name);
          }
          // Pre-flight heads-up, shown as soon as we know the repo size -
          // before the user even clicks Convert. Non-blocking by design.
          if (meta && meta.sizeKb >= LARGE_REPO_WARNING_THRESHOLD_KB) {
            const approxMb = Math.round(meta.sizeKb / 1024);
            setLargeRepoWarning(`This is a large repository (~${approxMb}MB) - conversion may take a while.`);
          }
        } catch {
          setBranches([]);
          setSelectedBranch('');
          setDefaultBranch('');
        } finally {
          if (!controller.signal.aborted) {
            setBranchesLoading(false);
          }
        }
      })();
    }, 600);

    return () => clearTimeout(timer);
  }, [url, effectiveToken]);

  const handleConvert = async () => {
    if (!url) return;
    const repoInfo = parseGithubUrl(url);
    if (!repoInfo) {
      setErrorMsg('Invalid GitHub URL format.');
      setStatus('error');
      return;
    }
    if (isPrivate && !token) {
      setErrorMsg('GitHub Token required for private repositories.');
      setStatus('error');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatus('loading');
    setErrorMsg('');
    setRateLimitWarning('');
    setIsRateLimitError(false);
    setProgressPercent(0);
    setProgressMsg('Fetching file tree...');

    try {
      const files = await fetchFileTree(
        repoInfo.owner,
        repoInfo.repo,
        effectiveToken,
        controller.signal,
        selectedBranch || 'HEAD'
      );

      const rateLimit = getLastRateLimitInfo();
      if (rateLimit && rateLimit.remaining <= 5) {
        // Deliberately number-free - just the heads-up plus the fix. The
        // reactive "Sign in with GitHub" CTA is rendered alongside this by
        // ConversionInput whenever it's relevant.
        setRateLimitWarning('You\'re running low on GitHub API requests.');
      }

      // GitHub truncates extremely large trees instead of erroring - surface
      // that so the result doesn't silently look complete when it isn't.
      if (wasTreeTruncated()) {
        setLargeRepoWarning("GitHub truncated this repository's file list (it's extremely large) - not all files could be included.");
      }

      // Pause here rather than immediately fetching file *content*: the
      // TreeSelectorModal lets the user exclude files/folders they don't
      // want first, so excluded files are never fetched at all (saves both
      // API calls and time) instead of being fetched and then discarded.
      setPendingFiles(files);
      setPendingRepoInfo(repoInfo);
      setProgressMsg('');
      setProgressPercent(0);
      setTreeSelectorOpen(true);
    } catch (err: unknown) {
      if (isAbortError(err)) {
        setErrorMsg('Conversion cancelled.');
        setStatus('idle');
        return;
      }
      if (err instanceof GithubRateLimitError) {
        setIsRateLimitError(true);
      }
      const message = err instanceof Error ? err.message : 'Could not access repo. Check URL or token.';
      setErrorMsg(message);
      setStatus('error');
      abortControllerRef.current = null;
    }
  };

  /** Called when the user confirms their selection in the TreeSelectorModal. */
  const handleTreeSelectorConfirm = async (excludedPaths: Set<string>) => {
    setTreeSelectorOpen(false);
    const repoInfo = pendingRepoInfo;
    const controller = abortControllerRef.current;
    if (!repoInfo || !controller) return;

    const files = pendingFiles.filter(f => !isPathExcluded(f.path, excludedPaths));
    setProgressMsg('Fetching files...');

    try {
      // Same bounded-concurrency fetch as before - 5 files at once instead
      // of strictly one-by-one, results collected into an index-aligned
      // array so output order stays consistent regardless of completion
      // order.
      const contents: (string | null)[] = new Array(files.length).fill(null);
      let completedCount = 0;

      await runWithConcurrency(files, FETCH_CONCURRENCY, async (file: GithubFile, i: number) => {
        const content = await fetchFileContent(
          repoInfo.owner,
          repoInfo.repo,
          file.path,
          effectiveToken,
          controller.signal
        );
        contents[i] = content;
        completedCount++;
        setProgressMsg(`${completedCount} / ${files.length} — ${file.path}`);
        setProgressPercent(Math.round((completedCount / files.length) * 100));
      });

      let combinedText = `${repoInfo.repo}\n`;
      let totalLines = 0;
      let totalSize = 0;

      for (let i = 0; i < files.length; i++) {
        const content = contents[i];
        if (content !== null) {
          combinedText += `\n${files[i].path}\n`;
          const lines = content.split('\n');
          combinedText += lines.map(l => '    ' + l).join('\n') + '\n';
          totalLines += lines.length;
          totalSize += content.length;
        }
      }

      setProgressPercent(100);
      setProgressMsg('Finalizing...');
      setOutputText(combinedText);
      setRepoName(repoInfo.repo);
      setOutputStats({ files: files.length, lines: totalLines, size: totalSize });
      setStatus('success');
    } catch (err: unknown) {
      if (isAbortError(err)) {
        setErrorMsg('Conversion cancelled.');
        setStatus('idle');
        return;
      }
      if (err instanceof GithubRateLimitError) {
        setIsRateLimitError(true);
      }
      const message = err instanceof Error ? err.message : 'Could not access repo. Check URL or token.';
      setErrorMsg(message);
      setStatus('error');
    } finally {
      abortControllerRef.current = null;
      setPendingFiles([]);
      setPendingRepoInfo(null);
    }
  };

  /** Called when the user cancels out of the TreeSelectorModal entirely. */
  const handleTreeSelectorCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setTreeSelectorOpen(false);
    setPendingFiles([]);
    setPendingRepoInfo(null);
    setStatus('idle');
  };

  const downloadTxt = () => {
    const blob = new Blob([outputText], { type: 'text/plain' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl; a.download = `${repoName}.txt`; a.click();
    URL.revokeObjectURL(blobUrl);
  };

  const downloadPdf = () => {
    const doc = new jsPDF();
    const lines = doc.splitTextToSize(outputText, 180);
    doc.setFont('courier'); doc.setFontSize(8);
    let y = 20;
    for (const line of lines) {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(line, 15, y); y += 4;
    }
    doc.save(`${repoName}.pdf`);
  };

  return (
    <div className="min-h-screen relative" style={{ background: 'transparent' }}>
      <AnimatedBackground />

      <div className="relative z-10">
        <Navbar />

        <AnimatePresence mode="wait">
          {status === 'success' ? (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              <ResultsDashboard
                repoName={repoName}
                outputStats={outputStats}
                outputText={outputText}
                onClose={() => { setStatus('idle'); setOutputText(''); setRepoName(''); setOutputStats({ files: 0, lines: 0, size: 0 }); }}
                onDownloadTxt={downloadTxt}
                onDownloadPdf={downloadPdf}
              />
            </motion.div>
          ) : (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            >
              {/* ── Hero Section ─────────────────────────────────── */}
              <section className="min-h-[90vh] flex flex-col items-center justify-center px-6 pt-8 pb-16 text-center">
                {/* Badge */}
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-8 tracking-wide"
                  style={{
                    background: isDark ? 'rgba(124,58,237,0.12)' : 'rgba(124,58,237,0.08)',
                    border: '1px solid rgba(124,58,237,0.25)',
                    color: '#7c3aed',
                  }}
                >
                  <motion.span animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}>
                    ✦
                  </motion.span>
                  AI-Ready Repository Conversion
                </motion.div>

                {/* Particle Orb */}
                <HeroParticleOrb />

                {/* Text Repel heading */}
                <div className="mt-6 mb-3">
                  <TextRepel className="gradient-text" />
                </div>

                {/* Tagline */}
                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.65 }}
                  className="text-base md:text-lg max-w-lg mb-10 leading-relaxed"
                  style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.55)' }}
                >
                  Convert any GitHub repository into an AI ready TXT file instantly. Public &amp; private repos, smart filtering, one click export.
                </motion.p>

                {/* Input */}
                <div className="w-full max-w-2xl">
                  <ConversionInput
                    url={url} setUrl={setUrl}
                    isPrivate={isPrivate} setIsPrivate={setIsPrivate}
                    token={token} setToken={setToken}
                    status={status} errorMsg={errorMsg}
                    progressMsg={progressMsg} progressPercent={progressPercent}
                    warningMsg={rateLimitWarning}
                    isRateLimitError={isRateLimitError}
                    onConvert={handleConvert}
                    onCancel={handleCancel}
                    githubUser={githubUser}
                    githubAuthConfigured={isGithubAuthConfigured()}
                    onGithubLogin={handleGithubLogin}
                    onGithubLogout={handleGithubLogout}
                    branches={branches}
                    selectedBranch={selectedBranch}
                    setSelectedBranch={setSelectedBranch}
                    branchesLoading={branchesLoading}
                    defaultBranch={defaultBranch}
                    largeRepoWarning={largeRepoWarning}
                  />
                </div>
              </section>

              {/* ── Velocity Marquee ─────────────────────────────── */}
              <VelocityMarquee />

              {/* ── Feature Grid ─────────────────────────────────── */}
              <SpotlightFeatureGrid />

              {/* ── Footer ───────────────────────────────────────── */}
              <Footer />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <TreeSelectorModal
        isOpen={treeSelectorOpen}
        filePaths={pendingFiles.map(f => f.path)}
        repoName={pendingRepoInfo?.repo ?? ''}
        isDark={isDark}
        onConfirm={handleTreeSelectorConfirm}
        onCancel={handleTreeSelectorCancel}
      />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
