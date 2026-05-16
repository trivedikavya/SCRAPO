import { useEffect, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { 
  MessageCircle, 
  Globe, 
  ArrowRight, 
  Terminal, 
  Code2, 
  Sparkles, 
  Brain, 
  Boxes,
  Lock,
  Unlock,
  Download,
  FileText,
  AlertCircle,
  Loader2,
  X
} from 'lucide-react';
import { parseGithubUrl, fetchFileTree, fetchFileContent } from './lib/github';

const Github = ({ className, strokeWidth = 2 }: { className?: string; strokeWidth?: number }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width="24" 
    height="24" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth={strokeWidth} 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/>
    <path d="M9 18c-4.51 2-5-2-7-2"/>
  </svg>
);

const Twitter = ({ className }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width="24" 
    height="24" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/>
  </svg>
);

function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fadeAnimationRef = useRef<number | null>(null);
  const fadingOutRef = useRef(false);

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

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.style.opacity = '0';

    const animateFade = (targetOpacity: number, duration: number, callback?: () => void) => {
      if (fadeAnimationRef.current !== null) cancelAnimationFrame(fadeAnimationRef.current);
      
      const startOpacity = parseFloat(video.style.opacity || '0');
      const startTime = performance.now();
      
      const step = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        video.style.opacity = (startOpacity + (targetOpacity - startOpacity) * progress).toString();
        
        if (progress < 1) {
          fadeAnimationRef.current = requestAnimationFrame(step);
        } else if (callback) {
          callback();
        }
      };
      
      fadeAnimationRef.current = requestAnimationFrame(step);
    };

    const handleTimeUpdate = () => {
      if (video.duration - video.currentTime <= 0.55 && !fadingOutRef.current) {
        fadingOutRef.current = true;
        animateFade(0, 500);
      }
    };

    const handleEnded = () => {
      video.style.opacity = '0';
      setTimeout(() => {
        video.currentTime = 0;
        video.play().then(() => {
          fadingOutRef.current = false;
          animateFade(1, 500);
        }).catch(console.error);
      }, 100);
    };

    const handleLoadedData = () => {
      video.play().then(() => {
        animateFade(1, 500);
      }).catch(console.error);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('loadeddata', handleLoadedData);

    if (video.readyState >= 3) {
      handleLoadedData();
    }

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('loadeddata', handleLoadedData);
      if (fadeAnimationRef.current !== null) cancelAnimationFrame(fadeAnimationRef.current);
    };
  }, []);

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

    setStatus('loading');
    setErrorMsg('');
    setProgressPercent(0);
    setProgressMsg('Fetching file tree...');
    
    try {
      const files = await fetchFileTree(repoInfo.owner, repoInfo.repo, isPrivate ? token : undefined);
      
      let combinedText = `${repoInfo.repo}\n`;
      let totalLines = 0;
      let totalSize = 0;
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgressMsg(`${i + 1} / ${files.length} — ${file.path}`);
        setProgressPercent(Math.round(((i) / files.length) * 100));
        
        const content = await fetchFileContent(repoInfo.owner, repoInfo.repo, file.path, isPrivate ? token : undefined);
        
        if (content !== null) {
          combinedText += `\n${file.path}\n`;
          const lines = content.split('\n');
          combinedText += lines.map(l => '    ' + l).join('\n') + '\n';
          
          totalLines += lines.length;
          totalSize += content.length;
        }
      }
      
      setProgressPercent(100);
      setProgressMsg('Finalizing output...');
      
      setOutputText(combinedText);
      setRepoName(repoInfo.repo);
      setOutputStats({ files: files.length, lines: totalLines, size: totalSize });
      setStatus('success');
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not access repo. Check URL or token.');
      setStatus('error');
    }
  };

  const downloadTxt = () => {
    const blob = new Blob([outputText], { type: 'text/plain' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${repoName}.txt`;
    a.click();
    URL.revokeObjectURL(blobUrl);
  };

  const downloadPdf = () => {
    const doc = new jsPDF();
    const lines = doc.splitTextToSize(outputText, 180);
    doc.setFont('courier');
    doc.setFontSize(8);
    let y = 20, page = 1;
    for (const line of lines) {
      if (y > 280) { doc.addPage(); y = 20; page++; }
      doc.text(line, 15, y);
      y += 4;
    }
    doc.save(`${repoName}.pdf`);
  };

  return (
    <div 
      className="min-h-screen bg-black overflow-hidden relative flex flex-col"
      style={{ fontFamily: "'Instrument Serif', serif" }}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover translate-y-[17%] z-0"
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260328_115001_bcdaa3b4-03de-47e7-ad63-ae3e392c32d4.mp4"
        muted
        playsInline
      />
      
      <div className="absolute inset-0 bg-black/40 z-[1] pointer-events-none" />

      <nav className="relative z-20 px-6 py-6 w-full">
        <div className="max-w-6xl mx-auto rounded-full px-6 py-3 flex items-center justify-between liquid-glass font-sans">
          <div className="flex items-center gap-3">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-white/10 border border-white/20">
              <div className="absolute inset-0 bg-white/20 blur-md rounded-full animate-pulse-glow" />
              <Github className="w-5 h-5 text-white relative z-10" />
            </div>
            <span className="text-white font-semibold text-lg tracking-wide">CodeVault</span>
          </div>

          <div className="hidden md:flex items-center gap-8">
            {['Features', 'Docs', 'Community', 'About'].map((item) => (
              <a 
                key={item} 
                href={`#${item.toLowerCase()}`}
                className="text-white/80 hover:text-white transition-colors text-sm font-medium"
              >
                {item}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <button className="text-white/80 hover:text-white text-sm font-medium transition-colors hidden sm:block">
              Join Waitlist
            </button>
            <button className="liquid-glass text-white text-sm font-medium px-4 py-2 rounded-full hover:bg-white/10 transition-colors">
              Launch App
            </button>
          </div>
        </div>
      </nav>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 py-12 -translate-y-[10%]">
        
        {status !== 'success' && (
          <div className="relative flex items-center justify-center mb-12 w-64 h-64">
            <div className="absolute inset-0 bg-white/5 blur-[100px] rounded-full animate-pulse-glow" />
            
            <div className="relative w-32 h-32 rounded-full liquid-glass flex items-center justify-center shadow-[0_0_80px_rgba(255,255,255,0.1)]">
              <Github className="w-16 h-16 text-white" strokeWidth={1.5} />
              
              <div className="absolute inset-0 w-full h-full animate-spin-slow pointer-events-none">
                <Terminal className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-white/60 animate-float" />
                <Code2 className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-5 h-5 text-white/60 animate-float-delayed" />
                <Boxes className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-white/60 animate-float" />
                <Brain className="absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 w-5 h-5 text-white/60 animate-float-delayed" />
              </div>

              <div className="absolute inset-0 w-full h-full pointer-events-none">
                 <div className="absolute top-1/2 left-1/2 w-2 h-2 rounded-full bg-white/40 shadow-[0_0_10px_white] animate-[orbit_15s_linear_infinite]" />
                 <div className="absolute top-1/2 left-1/2 w-1.5 h-1.5 rounded-full bg-blue-400/40 shadow-[0_0_10px_blue] animate-[orbit_25s_linear_infinite_reverse]" style={{ animationDirection: 'reverse', animationDelay: '-5s' }} />
                 <Sparkles className="absolute top-1/2 left-1/2 w-4 h-4 text-purple-400/60 animate-[orbit_20s_linear_infinite]" style={{ animationDelay: '-10s' }} />
              </div>
            </div>
          </div>
        )}

        {status !== 'success' && (
          <h1 className="text-5xl md:text-7xl lg:text-8xl text-white mb-6 tracking-tight max-w-5xl leading-[0.95]">
            Built for developers<br/>shaping the future
          </h1>
        )}

        {status !== 'success' && (
          <p className="text-white/70 max-w-2xl text-base md:text-xl leading-relaxed mb-10 font-sans font-light">
            Transform repositories into intelligent, shareable developer knowledge with cinematic simplicity.
          </p>
        )}

        {status === 'success' ? (
          <div className="w-full max-w-4xl liquid-glass rounded-3xl p-8 text-left relative animate-in fade-in slide-in-from-bottom-4 duration-500 font-sans mt-12">
            <button 
              onClick={() => setStatus('idle')}
              className="absolute top-6 right-6 text-white/50 hover:text-white hover:bg-white/10 p-2 rounded-full transition-all"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-white/10 text-white px-4 py-1.5 rounded-full text-sm font-medium border border-white/20 shadow-[0_0_20px_rgba(255,255,255,0.1)]">
                {repoName}
              </div>
              <div className="text-white/60 text-sm font-medium">
                {outputStats.files} files • {outputStats.lines.toLocaleString()} lines • {(outputStats.size / 1024).toFixed(1)} KB
              </div>
            </div>

            <div className="bg-black/40 border border-white/10 rounded-2xl p-6 h-[400px] overflow-y-auto mb-8 font-mono text-sm leading-relaxed shadow-inner">
              <pre className="text-white/80 whitespace-pre-wrap font-mono">
                <span className="text-white font-bold">{repoName}</span>{'\n'}
                {outputText.slice(repoName.length + 1, 5000)}
                {outputText.length > 5000 && <span className="text-white/40">{'\n\n... (Output truncated for preview. Download to see full content) ...'}</span>}
              </pre>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={downloadTxt}
                className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-medium py-4 rounded-2xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
              >
                <FileText className="w-5 h-5" />
                Download .txt
              </button>
              <button 
                onClick={downloadPdf}
                className="flex-1 bg-white hover:bg-white/90 text-black font-semibold py-4 rounded-2xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02] shadow-[0_0_30px_rgba(255,255,255,0.2)]"
              >
                <Download className="w-5 h-5" />
                Download .pdf
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-xl flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3 px-4">
              <span className="text-xs font-medium text-white/50 uppercase tracking-wider font-sans">Repository Link</span>
              <button 
                onClick={() => setIsPrivate(!isPrivate)}
                className={`flex items-center gap-1.5 text-xs font-medium transition-colors font-sans px-2 py-1 rounded-md ${isPrivate ? 'text-white bg-white/10' : 'text-white/50 hover:text-white hover:bg-white/5'}`}
              >
                {isPrivate ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                Private Repo
              </button>
            </div>

            {status === 'error' && (
              <div className="w-full mb-4 liquid-glass !bg-red-500/10 border-red-500/20 text-red-300 text-sm py-3 px-4 rounded-2xl flex items-center gap-3 text-left font-sans">
                <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
                {errorMsg}
              </div>
            )}

            {isPrivate && (
              <div className="w-full mb-4 liquid-glass rounded-full pl-6 pr-2 py-2 flex items-center gap-3 font-sans group relative transition-all focus-within:bg-white/[0.05]">
                <Lock className="w-5 h-5 text-white/40 group-focus-within:text-white/60 transition-colors" />
                <input 
                  type="password" 
                  value={token}
                  onChange={e => setToken(e.target.value)}
                  placeholder="Paste GitHub Personal Access Token"
                  className="flex-1 bg-transparent text-white placeholder-white/40 outline-none text-base w-full"
                  disabled={status === 'loading'}
                />
              </div>
            )}

            <div className="w-full liquid-glass rounded-full pl-6 pr-2 py-2 flex items-center gap-3 font-sans group hover:bg-white/[0.03] transition-all relative focus-within:bg-white/[0.05]">
              <Globe className="w-5 h-5 text-white/40 group-focus-within:text-white/60 transition-colors" />
              <input 
                type="text" 
                value={url}
                onChange={e => setUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleConvert()}
                placeholder="Paste your GitHub repository URL"
                className="flex-1 bg-transparent text-white placeholder-white/40 outline-none text-base w-full"
                disabled={status === 'loading'}
              />
              <button 
                onClick={handleConvert}
                disabled={status === 'loading' || !url}
                className="bg-white rounded-full p-3 text-black hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center w-12 h-12"
              >
                {status === 'loading' ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
              </button>
              
              <div className="absolute inset-0 rounded-full ring-1 ring-white/10 group-focus-within:ring-white/30 transition-all pointer-events-none" />
            </div>

            {status === 'loading' && (
              <div className="w-full mt-6 font-sans px-2">
                <div className="flex justify-between text-xs text-white/60 mb-2 font-medium">
                  <span className="truncate max-w-[85%] text-left">{progressMsg}</span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-white transition-all duration-300 ease-out rounded-full shadow-[0_0_10px_white]"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}
            
            {status !== 'loading' && (
              <>
                <button className="mt-8 liquid-glass rounded-full px-8 py-3 text-white text-sm font-medium font-sans hover:bg-white/5 transition-all">
                  Explore Manifesto
                </button>

                <div className="flex flex-wrap justify-center gap-3 mt-12 w-full font-sans">
                  {['Open Source Ready', 'AI Optimized', 'Repo Intelligence', 'Instant TXT Export', 'Developer First'].map((pill) => (
                    <div key={pill} className="liquid-glass rounded-full px-4 py-2 text-xs text-white/80 border border-white/5 hover:bg-white/5 transition-colors cursor-default">
                      {pill}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

      </main>

      <footer className="relative z-10 flex justify-center gap-4 pb-12 mt-auto">
        {[Github, Twitter, MessageCircle, Globe].map((Icon, i) => (
          <a key={i} href="#" className="liquid-glass rounded-full p-4 text-white/80 hover:text-white hover:bg-white/5 transition-all hover:scale-105 group">
            <Icon className="w-5 h-5 group-hover:scale-110 transition-transform" />
          </a>
        ))}
      </footer>

    </div>
  );
}

export default App;
