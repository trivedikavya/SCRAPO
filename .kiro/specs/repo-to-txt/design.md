# Technical Design Document: RepoToTXT

## Overview

RepoToTXT is a client-side GitHub repository converter that transforms any public or private GitHub repository into a structured text format optimized for AI assistants and documentation tools. The feature is implemented as a single-page React application using TypeScript, Vite, and Tailwind CSS, maintaining the existing cinematic liquid glass design system.

### Key Design Principles

1. **Client-Side Architecture**: All processing occurs in the browser with no backend dependencies
2. **Progressive Enhancement**: Sequential file processing with real-time progress feedback
3. **Memory Efficiency**: Streaming approach to avoid loading entire repositories into memory at once
4. **Design Consistency**: Maintains liquid glass morphism, backdrop blur effects, and smooth animations
5. **Error Resilience**: Graceful degradation when individual files fail to load

### Technology Stack

- **Frontend Framework**: React 19.2.6 with TypeScript 6.0.2
- **Build Tool**: Vite 8.0.12
- **Styling**: Tailwind CSS 3.4.19 with custom liquid-glass utilities
- **PDF Generation**: jsPDF 4.2.1
- **Icons**: Lucide React 1.16.0
- **API Integration**: GitHub REST API v3

## Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph "Browser Environment"
        UI[UI_Controller<br/>React Component]
        RC[Repository_Converter<br/>Orchestration Logic]
        GH[GitHub_API_Client<br/>API Integration]
        FF[File_Filter<br/>Filtering Logic]
        OG[Output_Generator<br/>Text Formatting]
        EM[Export_Manager<br/>Download Handler]
        TH[Token_Handler<br/>In-Memory Storage]
        PT[Progress_Tracker<br/>State Management]
        SC[Stats_Calculator<br/>Metrics Computation]
        PP[Preview_Panel<br/>Display Component]
    end
    
    subgraph "External Services"
        API[GitHub REST API v3]
    end
    
    UI -->|User Input| RC
    RC -->|Parse URL| GH
    RC -->|Fetch Tree| GH
    RC -->|Fetch Content| GH
    GH -->|HTTP Requests| API
    GH -->|Store Token| TH
    RC -->|Filter Files| FF
    RC -->|Update Progress| PT
    RC -->|Format Output| OG
    RC -->|Calculate Stats| SC
    UI -->|Display Preview| PP
    UI -->|Export| EM
    PT -->|Progress Updates| UI
    SC -->|Statistics| UI
    OG -->|Formatted Text| PP
    EM -->|Download Files| Browser[Browser Download API]
    
    style UI fill:#1a1a2e,stroke:#16213e,color:#fff
    style RC fill:#0f3460,stroke:#16213e,color:#fff
    style GH fill:#0f3460,stroke:#16213e,color:#fff
    style API fill:#e94560,stroke:#16213e,color:#fff
```

### Component Architecture

The system follows a layered architecture with clear separation of concerns:

1. **Presentation Layer**: UI_Controller and Preview_Panel manage user interface and visual feedback
2. **Business Logic Layer**: Repository_Converter orchestrates the conversion workflow
3. **Data Access Layer**: GitHub_API_Client handles all external API communication
4. **Utility Layer**: File_Filter, Output_Generator, Stats_Calculator, Export_Manager provide specialized processing

### Data Flow

```mermaid
sequenceDiagram
    participant User
    participant UI as UI_Controller
    participant RC as Repository_Converter
    participant GH as GitHub_API_Client
    participant API as GitHub API
    participant OG as Output_Generator
    participant EM as Export_Manager
    
    User->>UI: Enter URL & Click Convert
    UI->>RC: handleConvert()
    RC->>GH: parseGithubUrl(url)
    GH-->>RC: {owner, repo}
    RC->>GH: fetchFileTree(owner, repo, token)
    GH->>API: GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1
    API-->>GH: File tree JSON
    GH->>GH: Filter files (File_Filter logic)
    GH-->>RC: Filtered file list
    
    loop For each file
        RC->>UI: Update progress (Progress_Tracker)
        RC->>GH: fetchFileContent(owner, repo, path, token)
        GH->>API: GET /repos/{owner}/{repo}/contents/{path}
        API-->>GH: Base64 encoded content
        GH->>GH: decodeBase64Utf8()
        GH-->>RC: UTF-8 text content
        RC->>OG: Append formatted file
    end
    
    RC->>OG: Finalize output
    OG-->>RC: Complete formatted text
    RC->>UI: Display success with output
    UI->>User: Show Preview_Panel
    
    User->>UI: Click Download
    UI->>EM: downloadTxt() or downloadPdf()
    EM->>User: Trigger browser download
```



## Component Design

### 1. UI_Controller (App.tsx)

**Responsibility**: Manages the entire user interface state, user interactions, and visual presentation.

**State Management**:
```typescript
interface AppState {
  url: string;                    // GitHub repository URL input
  isPrivate: boolean;             // Private repository mode toggle
  token: string;                  // GitHub Personal Access Token
  status: 'idle' | 'loading' | 'success' | 'error';
  errorMsg: string;               // Error message display
  progressMsg: string;            // Current progress description
  progressPercent: number;        // Progress percentage (0-100)
  outputStats: {
    files: number;                // Total files processed
    lines: number;                // Total lines of code
    size: number;                 // Total size in bytes
  };
  outputText: string;             // Complete formatted output
  repoName: string;               // Repository name for display
}
```

**Key Methods**:
- `handleConvert()`: Orchestrates the conversion workflow
- `downloadTxt()`: Exports output as plain text file
- `downloadPdf()`: Exports output as PDF document
- `resetState()`: Clears state for new conversion

**UI Sections**:
1. **Navigation Bar**: Liquid glass navbar with logo and menu items
2. **Hero Section**: Animated icon orbit with repository input form
3. **Progress Tracker**: Real-time progress bar and status messages
4. **Preview Panel**: Scrollable output preview with statistics
5. **Download Controls**: TXT and PDF export buttons
6. **Error Display**: Red-tinted alert panel for error messages

### 2. GitHub_API_Client (src/lib/github.ts)

**Responsibility**: Handles all interactions with the GitHub REST API v3.

**Interfaces**:
```typescript
interface RepoInfo {
  owner: string;
  repo: string;
}

interface GithubFile {
  path: string;
  type: string;
  url: string;
  sha: string;
  size?: number;
}
```

**Functions**:

**`parseGithubUrl(url: string): RepoInfo | null`**
- Extracts owner and repository name from GitHub URL
- Supports URLs with or without https:// protocol
- Removes .git suffix if present
- Returns null for invalid URLs

**`fetchFileTree(owner: string, repo: string, token?: string): Promise<GithubFile[]>`**
- Fetches complete repository file tree using recursive tree API
- Endpoint: `GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1`
- Applies File_Filter logic to exclude unwanted files
- Includes Authorization header when token is provided
- Throws error with API message on failure

**`fetchFileContent(owner: string, repo: string, path: string, token?: string): Promise<string | null>`**
- Fetches individual file content
- Endpoint: `GET /repos/{owner}/{repo}/contents/{path}`
- Decodes base64-encoded content to UTF-8 text
- Returns null on failure to allow conversion to continue
- Handles non-UTF-8 files gracefully

**`decodeBase64Utf8(base64: string): string`**
- Decodes base64 string using atob()
- Converts binary string to Uint8Array
- Decodes bytes to UTF-8 using TextDecoder
- Preserves whitespace and special characters

### 3. File_Filter

**Responsibility**: Determines which files should be included or excluded from conversion.

**Implementation**: Integrated into `fetchFileTree()` function in github.ts

**Exclusion Rules**:

**Binary Extensions**:
```typescript
const SKIP_EXT = /\.(png|jpg|jpeg|gif|ico|svg|webp|woff|woff2|ttf|eot|mp4|mp3|wav|avi|pdf|zip|gz|tar|7z|lock|min\.js|min\.css|pyc|class|o|exe)$/i;
```

**Excluded Directories**:
```typescript
const SKIP_DIRS = ['node_modules', 'dist', 'build', '.git', 'coverage', '__pycache__', '.next', 'out', '.cache', 'vendor'];
```

**Filter Logic**:
1. Check if file type is 'blob' (not tree/commit)
2. Test file path against SKIP_EXT regex
3. Split path into segments and check each against SKIP_DIRS
4. Include file only if all checks pass

### 4. Output_Generator

**Responsibility**: Formats repository contents into structured text output.

**Implementation**: Integrated into `handleConvert()` function in App.tsx

**Output Format**:
```
{repository-name}

{file-path-1}
    {line 1 with 4-space indent}
    {line 2 with 4-space indent}
    ...

{file-path-2}
    {line 1 with 4-space indent}
    {line 2 with 4-space indent}
    ...
```

**Formatting Rules**:
1. Repository name as first line
2. Blank line separator before each file
3. File path on its own line
4. All content lines indented with exactly 4 spaces
5. Files sorted alphabetically by path
6. UTF-8 encoding throughout

**Processing Logic**:
```typescript
let combinedText = `${repoInfo.repo}\n`;
for (const file of files) {
  const content = await fetchFileContent(...);
  if (content !== null) {
    combinedText += `\n${file.path}\n`;
    const lines = content.split('\n');
    combinedText += lines.map(l => '    ' + l).join('\n') + '\n';
  }
}
```

### 5. Export_Manager

**Responsibility**: Handles downloading output in TXT and PDF formats.

**Implementation**: `downloadTxt()` and `downloadPdf()` methods in App.tsx

**TXT Export**:
```typescript
const downloadTxt = () => {
  const blob = new Blob([outputText], { type: 'text/plain' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `${repoName}.txt`;
  a.click();
  URL.revokeObjectURL(blobUrl);  // Memory cleanup
};
```

**PDF Export**:
```typescript
const downloadPdf = () => {
  const doc = new jsPDF();
  const lines = doc.splitTextToSize(outputText, 180);  // 180mm width
  doc.setFont('courier');
  doc.setFontSize(8);
  let y = 20, page = 1;
  for (const line of lines) {
    if (y > 280) {  // 280mm page height threshold
      doc.addPage();
      y = 20;
      page++;
    }
    doc.text(line, 15, y);
    y += 4;  // Line spacing
  }
  doc.save(`${repoName}.pdf`);
};
```

**Memory Management**:
- Revoke object URLs immediately after download
- Use streaming approach for large files
- Clear blob references

### 6. Progress_Tracker

**Responsibility**: Monitors and reports conversion progress to the user.

**State Variables**:
- `progressMsg`: Current status message
- `progressPercent`: Completion percentage (0-100)

**Progress Stages**:
1. **Fetching file tree**: Initial API call (0%)
2. **Processing files**: `{current} / {total} — {file_path}` (1-99%)
3. **Finalizing output**: Final formatting (100%)

**Update Logic**:
```typescript
for (let i = 0; i < files.length; i++) {
  const file = files[i];
  setProgressMsg(`${i + 1} / ${files.length} — ${file.path}`);
  setProgressPercent(Math.round(((i) / files.length) * 100));
  // Process file...
}
setProgressPercent(100);
setProgressMsg('Finalizing output...');
```

### 7. Stats_Calculator

**Responsibility**: Computes file count, line count, and size metrics.

**Implementation**: Integrated into `handleConvert()` function

**Metrics Tracked**:
```typescript
let totalLines = 0;
let totalSize = 0;
const totalFiles = files.length;

for (const file of files) {
  const content = await fetchFileContent(...);
  if (content !== null) {
    const lines = content.split('\n');
    totalLines += lines.length;
    totalSize += content.length;  // Bytes
  }
}

setOutputStats({ 
  files: totalFiles, 
  lines: totalLines, 
  size: totalSize 
});
```

**Display Formatting**:
- Files: Integer count
- Lines: Formatted with thousands separators (e.g., "1,234")
- Size: Converted to KB with one decimal place (e.g., "45.7 KB")

### 8. Token_Handler

**Responsibility**: Manages GitHub Personal Access Tokens in-memory.

**Implementation**: React state variable in App.tsx

**Security Considerations**:
- Token stored only in component state (memory)
- Never persisted to localStorage or sessionStorage
- Cleared when component unmounts
- Cleared after conversion completes or fails
- Transmitted only via HTTPS to GitHub API

**Token Lifecycle**:
1. User enables private mode → token input field appears
2. User enters token → stored in `token` state variable
3. Conversion starts → token passed to API client
4. API client includes token in Authorization header
5. Conversion completes/fails → token remains in state for reuse
6. User closes tab → token cleared from memory

### 9. Preview_Panel

**Responsibility**: Displays a scrollable preview of the converted output.

**Implementation**: Conditional render in App.tsx when `status === 'success'`

**Visual Design**:
- Liquid glass container with rounded corners
- Black/40 background with white/10 border
- Monospace font (Courier) for code readability
- 400px fixed height with vertical scrolling
- Inner shadow for depth effect

**Content Styling**:
```css
.preview-panel {
  font-family: monospace;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
}

.repo-name {
  color: white;
  font-weight: bold;
}

.file-path {
  color: white;
}

.file-content {
  color: rgba(255, 255, 255, 0.8);
}
```

**Truncation Logic**:
- Display first 5000 characters
- Show truncation notice if output exceeds limit
- Full content available in downloads

## Data Models

### Repository Information
```typescript
interface RepoInfo {
  owner: string;        // GitHub username or organization
  repo: string;         // Repository name (without .git suffix)
}
```

### GitHub File Tree Entry
```typescript
interface GithubFile {
  path: string;         // Relative file path from repository root
  type: string;         // 'blob', 'tree', or 'commit'
  url: string;          // API URL for file content
  sha: string;          // Git SHA hash
  size?: number;        // File size in bytes (optional)
}
```

### Application State
```typescript
interface AppState {
  // Input
  url: string;
  isPrivate: boolean;
  token: string;
  
  // Status
  status: 'idle' | 'loading' | 'success' | 'error';
  errorMsg: string;
  
  // Progress
  progressMsg: string;
  progressPercent: number;
  
  // Output
  outputText: string;
  repoName: string;
  outputStats: OutputStats;
}

interface OutputStats {
  files: number;        // Total files processed
  lines: number;        // Total lines across all files
  size: number;         // Total size in bytes
}
```

### GitHub API Response Types

**Tree API Response**:
```typescript
interface TreeResponse {
  sha: string;
  url: string;
  tree: GithubFile[];
  truncated: boolean;
}
```

**Contents API Response**:
```typescript
interface ContentsResponse {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string;
  type: 'file' | 'dir';
  content: string;      // Base64 encoded
  encoding: 'base64';
}
```

## API Integration Details

### GitHub REST API v3

**Base URL**: `https://api.github.com`

**Authentication**:
- Public repositories: No authentication required
- Private repositories: Bearer token in Authorization header
- Rate limits: 60 requests/hour (unauthenticated), 5000 requests/hour (authenticated)

### Endpoint 1: Get Repository Tree

**Request**:
```http
GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1
Accept: application/vnd.github+json
Authorization: Bearer {token}  // Optional for public repos
```

**Response** (200 OK):
```json
{
  "sha": "abc123...",
  "url": "https://api.github.com/repos/...",
  "tree": [
    {
      "path": "src/index.ts",
      "mode": "100644",
      "type": "blob",
      "sha": "def456...",
      "size": 1234,
      "url": "https://api.github.com/repos/..."
    }
  ],
  "truncated": false
}
```

**Error Responses**:
- 404: Repository not found
- 403: Rate limit exceeded or insufficient permissions
- 401: Bad credentials (invalid token)

### Endpoint 2: Get File Contents

**Request**:
```http
GET /repos/{owner}/{repo}/contents/{path}
Accept: application/vnd.github+json
Authorization: Bearer {token}  // Optional for public repos
```

**Response** (200 OK):
```json
{
  "name": "index.ts",
  "path": "src/index.ts",
  "sha": "abc123...",
  "size": 1234,
  "url": "https://api.github.com/repos/...",
  "html_url": "https://github.com/...",
  "git_url": "https://api.github.com/repos/...",
  "download_url": "https://raw.githubusercontent.com/...",
  "type": "file",
  "content": "Y29uc3QgZm9vID0gImJhciI7Cg==",
  "encoding": "base64"
}
```

**Error Responses**:
- 404: File not found
- 403: Rate limit exceeded
- 401: Bad credentials

### Rate Limiting Strategy

**Current Approach**:
- Sequential file processing (one request at a time)
- No retry logic (fail fast on errors)
- Individual file failures return null (conversion continues)

**API Call Count**:
- 1 call for file tree
- N calls for file contents (where N = number of files)
- Total: N + 1 calls per conversion

**Rate Limit Handling**:
- Display error message when 403 response received
- Recommend using authentication for large repositories
- No automatic retry or backoff implemented

### Error Handling

**URL Parsing Errors**:
```typescript
if (!repoInfo) {
  setErrorMsg('Invalid GitHub URL format.');
  setStatus('error');
  return;
}
```

**Authentication Errors**:
```typescript
if (isPrivate && !token) {
  setErrorMsg('GitHub Token required for private repositories.');
  setStatus('error');
  return;
}
```

**API Errors**:
```typescript
try {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed: ${res.statusText}`);
  }
} catch (err: any) {
  setErrorMsg(err.message || 'Could not access repo. Check URL or token.');
  setStatus('error');
}
```

**File Content Errors**:
```typescript
// Individual file failures return null
try {
  const res = await fetch(url, { headers });
  if (!res.ok) return null;
  // ... decode content
} catch (err) {
  console.error(`Failed to fetch ${path}:`, err);
  return null;
}
```



## UI Component Specifications

### Design System

**Visual Style**: Cinematic liquid glass morphism with backdrop blur effects

**Color Palette**:
- Background: `#000000` (pure black)
- Glass overlay: `rgba(255, 255, 255, 0.01)` with backdrop blur
- Borders: `rgba(255, 255, 255, 0.1)` to `rgba(255, 255, 255, 0.3)`
- Text primary: `#FFFFFF` (white)
- Text secondary: `rgba(255, 255, 255, 0.8)`
- Text tertiary: `rgba(255, 255, 255, 0.5)`
- Error: `rgba(239, 68, 68, 0.1)` background with `#FCA5A5` text

**Typography**:
- Headings: `'Instrument Serif', serif`
- Body/UI: `sans-serif` (system font stack)
- Code: `monospace` (Courier for PDF, system monospace for UI)

**Spacing Scale**: Tailwind default (4px base unit)

**Border Radius**:
- Small: `0.5rem` (8px)
- Medium: `1rem` (16px)
- Large: `1.5rem` (24px)
- Full: `9999px` (pill shape)

### Liquid Glass Utility Class

```css
.liquid-glass {
  background: rgba(255, 255, 255, 0.01);
  background-blend-mode: luminosity;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  border: none;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.1);
  overflow: hidden;
  position: relative;
}

.liquid-glass::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1.4px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.45) 0%,
    rgba(255, 255, 255, 0.15) 20%,
    rgba(255, 255, 255, 0) 40%,
    rgba(255, 255, 255, 0) 60%,
    rgba(255, 255, 255, 0.15) 80%,
    rgba(255, 255, 255, 0.45) 100%
  );
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
```

### Custom Animations

```css
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-20px); }
}

@keyframes orbit {
  0% { transform: rotate(0deg) translateX(120px) rotate(0deg); }
  100% { transform: rotate(360deg) translateX(120px) rotate(-360deg); }
}

@keyframes pulse-glow {
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50% { opacity: 0.8; transform: scale(1.1); }
}

.animate-float { animation: float 6s ease-in-out infinite; }
.animate-float-delayed { animation: float 6s ease-in-out 3s infinite; }
.animate-spin-slow { animation: spin 12s linear infinite; }
.animate-orbit { animation: orbit 20s linear infinite; }
.animate-pulse-glow { animation: pulse-glow 4s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
```

### Component Specifications

#### 1. Navigation Bar

**Layout**: Full-width sticky header with max-width container

**Structure**:
```tsx
<nav className="px-6 py-6 w-full">
  <div className="max-w-6xl mx-auto rounded-full px-6 py-3 flex items-center justify-between liquid-glass">
    {/* Logo */}
    {/* Menu Items (hidden on mobile) */}
    {/* CTA Buttons */}
  </div>
</nav>
```

**Responsive Breakpoints**:
- `< 768px`: Hide menu items
- `< 640px`: Hide "Join Waitlist" button

#### 2. Hero Icon Orbit

**Layout**: Centered 256x256px container with absolute positioned elements

**Structure**:
```tsx
<div className="relative w-64 h-64">
  {/* Glow effect */}
  <div className="absolute inset-0 bg-white/5 blur-[100px] rounded-full animate-pulse-glow" />
  
  {/* Center icon */}
  <div className="relative w-32 h-32 rounded-full liquid-glass">
    <Github className="w-16 h-16 text-white" />
    
    {/* Orbiting icons */}
    <div className="absolute inset-0 animate-spin-slow">
      <Terminal className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-float" />
      {/* ... more icons */}
    </div>
    
    {/* Orbiting particles */}
    <div className="absolute inset-0">
      <div className="absolute top-1/2 left-1/2 w-2 h-2 rounded-full bg-white/40 animate-orbit" />
      {/* ... more particles */}
    </div>
  </div>
</div>
```

**Animation Timing**:
- Float: 6s ease-in-out infinite
- Orbit: 15-25s linear infinite
- Spin: 12s linear infinite
- Pulse glow: 4s cubic-bezier infinite

#### 3. URL Input Form

**Layout**: Max-width 576px centered container

**Structure**:
```tsx
<div className="w-full max-w-xl">
  {/* Header with private toggle */}
  <div className="flex items-center justify-between mb-3 px-4">
    <span className="text-xs font-medium text-white/50">REPOSITORY LINK</span>
    <button className="flex items-center gap-1.5 text-xs">
      {isPrivate ? <Lock /> : <Unlock />}
      Private Repo
    </button>
  </div>
  
  {/* Token input (conditional) */}
  {isPrivate && (
    <div className="liquid-glass rounded-full pl-6 pr-2 py-2 flex items-center gap-3">
      <Lock className="w-5 h-5 text-white/40" />
      <input type="password" placeholder="Paste GitHub Personal Access Token" />
    </div>
  )}
  
  {/* URL input */}
  <div className="liquid-glass rounded-full pl-6 pr-2 py-2 flex items-center gap-3">
    <Globe className="w-5 h-5 text-white/40" />
    <input type="text" placeholder="Paste your GitHub repository URL" />
    <button className="bg-white rounded-full p-3 text-black">
      <ArrowRight className="w-5 h-5" />
    </button>
  </div>
</div>
```

**Input States**:
- Default: White/40 icon, white/40 placeholder
- Focus: White/60 icon, white/30 ring
- Disabled: Opacity 50%, no hover effects
- Error: Red-tinted background

#### 4. Progress Tracker

**Layout**: Full-width bar below input form

**Structure**:
```tsx
<div className="w-full mt-6 px-2">
  {/* Progress text */}
  <div className="flex justify-between text-xs text-white/60 mb-2">
    <span className="truncate max-w-[85%]">{progressMsg}</span>
    <span>{progressPercent}%</span>
  </div>
  
  {/* Progress bar */}
  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
    <div 
      className="h-full bg-white transition-all duration-300 rounded-full shadow-[0_0_10px_white]"
      style={{ width: `${progressPercent}%` }}
    />
  </div>
</div>
```

**Progress Messages**:
- "Fetching file tree..." (0%)
- "{current} / {total} — {file_path}" (1-99%)
- "Finalizing output..." (100%)

#### 5. Preview Panel

**Layout**: Max-width 1024px centered container with fixed height

**Structure**:
```tsx
<div className="w-full max-w-4xl liquid-glass rounded-3xl p-8 relative">
  {/* Close button */}
  <button className="absolute top-6 right-6 text-white/50 hover:text-white">
    <X className="w-5 h-5" />
  </button>
  
  {/* Stats header */}
  <div className="flex items-center gap-3 mb-6">
    <div className="bg-white/10 text-white px-4 py-1.5 rounded-full text-sm">
      {repoName}
    </div>
    <div className="text-white/60 text-sm">
      {files} files • {lines.toLocaleString()} lines • {(size / 1024).toFixed(1)} KB
    </div>
  </div>
  
  {/* Preview content */}
  <div className="bg-black/40 border border-white/10 rounded-2xl p-6 h-[400px] overflow-y-auto">
    <pre className="text-white/80 whitespace-pre-wrap font-mono text-sm">
      <span className="text-white font-bold">{repoName}</span>
      {outputText.slice(repoName.length + 1, 5000)}
      {outputText.length > 5000 && <span className="text-white/40">... (truncated)</span>}
    </pre>
  </div>
  
  {/* Download buttons */}
  <div className="flex gap-4 mt-8">
    <button className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10">
      <FileText /> Download .txt
    </button>
    <button className="flex-1 bg-white hover:bg-white/90 text-black">
      <Download /> Download .pdf
    </button>
  </div>
</div>
```

**Scrollbar Styling**:
```css
.preview-content::-webkit-scrollbar {
  width: 8px;
}

.preview-content::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 4px;
}

.preview-content::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 4px;
}

.preview-content::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}
```

#### 6. Error Display

**Layout**: Full-width alert below input form

**Structure**:
```tsx
<div className="w-full mb-4 liquid-glass !bg-red-500/10 border-red-500/20 text-red-300 text-sm py-3 px-4 rounded-2xl flex items-center gap-3">
  <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
  {errorMsg}
</div>
```

**Error Messages**:
- "Invalid GitHub URL format."
- "GitHub Token required for private repositories."
- "{API error message}" or "Could not access repo. Check URL or token."

#### 7. Download Buttons

**Layout**: Two equal-width buttons in flex container

**TXT Button**:
```tsx
<button className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 text-white font-medium py-4 rounded-2xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02]">
  <FileText className="w-5 h-5" />
  Download .txt
</button>
```

**PDF Button**:
```tsx
<button className="flex-1 bg-white hover:bg-white/90 text-black font-semibold py-4 rounded-2xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02] shadow-[0_0_30px_rgba(255,255,255,0.2)]">
  <Download className="w-5 h-5" />
  Download .pdf
</button>
```

**Interaction States**:
- Default: Subtle background, white text (TXT) / white background, black text (PDF)
- Hover: Scale 1.02, increased opacity
- Active: Scale 0.98
- Focus: White/30 ring

### Responsive Design

**Breakpoints**:
- `sm`: 640px
- `md`: 768px
- `lg`: 1024px
- `xl`: 1280px

**Mobile Optimizations** (< 768px):
- Hide navigation menu items
- Stack download buttons vertically
- Reduce hero icon size to 192px
- Reduce heading font size to 3rem
- Increase touch target sizes to 44x44px minimum

**Tablet Optimizations** (768px - 1024px):
- Show navigation menu items
- Maintain side-by-side download buttons
- Full hero icon size (256px)
- Medium heading font size (4.5rem)

**Desktop Optimizations** (> 1024px):
- Full navigation with all items
- Maximum container widths applied
- Large heading font size (6rem)
- Enhanced hover effects

### Accessibility

**Keyboard Navigation**:
- Tab order: URL input → Token input (if visible) → Convert button → Download buttons
- Enter key in URL input triggers conversion
- Escape key closes preview panel

**Screen Reader Support**:
- Semantic HTML elements (nav, main, footer)
- ARIA labels for icon-only buttons
- ARIA live regions for progress updates
- Alt text for decorative elements set to empty string

**Focus Indicators**:
- Visible focus rings on all interactive elements
- High contrast focus states (white/30 ring)
- Focus-within states for input containers

**Color Contrast**:
- Text on background: 15:1 (white on black)
- Secondary text: 8:1 (white/80 on black)
- Error text: 4.5:1 minimum (red-300 on red-500/10)

## State Management

### State Architecture

**Approach**: React useState hooks for local component state

**Rationale**:
- Single component application (no prop drilling)
- No complex state interactions
- No need for global state management
- Simple, predictable state updates

### State Variables

```typescript
// Input state
const [url, setUrl] = useState<string>('');
const [isPrivate, setIsPrivate] = useState<boolean>(false);
const [token, setToken] = useState<string>('');

// Status state
const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
const [errorMsg, setErrorMsg] = useState<string>('');

// Progress state
const [progressMsg, setProgressMsg] = useState<string>('');
const [progressPercent, setProgressPercent] = useState<number>(0);

// Output state
const [outputText, setOutputText] = useState<string>('');
const [repoName, setRepoName] = useState<string>('');
const [outputStats, setOutputStats] = useState<OutputStats>({ files: 0, lines: 0, size: 0 });
```

### State Transitions

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Loading: User clicks Convert
    Loading --> Success: Conversion completes
    Loading --> Error: Conversion fails
    Success --> Idle: User clicks Close
    Error --> Idle: User starts new conversion
    Error --> Loading: User retries
```

**State Transition Rules**:

1. **Idle → Loading**:
   - Trigger: User clicks convert button
   - Actions: Validate inputs, clear previous errors, reset progress
   - Conditions: URL is not empty, token provided if private mode

2. **Loading → Success**:
   - Trigger: All files processed successfully
   - Actions: Set output text, calculate stats, display preview
   - Conditions: At least one file successfully fetched

3. **Loading → Error**:
   - Trigger: API error or validation failure
   - Actions: Set error message, stop loading, preserve inputs
   - Conditions: Network error, invalid URL, authentication failure

4. **Success → Idle**:
   - Trigger: User clicks close button
   - Actions: Clear output, reset stats, preserve inputs
   - Conditions: None

5. **Error → Idle**:
   - Trigger: User starts new conversion
   - Actions: Clear error message, reset progress
   - Conditions: None

### State Persistence

**Session Persistence**: None
- All state cleared on page refresh
- No localStorage or sessionStorage usage
- Token never persisted for security

**Input Preservation**:
- URL and token preserved after success/error
- Allows quick retry without re-entering
- Cleared only on manual user action

### Side Effects

**useEffect Hooks**:

1. **Video Animation**:
```typescript
useEffect(() => {
  // Manage video fade in/out and looping
  // Cleanup: Remove event listeners, cancel animation frames
}, []);
```

**No other side effects** - all state updates are synchronous and triggered by user actions or API responses.

## Error Handling

### Error Categories

#### 1. Input Validation Errors

**Empty URL**:
- Detection: Check `url.trim().length === 0` before conversion
- Handling: Disable convert button
- User feedback: Button remains disabled

**Invalid URL Format**:
- Detection: `parseGithubUrl()` returns null
- Handling: Set status to 'error', display error message
- User feedback: "Invalid GitHub URL format."
- Recovery: User corrects URL and retries

**Missing Token for Private Repo**:
- Detection: `isPrivate === true && token.trim().length === 0`
- Handling: Set status to 'error', display error message
- User feedback: "GitHub Token required for private repositories."
- Recovery: User enters token and retries

#### 2. API Errors

**Network Errors**:
- Detection: Fetch throws exception
- Handling: Catch exception, set error status
- User feedback: "Could not access repo. Check URL or token."
- Recovery: User checks connection and retries

**Authentication Errors** (401):
- Detection: Response status 401
- Handling: Parse error message from API response
- User feedback: API error message (e.g., "Bad credentials")
- Recovery: User provides valid token

**Not Found Errors** (404):
- Detection: Response status 404
- Handling: Parse error message from API response
- User feedback: API error message (e.g., "Not Found")
- Recovery: User corrects URL

**Rate Limit Errors** (403):
- Detection: Response status 403 with rate limit message
- Handling: Parse error message from API response
- User feedback: API error message (e.g., "API rate limit exceeded")
- Recovery: User waits or provides authentication token

**Server Errors** (5xx):
- Detection: Response status >= 500
- Handling: Parse error message or use status text
- User feedback: "GitHub API error: {statusText}"
- Recovery: User retries later

#### 3. Content Processing Errors

**Non-UTF-8 Files**:
- Detection: TextDecoder throws exception
- Handling: Catch exception, return null for that file
- User feedback: None (silent skip)
- Recovery: Automatic (continue with next file)

**Empty Files**:
- Detection: Content is empty string or null
- Handling: Skip file, don't add to output
- User feedback: None (silent skip)
- Recovery: Automatic (continue with next file)

**Large Files**:
- Detection: None (GitHub API handles this)
- Handling: Process normally
- User feedback: Progress updates
- Recovery: N/A

### Error Handling Strategy

**Fail Fast for Critical Errors**:
- URL parsing failures
- Authentication failures
- File tree fetch failures

**Graceful Degradation for Non-Critical Errors**:
- Individual file fetch failures
- Content decoding failures
- Empty or binary files

**Error Propagation**:
```typescript
// Critical errors propagate to UI
try {
  const files = await fetchFileTree(...);
} catch (err: any) {
  setErrorMsg(err.message || 'Could not access repo. Check URL or token.');
  setStatus('error');
  return;  // Stop conversion
}

// Non-critical errors return null
try {
  const content = await fetchFileContent(...);
  if (!content) {
    // Skip this file, continue with next
    continue;
  }
} catch (err) {
  console.error(`Failed to fetch ${path}:`, err);
  // Continue with next file
}
```

### Error Display

**Visual Design**:
- Red-tinted liquid glass panel
- Alert icon (AlertCircle from Lucide)
- Red-300 text color
- Positioned above input form

**Error Message Format**:
- Short, actionable messages
- No technical jargon
- Clear next steps implied

**Error Persistence**:
- Errors cleared when new conversion starts
- Errors persist until user takes action
- No automatic dismissal

### Logging and Debugging

**Console Logging**:
- Individual file fetch failures logged to console
- API errors logged with full error object
- No sensitive data (tokens) logged

**Error Context**:
- File path included in file fetch errors
- API endpoint included in API errors
- User inputs NOT included in logs (privacy)

## Performance Considerations

### Optimization Strategies

#### 1. Sequential File Processing

**Rationale**:
- Avoids overwhelming GitHub API with concurrent requests
- Provides accurate progress tracking
- Reduces memory usage (one file at a time)
- Prevents rate limit issues

**Implementation**:
```typescript
for (let i = 0; i < files.length; i++) {
  const file = files[i];
  // Update progress
  setProgressMsg(`${i + 1} / ${files.length} — ${file.path}`);
  setProgressPercent(Math.round(((i) / files.length) * 100));
  
  // Fetch file content
  const content = await fetchFileContent(...);
  
  // Process content
  if (content !== null) {
    combinedText += formatFile(file.path, content);
  }
}
```

**Trade-offs**:
- Slower than parallel processing
- Better progress feedback
- Lower memory footprint
- More reliable (no race conditions)

#### 2. Memory Management

**String Concatenation**:
- Use string concatenation (not array join) for simplicity
- Modern JS engines optimize string concatenation
- Memory released after conversion completes

**Blob Creation**:
- Create blobs only when download triggered
- Revoke object URLs immediately after use
- No persistent blob storage

**Component State**:
- Clear output text when starting new conversion
- No accumulation of previous conversions
- Token cleared from memory when appropriate

#### 3. Preview Truncation

**Rationale**:
- Large outputs (>5000 chars) slow down rendering
- Full content available in downloads
- Improves perceived performance

**Implementation**:
```typescript
<pre>
  {outputText.slice(0, 5000)}
  {outputText.length > 5000 && <span>... (truncated)</span>}
</pre>
```

#### 4. Progress Updates

**Throttling**: Update progress after each file (not throttled)
- Provides accurate feedback
- Minimal performance impact (state updates are fast)
- No need for debouncing or throttling

**Batching**: React automatically batches state updates
- Multiple setState calls in same function batched
- Single re-render per batch
- No manual optimization needed

### Performance Metrics

**Target Metrics**:
- Time to first byte (API): < 500ms
- File processing rate: 5-10 files/second
- UI responsiveness: 60fps during animations
- Memory usage: < 100MB for typical repositories

**Bottlenecks**:
1. **GitHub API latency**: 100-300ms per file request
2. **Base64 decoding**: Negligible (< 1ms per file)
3. **String concatenation**: Negligible (< 1ms per file)
4. **PDF generation**: 1-5 seconds for large outputs

**Optimization Opportunities** (not implemented):
- Parallel file fetching with concurrency limit
- Web Workers for base64 decoding
- Streaming PDF generation
- IndexedDB caching for repeated conversions

### Browser Compatibility

**Minimum Requirements**:
- ES2020 support (async/await, optional chaining)
- Fetch API
- TextDecoder API
- Blob API
- URL.createObjectURL API
- CSS backdrop-filter support

**Supported Browsers**:
- Chrome/Edge 88+
- Firefox 94+
- Safari 15.4+
- Opera 74+

**Polyfills**: None required for target browsers

**Progressive Enhancement**:
- Backdrop blur degrades gracefully (no blur on unsupported browsers)
- Animations disabled if prefers-reduced-motion
- Fallback fonts if custom fonts fail to load

## Security Considerations

### Authentication and Authorization

**Token Storage**:
- Tokens stored only in React component state (memory)
- Never persisted to localStorage, sessionStorage, or cookies
- Cleared when component unmounts
- Not logged to console or error tracking

**Token Transmission**:
- Tokens sent only to api.github.com via HTTPS
- Included in Authorization header (not URL parameters)
- No token exposure in browser history or logs

**Token Scope Requirements**:
- Public repositories: No token required
- Private repositories: Token with `repo` scope
- Recommended: Fine-grained personal access token with read-only repository access

### Cross-Origin Security

**CORS**:
- GitHub API supports CORS for browser requests
- No proxy server required
- Requests made directly from browser to api.github.com

**Content Security Policy**:
```http
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: https:;
  connect-src 'self' https://api.github.com;
  media-src 'self' https://d8j0ntlcm91z4.cloudfront.net;
```

### Input Validation and Sanitization

**URL Validation**:
```typescript
// Regex validation for GitHub URL format
const match = url.match(/github\.com\/([^\/]+)\/([^\/\s?#]+)/);
if (!match) {
  // Reject invalid URLs
  return null;
}
```

**Path Traversal Prevention**:
- File paths come from GitHub API (trusted source)
- No user-provided file paths
- No local file system access

**XSS Prevention**:
- React automatically escapes text content
- No dangerouslySetInnerHTML usage
- No eval() or Function() constructor usage
- User input never executed as code

### Data Privacy

**No Server-Side Storage**:
- All processing occurs client-side
- No data sent to backend servers
- No analytics or tracking (in this implementation)

**No Persistent Storage**:
- No localStorage or sessionStorage usage
- No IndexedDB usage
- No cookies set

**User Data**:
- Repository contents processed in-memory only
- Cleared when user closes tab or starts new conversion
- Not shared with third parties

### Dependency Security

**Third-Party Libraries**:
- React 19.2.6: Maintained by Meta, regular security updates
- jsPDF 4.2.1: Mature library, no known vulnerabilities
- Lucide React 1.16.0: Icon library, no security concerns
- Tailwind CSS 3.4.19: Build-time only, no runtime security impact

**Supply Chain Security**:
- Use npm audit to check for vulnerabilities
- Pin exact versions in package.json
- Review dependency updates before upgrading
- Use package-lock.json for reproducible builds

### Rate Limiting and Abuse Prevention

**GitHub API Rate Limits**:
- Unauthenticated: 60 requests/hour per IP
- Authenticated: 5000 requests/hour per token
- No client-side rate limit enforcement
- Rely on GitHub API to enforce limits

**Abuse Prevention**:
- No automated conversion (user must click button)
- No batch processing of multiple repositories
- No caching or storage of results
- Sequential processing prevents API flooding

### Error Information Disclosure

**Error Messages**:
- Display user-friendly error messages
- Include GitHub API error messages (safe to display)
- Do not expose internal implementation details
- Do not log sensitive data (tokens, full URLs)

**Stack Traces**:
- Not displayed to users
- Logged to console for debugging (development only)
- No error reporting service (in this implementation)



## Testing Strategy

### Testing Approach Overview

RepoToTXT is a client-side web application with a mix of pure functions, API integration, UI components, and browser API interactions. The testing strategy uses a **hybrid approach**:

1. **Property-Based Testing**: For pure transformation functions with universal properties
2. **Unit Testing**: For specific examples, edge cases, and mocked API interactions
3. **Integration Testing**: For GitHub API integration and end-to-end workflows
4. **UI Testing**: For component rendering and user interactions

### Property-Based Testing Applicability Assessment

**Functions Suitable for PBT**:
- ✅ `parseGithubUrl()`: URL parsing with various input formats
- ✅ `decodeBase64Utf8()`: Base64 decoding round-trip properties
- ✅ File filtering logic: Exclusion rules across various file paths
- ✅ Output formatting: Structure preservation across various inputs

**Functions NOT Suitable for PBT**:
- ❌ `fetchFileTree()`: External API call (use integration tests)
- ❌ `fetchFileContent()`: External API call (use integration tests)
- ❌ UI components: Rendering and interaction (use component tests)
- ❌ Download functions: Browser API side effects (use unit tests with mocks)
- ❌ State management: React hooks (use component tests)

**Conclusion**: Property-based testing is appropriate for the **core utility functions** but not for API integration, UI components, or side effects. The majority of testing will use example-based unit tests and integration tests.

### Testing Framework Selection

**Unit & Property-Based Testing**:
- **Framework**: Vitest (fast, Vite-native, ESM support)
- **PBT Library**: fast-check (TypeScript-native, comprehensive generators)
- **Assertions**: Vitest built-in assertions
- **Mocking**: Vitest mocking utilities

**Component Testing**:
- **Framework**: React Testing Library
- **Utilities**: @testing-library/user-event for interactions
- **Assertions**: @testing-library/jest-dom matchers

**Integration Testing**:
- **Approach**: Mock GitHub API responses using MSW (Mock Service Worker)
- **Scope**: End-to-end conversion workflows with realistic data

### Test Organization

```
src/
├── lib/
│   ├── github.ts
│   ├── github.test.ts          # Unit tests
│   └── github.property.test.ts # Property-based tests
├── App.tsx
├── App.test.tsx                # Component tests
└── App.integration.test.tsx    # Integration tests
```

### Unit Testing Strategy

**Coverage Targets**:
- Core utility functions: 100% line coverage
- API client functions: 90% line coverage (excluding error paths)
- Component logic: 80% line coverage
- Overall: 85% line coverage

**Test Categories**:

1. **URL Parsing Tests**:
```typescript
describe('parseGithubUrl', () => {
  it('should parse standard GitHub URL', () => {
    expect(parseGithubUrl('https://github.com/owner/repo'))
      .toEqual({ owner: 'owner', repo: 'repo' });
  });
  
  it('should parse URL without protocol', () => {
    expect(parseGithubUrl('github.com/owner/repo'))
      .toEqual({ owner: 'owner', repo: 'repo' });
  });
  
  it('should remove .git suffix', () => {
    expect(parseGithubUrl('https://github.com/owner/repo.git'))
      .toEqual({ owner: 'owner', repo: 'repo' });
  });
  
  it('should return null for invalid URL', () => {
    expect(parseGithubUrl('not-a-github-url')).toBeNull();
  });
  
  it('should ignore query parameters', () => {
    expect(parseGithubUrl('https://github.com/owner/repo?tab=readme'))
      .toEqual({ owner: 'owner', repo: 'repo' });
  });
});
```

2. **File Filtering Tests**:
```typescript
describe('File Filtering', () => {
  it('should exclude binary files', () => {
    const files = [
      { path: 'image.png', type: 'blob' },
      { path: 'code.ts', type: 'blob' }
    ];
    const filtered = applyFileFilter(files);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].path).toBe('code.ts');
  });
  
  it('should exclude node_modules directory', () => {
    const files = [
      { path: 'node_modules/package/index.js', type: 'blob' },
      { path: 'src/index.ts', type: 'blob' }
    ];
    const filtered = applyFileFilter(files);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].path).toBe('src/index.ts');
  });
  
  it('should exclude minified files', () => {
    const files = [
      { path: 'bundle.min.js', type: 'blob' },
      { path: 'app.js', type: 'blob' }
    ];
    const filtered = applyFileFilter(files);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].path).toBe('app.js');
  });
});
```

3. **Base64 Decoding Tests**:
```typescript
describe('decodeBase64Utf8', () => {
  it('should decode simple ASCII text', () => {
    const encoded = btoa('hello world');
    expect(decodeBase64Utf8(encoded)).toBe('hello world');
  });
  
  it('should decode UTF-8 text with special characters', () => {
    const text = 'Hello 世界 🌍';
    const encoded = btoa(unescape(encodeURIComponent(text)));
    expect(decodeBase64Utf8(encoded)).toBe(text);
  });
  
  it('should preserve whitespace and line breaks', () => {
    const text = 'line 1\n  line 2\n    line 3';
    const encoded = btoa(text);
    expect(decodeBase64Utf8(encoded)).toBe(text);
  });
});
```

4. **Output Formatting Tests**:
```typescript
describe('Output Formatting', () => {
  it('should format single file correctly', () => {
    const output = formatOutput('repo-name', [
      { path: 'file.ts', content: 'const x = 1;' }
    ]);
    expect(output).toBe('repo-name\n\nfile.ts\n    const x = 1;\n');
  });
  
  it('should indent all content lines with 4 spaces', () => {
    const output = formatOutput('repo', [
      { path: 'file.ts', content: 'line1\nline2\nline3' }
    ]);
    const lines = output.split('\n');
    expect(lines[2]).toBe('    line1');
    expect(lines[3]).toBe('    line2');
    expect(lines[4]).toBe('    line3');
  });
  
  it('should separate files with blank lines', () => {
    const output = formatOutput('repo', [
      { path: 'file1.ts', content: 'a' },
      { path: 'file2.ts', content: 'b' }
    ]);
    expect(output).toContain('\n\nfile1.ts\n');
    expect(output).toContain('\n\nfile2.ts\n');
  });
});
```

5. **API Client Tests** (with mocks):
```typescript
describe('fetchFileTree', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  
  it('should fetch file tree successfully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tree: [
          { path: 'file.ts', type: 'blob' },
          { path: 'image.png', type: 'blob' }
        ]
      })
    });
    
    const files = await fetchFileTree('owner', 'repo');
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe('file.ts');
  });
  
  it('should include Authorization header when token provided', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ tree: [] })
    });
    
    await fetchFileTree('owner', 'repo', 'token123');
    
    expect(global.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Authorization': 'Bearer token123'
        })
      })
    );
  });
  
  it('should throw error on API failure', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      statusText: 'Not Found',
      json: async () => ({ message: 'Repository not found' })
    });
    
    await expect(fetchFileTree('owner', 'repo'))
      .rejects.toThrow('Repository not found');
  });
});
```

### Property-Based Testing Strategy

**PBT Configuration**:
- Minimum 100 iterations per property test
- Seed-based reproducibility for failed tests
- Shrinking enabled for minimal counterexamples

**Property Test 1: URL Parsing Robustness**

*For any* string that matches the GitHub URL pattern, parsing should extract valid owner and repo names.

```typescript
import fc from 'fast-check';

describe('parseGithubUrl properties', () => {
  it('should extract owner and repo from any valid GitHub URL', () => {
    fc.assert(
      fc.property(
        fc.record({
          protocol: fc.constantFrom('https://', 'http://', ''),
          owner: fc.stringOf(fc.char().filter(c => /[a-zA-Z0-9-]/.test(c)), { minLength: 1, maxLength: 39 }),
          repo: fc.stringOf(fc.char().filter(c => /[a-zA-Z0-9-_.]/.test(c)), { minLength: 1, maxLength: 100 }),
          suffix: fc.constantFrom('', '.git'),
          query: fc.constantFrom('', '?tab=readme', '?foo=bar'),
          fragment: fc.constantFrom('', '#section')
        }),
        ({ protocol, owner, repo, suffix, query, fragment }) => {
          const url = `${protocol}github.com/${owner}/${repo}${suffix}${query}${fragment}`;
          const result = parseGithubUrl(url);
          
          expect(result).not.toBeNull();
          expect(result!.owner).toBe(owner);
          expect(result!.repo).toBe(repo);
        }
      ),
      { numRuns: 100 }
    );
  });
  
  it('should return null for any non-GitHub URL', () => {
    fc.assert(
      fc.property(
        fc.string().filter(s => !s.includes('github.com')),
        (url) => {
          expect(parseGithubUrl(url)).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.6**

**Property Test 2: Base64 Decoding Round-Trip**

*For any* valid UTF-8 string, encoding to base64 and then decoding should return the original string.

```typescript
describe('decodeBase64Utf8 properties', () => {
  it('should round-trip any UTF-8 string', () => {
    fc.assert(
      fc.property(
        fc.unicodeString(),
        (text) => {
          // Encode using browser's btoa (requires ASCII, so use TextEncoder)
          const bytes = new TextEncoder().encode(text);
          const binString = Array.from(bytes, b => String.fromCharCode(b)).join('');
          const encoded = btoa(binString);
          
          // Decode using our function
          const decoded = decodeBase64Utf8(encoded);
          
          expect(decoded).toBe(text);
        }
      ),
      { numRuns: 100 }
    );
  });
  
  it('should preserve whitespace in any string', () => {
    fc.assert(
      fc.property(
        fc.string(),
        (text) => {
          const encoded = btoa(text);
          const decoded = decodeBase64Utf8(encoded);
          
          // Count whitespace characters
          const originalWhitespace = (text.match(/\s/g) || []).length;
          const decodedWhitespace = (decoded.match(/\s/g) || []).length;
          
          expect(decodedWhitespace).toBe(originalWhitespace);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Validates: Requirements 13.1, 13.2, 13.3, 13.5**

**Property Test 3: File Filtering Consistency**

*For any* file path, the filtering decision should be consistent and deterministic.

```typescript
describe('File filtering properties', () => {
  it('should consistently filter the same path', () => {
    fc.assert(
      fc.property(
        fc.record({
          path: fc.array(fc.stringOf(fc.char().filter(c => /[a-zA-Z0-9-_.]/.test(c)), { minLength: 1 }), { minLength: 1 }),
          ext: fc.constantFrom('.ts', '.js', '.png', '.jpg', '.min.js', '.lock')
        }),
        ({ path, ext }) => {
          const filePath = path.join('/') + ext;
          const file = { path: filePath, type: 'blob' };
          
          const result1 = shouldIncludeFile(file);
          const result2 = shouldIncludeFile(file);
          
          expect(result1).toBe(result2);
        }
      ),
      { numRuns: 100 }
    );
  });
  
  it('should exclude all files in excluded directories', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('node_modules', 'dist', 'build', '.git', 'coverage'),
        fc.array(fc.stringOf(fc.char().filter(c => /[a-zA-Z0-9-_.]/.test(c)), { minLength: 1 })),
        (excludedDir, pathSegments) => {
          const filePath = [excludedDir, ...pathSegments, 'file.ts'].join('/');
          const file = { path: filePath, type: 'blob' };
          
          expect(shouldIncludeFile(file)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**

**Property Test 4: Output Formatting Structure**

*For any* list of files, the output should maintain consistent structure with proper indentation.

```typescript
describe('Output formatting properties', () => {
  it('should indent all content lines with exactly 4 spaces', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.array(fc.record({
          path: fc.string({ minLength: 1 }),
          content: fc.string()
        }), { minLength: 1 }),
        (repoName, files) => {
          const output = formatOutput(repoName, files);
          const lines = output.split('\n');
          
          // Find all content lines (lines after file paths)
          let inContent = false;
          for (const line of lines) {
            if (line && !line.startsWith(' ') && line !== repoName) {
              inContent = true;
              continue;
            }
            if (inContent && line) {
              expect(line.startsWith('    ')).toBe(true);
            }
            if (line === '') {
              inContent = false;
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  it('should always start with repository name', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.array(fc.record({
          path: fc.string({ minLength: 1 }),
          content: fc.string()
        })),
        (repoName, files) => {
          const output = formatOutput(repoName, files);
          expect(output.startsWith(repoName + '\n')).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Integration Testing Strategy

**Scope**: End-to-end conversion workflows with mocked GitHub API

**Setup**: Use MSW (Mock Service Worker) to intercept and mock API requests

**Test Scenarios**:

1. **Successful Public Repository Conversion**:
```typescript
describe('Public repository conversion', () => {
  beforeAll(() => {
    setupMockGitHubAPI();
  });
  
  it('should convert public repository without token', async () => {
    const { getByPlaceholderText, getByRole, findByText } = render(<App />);
    
    const input = getByPlaceholderText('Paste your GitHub repository URL');
    await userEvent.type(input, 'https://github.com/owner/repo');
    
    const button = getByRole('button', { name: /convert/i });
    await userEvent.click(button);
    
    // Wait for success state
    await findByText(/files •/);
    
    // Verify output displayed
    expect(screen.getByText('owner/repo')).toBeInTheDocument();
  });
});
```

2. **Private Repository with Token**:
```typescript
it('should convert private repository with valid token', async () => {
  const { getByText, getByPlaceholderText, getByRole, findByText } = render(<App />);
  
  // Enable private mode
  await userEvent.click(getByText('Private Repo'));
  
  // Enter token
  const tokenInput = getByPlaceholderText(/token/i);
  await userEvent.type(tokenInput, 'ghp_validtoken123');
  
  // Enter URL
  const urlInput = getByPlaceholderText(/repository URL/i);
  await userEvent.type(urlInput, 'https://github.com/owner/private-repo');
  
  // Convert
  await userEvent.click(getByRole('button', { name: /convert/i }));
  
  // Verify success
  await findByText(/files •/);
});
```

3. **Error Handling**:
```typescript
it('should display error for invalid URL', async () => {
  const { getByPlaceholderText, getByRole, findByText } = render(<App />);
  
  const input = getByPlaceholderText(/repository URL/i);
  await userEvent.type(input, 'not-a-github-url');
  
  await userEvent.click(getByRole('button', { name: /convert/i }));
  
  await findByText('Invalid GitHub URL format.');
});

it('should display error for missing token in private mode', async () => {
  const { getByText, getByPlaceholderText, getByRole, findByText } = render(<App />);
  
  await userEvent.click(getByText('Private Repo'));
  
  const input = getByPlaceholderText(/repository URL/i);
  await userEvent.type(input, 'https://github.com/owner/repo');
  
  await userEvent.click(getByRole('button', { name: /convert/i }));
  
  await findByText('GitHub Token required for private repositories.');
});
```

4. **Progress Tracking**:
```typescript
it('should show progress during conversion', async () => {
  const { getByPlaceholderText, getByRole, findByText } = render(<App />);
  
  const input = getByPlaceholderText(/repository URL/i);
  await userEvent.type(input, 'https://github.com/owner/large-repo');
  
  await userEvent.click(getByRole('button', { name: /convert/i }));
  
  // Verify progress messages appear
  await findByText('Fetching file tree...');
  await findByText(/\d+ \/ \d+ —/);
  await findByText('Finalizing output...');
});
```

5. **Download Functionality**:
```typescript
it('should download TXT file', async () => {
  const { getByText } = render(<App />);
  
  // ... perform conversion ...
  
  const downloadButton = getByText('Download .txt');
  await userEvent.click(downloadButton);
  
  // Verify download triggered (check for blob URL creation)
  expect(URL.createObjectURL).toHaveBeenCalled();
  expect(URL.revokeObjectURL).toHaveBeenCalled();
});

it('should download PDF file', async () => {
  const { getByText } = render(<App />);
  
  // ... perform conversion ...
  
  const downloadButton = getByText('Download .pdf');
  await userEvent.click(downloadButton);
  
  // Verify jsPDF called
  expect(jsPDF).toHaveBeenCalled();
});
```

### Component Testing Strategy

**Scope**: Individual UI components and user interactions

**Test Categories**:

1. **Input Validation**:
- Convert button disabled when URL empty
- Token input appears when private mode enabled
- Enter key triggers conversion

2. **State Transitions**:
- Idle → Loading → Success flow
- Idle → Loading → Error flow
- Success → Idle (reset)

3. **Visual Feedback**:
- Loading spinner appears during conversion
- Progress bar updates correctly
- Error messages display with correct styling

4. **Accessibility**:
- Keyboard navigation works correctly
- Focus management during state transitions
- ARIA labels present on icon-only buttons

### Test Coverage Goals

**Overall Coverage**: 85%

**By Component**:
- `github.ts` utility functions: 100%
- `App.tsx` component logic: 80%
- Integration workflows: 90%

**Coverage Exclusions**:
- Video animation logic (visual, hard to test)
- Third-party library code (jsPDF internals)
- Browser API implementations (Blob, URL.createObjectURL)

### Continuous Integration

**CI Pipeline**:
1. Run linter (ESLint)
2. Run type checker (TypeScript)
3. Run unit tests (Vitest)
4. Run property-based tests (fast-check)
5. Run integration tests (React Testing Library)
6. Generate coverage report
7. Fail if coverage < 85%

**Test Execution Time**:
- Unit tests: < 5 seconds
- Property tests: < 30 seconds (100 iterations each)
- Integration tests: < 10 seconds
- Total: < 45 seconds

### Manual Testing Checklist

**Functional Testing**:
- [ ] Convert public repository successfully
- [ ] Convert private repository with token
- [ ] Handle invalid URL gracefully
- [ ] Handle missing token error
- [ ] Handle API rate limit error
- [ ] Handle network error
- [ ] Display progress accurately
- [ ] Show correct statistics
- [ ] Preview output correctly
- [ ] Download TXT file
- [ ] Download PDF file
- [ ] Reset state after conversion

**UI/UX Testing**:
- [ ] Liquid glass effects render correctly
- [ ] Animations smooth at 60fps
- [ ] Responsive design works on mobile
- [ ] Responsive design works on tablet
- [ ] Responsive design works on desktop
- [ ] Keyboard navigation works
- [ ] Focus indicators visible
- [ ] Error messages readable
- [ ] Loading states clear

**Browser Compatibility**:
- [ ] Chrome/Edge 88+
- [ ] Firefox 94+
- [ ] Safari 15.4+
- [ ] Opera 74+

**Performance Testing**:
- [ ] Small repo (< 10 files) converts in < 5 seconds
- [ ] Medium repo (10-100 files) converts in < 30 seconds
- [ ] Large repo (100-500 files) converts in < 2 minutes
- [ ] Memory usage stays < 100MB
- [ ] No memory leaks after multiple conversions

**Security Testing**:
- [ ] Token not logged to console
- [ ] Token not persisted to storage
- [ ] Token cleared after conversion
- [ ] No XSS vulnerabilities
- [ ] CSP headers enforced
- [ ] HTTPS used for API requests

