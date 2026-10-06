import { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { motion, AnimatePresence } from 'framer-motion';
import { parseGithubUrl, fetchFileTree, fetchFileContent, getLastRateLimitInfo } from './lib/github';
import {
  completeGithubLoginFromUrl,
  isGithubAuthConfigured,
  logoutGithub,
  restoreGithubSession,
  startGithubLogin,
  type GithubAuthUser,
} from './lib/githubAuth';

import { ThemeProvider } from './contexts/ThemeContext';
import { useTheme } from './contexts/ThemeContext';
import { AnimatedBackground } from './components/AnimatedBackground';
import { Navbar } from './components/Navbar';
import { HeroParticleOrb } from './components/HeroParticleOrb';
import { TextRepel } from './components/TextRepel';
import { ConversionInput } from './components/ConversionInput';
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
  const [githubToken, setGithubToken] = useState<string | null>(null);
  const [githubUser, setGithubUser] = useState<GithubAuthUser | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const { theme } = useTheme();
  const isDark = theme === 'dark';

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

  // A pasted Personal Access Token (only used when "Private Repository" is
  // enabled) always takes precedence, since it's the only way to read
  // private repos. Otherwise, a signed-in OAuth token (public data only)
  // is used automatically to raise the rate limit for anonymous users.
  const getEffectiveToken = (): string | undefined => {
    if (isPrivate && token) return token;
    return githubToken ?? undefined;
  };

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
    const effectiveToken = getEffectiveToken();

    setStatus('loading');
    setErrorMsg('');
    setRateLimitWarning('');
    setProgressPercent(0);
    setProgressMsg('Fetching file tree...');

    try {
      const files = await fetchFileTree(
        repoInfo.owner,
        repoInfo.repo,
        effectiveToken,
        controller.signal
      );

      const rateLimit = getLastRateLimitInfo();
      if (rateLimit && rateLimit.remaining <= 5) {
        const resetTime = new Date(rateLimit.reset * 1000).toLocaleTimeString();
        setRateLimitWarning(
          `Heads up: only ${rateLimit.remaining}/${rateLimit.limit} GitHub API requests remaining (resets ${resetTime}).`
        );
      }

      let combinedText = `${repoInfo.repo}\n`;
      let totalLines = 0;
      let totalSize = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgressMsg(`${i + 1} / ${files.length} — ${file.path}`);
        setProgressPercent(Math.round((i / files.length) * 100));
        const content = await fetchFileContent(
          repoInfo.owner,
          repoInfo.repo,
          file.path,
          effectiveToken,
          controller.signal
        );
        if (content !== null) {
          combinedText += `\n${file.path}\n`;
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
      const message = err instanceof Error ? err.message : 'Could not access repo. Check URL or token.';
      setErrorMsg(message);
      setStatus('error');
    } finally {
      abortControllerRef.current = null;
    }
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
                    onConvert={handleConvert}
                    onCancel={handleCancel}
                    githubUser={githubUser}
                    githubAuthConfigured={isGithubAuthConfigured()}
                    onGithubLogin={handleGithubLogin}
                    onGithubLogout={handleGithubLogout}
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
