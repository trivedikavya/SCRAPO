import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Lock, Unlock, Shield, Loader2, AlertCircle, LogOut, GitBranch, Info } from 'lucide-react';
import { useTheme } from '../contexts/useTheme';
import type { GithubAuthUser } from '../lib/githubAuth';
import type { GithubBranch } from '../lib/github';

const GithubIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

interface ConversionInputProps {
  url: string; setUrl: (v: string) => void;
  isPrivate: boolean; setIsPrivate: (v: boolean) => void;
  token: string; setToken: (v: string) => void;
  status: 'idle' | 'loading' | 'success' | 'error';
  errorMsg: string; progressMsg: string; progressPercent: number;
  warningMsg?: string;
  isRateLimitError?: boolean;
  onConvert: () => void;
  onCancel?: () => void;
  githubUser?: GithubAuthUser | null;
  githubAuthConfigured?: boolean;
  onGithubLogin?: () => void;
  onGithubLogout?: () => void;
  branches?: GithubBranch[];
  selectedBranch?: string;
  setSelectedBranch?: (v: string) => void;
  branchesLoading?: boolean;
  defaultBranch?: string;
  largeRepoWarning?: string;
}

export const ConversionInput = ({
  url, setUrl, isPrivate, setIsPrivate, token, setToken,
  status, errorMsg, progressMsg, progressPercent, warningMsg, isRateLimitError, onConvert, onCancel,
  githubUser, githubAuthConfigured, onGithubLogin, onGithubLogout,
  branches, selectedBranch, setSelectedBranch, branchesLoading, defaultBranch, largeRepoWarning,
}: ConversionInputProps) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Reactive "Sign in with GitHub" CTA - only ever shown inside the
  // rate-limit warning/error banners, never as a persistent standalone
  // button. Lets anonymous users use the tool freely and only nudges them
  // to sign in exactly when the rate limit is the actual blocker.
  const showSignInCta = githubAuthConfigured && !githubUser && onGithubLogin;
  const signInCta = showSignInCta ? (
    <motion.button
      onClick={onGithubLogin}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
      style={{
        background: 'linear-gradient(135deg, #7c3aed, #2563eb)',
        color: '#fff',
      }}
    >
      <GithubIcon className="w-3.5 h-3.5" />
      Sign in with GitHub for more requests
    </motion.button>
  ) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.55 }}
      className="w-full space-y-3"
    >
      {/* Error */}
      <AnimatePresence>
        {status === 'error' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start gap-3 p-4 rounded-2xl"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}
          >
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-red-300">{errorMsg}</p>
              {isRateLimitError && signInCta}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rate limit warning */}
      <AnimatePresence>
        {!!warningMsg && status !== 'error' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start gap-3 p-4 rounded-2xl"
            style={{ background: 'rgba(234,179,8,0.1)', border: '1px solid rgba(234,179,8,0.25)' }}
          >
            <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-yellow-300">{warningMsg}</p>
              {signInCta}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Large repo / tree-truncation heads-up - purely informational, no
          sign-in CTA since signing in doesn't change repo size or GitHub's
          own tree-truncation behavior. */}
      <AnimatePresence>
        {!!largeRepoWarning && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-start gap-3 p-4 rounded-2xl"
            style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)' }}
          >
            <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-blue-300">{largeRepoWarning}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Token input */}
      <AnimatePresence>
        {isPrivate && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl"
            style={{
              background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
              border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
            }}
          >
            <Lock className="w-4 h-4 text-purple-400/60 flex-shrink-0" />
            <input
              type="password"
              value={token}
              onChange={e => setToken(e.target.value)}
              placeholder="GitHub Personal Access Token"
              disabled={status === 'loading'}
              className="flex-1 bg-transparent outline-none text-sm"
              style={{ color: isDark ? 'rgba(240,240,245,0.9)' : '#0a0814' }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main URL input */}
      <div
        className="flex items-center gap-2 p-2 rounded-2xl transition-all"
        style={{
          background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.9)',
          border: isDark ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.1)',
          boxShadow: isDark ? '0 0 0 0 rgba(124,58,237,0)' : '0 2px 16px rgba(0,0,0,0.06)',
        }}
        onFocus={e => (e.currentTarget as HTMLElement).style.boxShadow = '0 0 0 2px rgba(124,58,237,0.4)'}
        onBlur={e => (e.currentTarget as HTMLElement).style.boxShadow = isDark ? '0 0 0 0 rgba(124,58,237,0)' : '0 2px 16px rgba(0,0,0,0.06)'}
      >
        <div className="pl-2" style={{ color: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.35)' }}>
          <GithubIcon className="w-5 h-5" />
        </div>
        <input
          type="text"
          value={url}
          onChange={e => setUrl(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && onConvert()}
          placeholder="https://github.com/username/repository"
          disabled={status === 'loading'}
          className="flex-1 bg-transparent outline-none py-2.5 text-sm"
          style={{
            color: isDark ? 'rgba(240,240,245,0.9)' : '#0a0814',
            fontFamily: 'monospace',
          }}
        />
        <motion.button
          onClick={onConvert}
          disabled={status === 'loading' || !url}
          whileHover={{ scale: (!url || status === 'loading') ? 1 : 1.04 }}
          whileTap={{ scale: (!url || status === 'loading') ? 1 : 0.96 }}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          style={{
            background: 'linear-gradient(135deg, #7c3aed, #2563eb)',
            color: '#fff',
            boxShadow: '0 4px 20px rgba(124,58,237,0.35)',
            flexShrink: 0,
          }}
        >
          {status === 'loading'
            ? <><Loader2 className="w-4 h-4 animate-spin" /> Converting</>
            : <>Convert <ArrowRight className="w-4 h-4" /></>
          }
        </motion.button>
      </div>

      {/* Branch picker — auto-shown once a valid repo URL resolves branches */}
      <AnimatePresence>
        {(branchesLoading || (branches && branches.length > 0)) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-3 px-4 py-2.5 rounded-2xl"
            style={{
              background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
              border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
            }}
          >
            <GitBranch className="w-4 h-4 text-purple-400/60 flex-shrink-0" />
            {branchesLoading ? (
              <span className="flex items-center gap-2 text-sm" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading branches...
              </span>
            ) : (
              <select
                value={selectedBranch}
                onChange={e => setSelectedBranch?.(e.target.value)}
                disabled={status === 'loading'}
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: isDark ? 'rgba(240,240,245,0.9)' : '#0a0814' }}
              >
                {branches?.map(b => (
                  <option key={b.name} value={b.name} style={{ color: '#0a0814' }}>
                    {b.name}{b.name === defaultBranch ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls row */}
      <div className="flex items-center justify-between px-1 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <motion.button
            onClick={() => setIsPrivate(!isPrivate)}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors"
            style={{
              background: isPrivate ? 'rgba(124,58,237,0.15)' : (isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'),
              border: isPrivate ? '1px solid rgba(124,58,237,0.3)' : (isDark ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(0,0,0,0.08)'),
              color: isPrivate ? '#7c3aed' : (isDark ? 'rgba(240,240,245,0.45)' : 'rgba(0,0,0,0.5)'),
            }}
          >
            {isPrivate ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            Private Repository
          </motion.button>

          {/* Signed-in-via-GitHub status badge. The invitation to sign in is
              purely reactive (shown only inside the rate-limit banners
              above via <SignInCta />) - this badge only appears once
              someone has actually signed in, as a persistent status + a way
              to sign back out. */}
          {githubAuthConfigured && githubUser && (
            <motion.button
              onClick={onGithubLogout}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              title="Signed in via GitHub (higher rate limit active). Click to sign out."
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors"
              style={{
                background: 'rgba(34,197,94,0.12)',
                border: '1px solid rgba(34,197,94,0.3)',
                color: '#22c55e',
              }}
            >
              <img src={githubUser.avatarUrl} alt="" className="w-3.5 h-3.5 rounded-full" />
              {githubUser.login}
              <LogOut className="w-3 h-3 opacity-60" />
            </motion.button>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs" style={{ color: isDark ? 'rgba(240,240,245,0.3)' : 'rgba(0,0,0,0.4)' }}>
          <Shield className="w-3 h-3" />
          Secure &amp; Private
        </div>
      </div>

      {/* Progress */}
      <AnimatePresence>
        {status === 'loading' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-2 pt-1"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="truncate max-w-[80%]" style={{ color: isDark ? 'rgba(240,240,245,0.5)' : 'rgba(0,0,0,0.5)' }}>
                {progressMsg}
              </span>
              <span className="font-semibold" style={{ color: '#7c3aed' }}>
                {progressPercent}%
              </span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)' }}>
              <motion.div
                className="h-full rounded-full"
                style={{ background: 'linear-gradient(90deg, #7c3aed, #2563eb)' }}
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
            {onCancel && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-xs font-medium underline decoration-dotted underline-offset-2 transition-colors"
                  style={{ color: isDark ? 'rgba(240,240,245,0.45)' : 'rgba(0,0,0,0.5)' }}
                >
                  Cancel
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
