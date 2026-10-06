# Component Wiring Diagram: RepoToTXT

## Complete Integration Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              USER INTERFACE                                  │
│                                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ URL Input    │  │ Token Input  │  │ Private      │  │ Convert      │   │
│  │ (text)       │  │ (password)   │  │ Toggle       │  │ Button       │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
│         │                 │                 │                 │             │
│         │ onChange        │ onChange        │ onClick         │ onClick     │
│         ▼                 ▼                 ▼                 ▼             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                      STATE MANAGEMENT                                 │  │
│  │  • url: string                    • progressMsg: string              │  │
│  │  • token: string                  • progressPercent: number          │  │
│  │  • isPrivate: boolean             • outputText: string               │  │
│  │  • status: 'idle' | 'loading'     • repoName: string                 │  │
│  │           | 'success' | 'error'   • outputStats: {files, lines, size}│  │
│  │  • errorMsg: string                                                   │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│         │                                                                    │
│         │ State drives UI rendering                                         │
│         ▼                                                                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ Progress     │  │ Error        │  │ Preview      │  │ Download     │   │
│  │ Tracker      │  │ Display      │  │ Panel        │  │ Buttons      │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────┬───────┘   │
│                                                                 │             │
└─────────────────────────────────────────────────────────────────┼───────────┘
                                                                  │
                                                                  │ onClick
                                                                  ▼
                                                         ┌─────────────────┐
                                                         │ Export Manager  │
                                                         │ • downloadTxt() │
                                                         │ • downloadPdf() │
                                                         └─────────────────┘
                                                                  │
                                                                  ▼
                                                         ┌─────────────────┐
                                                         │ Browser APIs    │
                                                         │ • Blob          │
                                                         │ • URL.create... │
                                                         │ • jsPDF         │
                                                         └─────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                        CONVERSION ORCHESTRATION                              │
│                          (handleConvert)                                     │
│                                                                              │
│  1. Validate inputs                                                          │
│     ├─ Check URL not empty                                                   │
│     ├─ Parse GitHub URL → parseGithubUrl()                                   │
│     └─ Check token if private mode                                           │
│                                                                              │
│  2. Set loading state                                                        │
│     ├─ setStatus('loading')                                                  │
│     ├─ setErrorMsg('')                                                       │
│     ├─ setProgressPercent(0)                                                 │
│     └─ setProgressMsg('Fetching file tree...')                               │
│                                                                              │
│  3. Fetch file tree → fetchFileTree()                                        │
│     └─ Returns filtered list of files                                        │
│                                                                              │
│  4. Process files sequentially                                               │
│     ├─ FOR EACH file:                                                        │
│     │   ├─ Update progress → setProgressMsg(), setProgressPercent()          │
│     │   ├─ Fetch content → fetchFileContent()                                │
│     │   ├─ Format output (repo name, file path, indented content)            │
│     │   └─ Calculate stats (lines, size)                                     │
│     └─ Build combinedText string                                             │
│                                                                              │
│  5. Finalize output                                                          │
│     ├─ setProgressPercent(100)                                               │
│     ├─ setProgressMsg('Finalizing output...')                                │
│     ├─ setOutputText(combinedText)                                           │
│     ├─ setRepoName(repo)                                                     │
│     ├─ setOutputStats({files, lines, size})                                  │
│     └─ setStatus('success')                                                  │
│                                                                              │
│  6. Error handling                                                           │
│     └─ CATCH errors → setErrorMsg(), setStatus('error')                      │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Calls
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         GITHUB API CLIENT                                    │
│                        (src/lib/github.ts)                                   │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ parseGithubUrl(url: string): RepoInfo | null                       │    │
│  │  • Regex match: github.com/{owner}/{repo}                          │    │
│  │  • Remove .git suffix                                              │    │
│  │  • Return {owner, repo} or null                                    │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ fetchFileTree(owner, repo, token?): Promise<GithubFile[]>          │    │
│  │  • GET /repos/{owner}/{repo}/git/trees/HEAD?recursive=1            │    │
│  │  • Include Authorization: Bearer {token} if provided               │    │
│  │  • Filter files using shouldIncludeFile()                          │    │
│  │  • Return array of file objects                                    │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ shouldIncludeFile(file: GithubFile): boolean                       │    │
│  │  • Check file.type === 'blob'                                      │    │
│  │  • Exclude binary extensions (SKIP_EXT regex)                      │    │
│  │  • Exclude directories (SKIP_DIRS array)                           │    │
│  │  • Return true if file should be included                          │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ fetchFileContent(owner, repo, path, token?): Promise<string|null>  │    │
│  │  • GET /repos/{owner}/{repo}/contents/{path}                       │    │
│  │  • Include Authorization: Bearer {token} if provided               │    │
│  │  • Decode base64 content → decodeBase64Utf8()                      │    │
│  │  • Return UTF-8 text or null on error                              │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                    │                                         │
│                                    ▼                                         │
│  ┌────────────────────────────────────────────────────────────────────┐    │
│  │ decodeBase64Utf8(base64: string): string                           │    │
│  │  • Remove newlines from base64 string                              │    │
│  │  • Decode using atob()                                             │    │
│  │  • Convert to Uint8Array                                           │    │
│  │  • Decode to UTF-8 using TextDecoder                               │    │
│  │  • Return decoded text                                             │    │
│  └────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ HTTP Requests
                                    ▼
                          ┌──────────────────────┐
                          │   GitHub REST API    │
                          │   api.github.com     │
                          └──────────────────────┘
```

## Data Flow Diagram

```
USER INPUT                    STATE                      API CLIENT
──────────                    ─────                      ──────────

URL: "github.com/user/repo"
  │
  ├─ onChange ──────────────▶ setUrl(value)
  │
  └─ onClick Convert ────────▶ handleConvert()
                                    │
                                    ├─ parseGithubUrl(url)
                                    │     │
                                    │     └─▶ {owner: "user", repo: "repo"}
                                    │
                                    ├─ setStatus('loading')
                                    ├─ setProgressMsg('Fetching...')
                                    │
                                    ├─ fetchFileTree(owner, repo, token)
                                    │     │
                                    │     ├─▶ GET /repos/user/repo/git/trees/HEAD?recursive=1
                                    │     │
                                    │     └─▶ [{path: "file1.ts", ...}, {path: "file2.ts", ...}]
                                    │
                                    ├─ FOR EACH file:
                                    │     │
                                    │     ├─ setProgressMsg("1 / 2 — file1.ts")
                                    │     ├─ setProgressPercent(50)
                                    │     │
                                    │     ├─ fetchFileContent(owner, repo, path, token)
                                    │     │     │
                                    │     │     ├─▶ GET /repos/user/repo/contents/file1.ts
                                    │     │     │
                                    │     │     ├─▶ {content: "Y29uc3Q...", encoding: "base64"}
                                    │     │     │
                                    │     │     ├─ decodeBase64Utf8(content)
                                    │     │     │
                                    │     │     └─▶ "const x = 1;\n"
                                    │     │
                                    │     └─ combinedText += "\nfile1.ts\n    const x = 1;\n"
                                    │
                                    ├─ setProgressPercent(100)
                                    ├─ setOutputText(combinedText)
                                    ├─ setRepoName("repo")
                                    ├─ setOutputStats({files: 2, lines: 10, size: 1024})
                                    └─ setStatus('success')
                                          │
                                          └─▶ UI renders preview panel
                                                │
                                                ├─ Shows repo name
                                                ├─ Shows statistics
                                                ├─ Shows formatted output
                                                └─ Shows download buttons
                                                      │
                                                      ├─ onClick TXT ──▶ downloadTxt()
                                                      │                      │
                                                      │                      └─▶ Blob + download
                                                      │
                                                      └─ onClick PDF ──▶ downloadPdf()
                                                                             │
                                                                             └─▶ jsPDF + download
```

## State Transition Diagram

```
                                    ┌──────────┐
                                    │   IDLE   │
                                    └────┬─────┘
                                         │
                                         │ User clicks Convert
                                         │ (URL validated)
                                         ▼
                                    ┌──────────┐
                                    │ LOADING  │◀─────┐
                                    └────┬─────┘      │
                                         │            │
                                         │            │ User retries
                    ┌────────────────────┼────────────┼──────────┐
                    │                    │            │          │
                    │ Success            │ Error      │          │
                    ▼                    ▼            │          │
               ┌──────────┐         ┌──────────┐     │          │
               │ SUCCESS  │         │  ERROR   │─────┘          │
               └────┬─────┘         └──────────┘                │
                    │                                            │
                    │ User clicks Close                          │
                    └────────────────────────────────────────────┘
                                         │
                                         ▼
                                    ┌──────────┐
                                    │   IDLE   │
                                    └──────────┘
```

## Component Interaction Matrix

| Component | Interacts With | Connection Type | Data Flow |
|-----------|---------------|-----------------|-----------|
| URL Input | State (url) | Two-way binding | User input → State |
| Token Input | State (token) | Two-way binding | User input → State |
| Private Toggle | State (isPrivate) | Event handler | Click → State update |
| Convert Button | handleConvert() | Event handler | Click → Function call |
| handleConvert() | parseGithubUrl() | Function call | URL → RepoInfo |
| handleConvert() | fetchFileTree() | Function call | RepoInfo → File[] |
| handleConvert() | fetchFileContent() | Function call | File path → Content |
| handleConvert() | State (status, progress, output) | State updates | Data → State |
| fetchFileTree() | GitHub API | HTTP request | GET → JSON response |
| fetchFileContent() | GitHub API | HTTP request | GET → JSON response |
| fetchFileContent() | decodeBase64Utf8() | Function call | Base64 → UTF-8 |
| State (status) | UI Components | Conditional rendering | State → UI visibility |
| State (progress) | Progress Tracker | Data binding | State → UI display |
| State (output) | Preview Panel | Data binding | State → UI display |
| State (error) | Error Display | Data binding | State → UI display |
| Download TXT Button | downloadTxt() | Event handler | Click → Function call |
| Download PDF Button | downloadPdf() | Event handler | Click → Function call |
| downloadTxt() | Browser Blob API | API call | Text → Blob → Download |
| downloadPdf() | jsPDF Library | Library call | Text → PDF → Download |

## Integration Verification Checklist

### ✅ Input Layer
- [x] URL input bound to state
- [x] Token input bound to state
- [x] Private toggle bound to state
- [x] Convert button triggers handleConvert
- [x] Enter key triggers handleConvert
- [x] Button disabled when invalid

### ✅ Orchestration Layer
- [x] parseGithubUrl called with URL
- [x] fetchFileTree called with credentials
- [x] fetchFileContent called for each file
- [x] Progress updated during processing
- [x] Output formatted correctly
- [x] Statistics calculated
- [x] State updated on success
- [x] Errors caught and handled

### ✅ API Client Layer
- [x] URL parsing regex works
- [x] File tree endpoint correct
- [x] File content endpoint correct
- [x] Authorization header included
- [x] Base64 decoding works
- [x] File filtering applied
- [x] Error responses handled

### ✅ Display Layer
- [x] Status drives conditional rendering
- [x] Progress tracker shows updates
- [x] Preview panel shows output
- [x] Statistics displayed correctly
- [x] Error messages shown
- [x] Loading indicators visible

### ✅ Export Layer
- [x] TXT button connected
- [x] PDF button connected
- [x] TXT export creates blob
- [x] PDF export uses jsPDF
- [x] Downloads triggered
- [x] Memory cleaned up

## Summary

All components are properly wired together with:
- ✅ Clear data flow from user input to API to display
- ✅ Proper state management with React hooks
- ✅ Comprehensive error handling at each layer
- ✅ Real-time progress tracking
- ✅ Complete feature implementation
- ✅ Clean separation of concerns
- ✅ Type-safe TypeScript interfaces

**Integration Status: COMPLETE ✅**
