# Implementation Plan: RepoToTXT

## Overview

This implementation plan breaks down the RepoToTXT feature into discrete coding tasks. The feature is a client-side GitHub repository converter built with React, TypeScript, and Tailwind CSS. The implementation follows a progressive approach: core GitHub API integration, file filtering logic, output generation, UI components, and export functionality.

## Tasks

- [x] 1. Set up GitHub API client module
  - [x] 1.1 Create `src/lib/github.ts` with TypeScript interfaces
    - Define `RepoInfo` interface with owner and repo properties
    - Define `FileTreeItem` interface with path and type properties
    - Define `FileContentResponse` interface for GitHub API responses
    - _Requirements: 10.1, 10.2, 11.7_

  - [x] 1.2 Implement `parseGithubUrl` function
    - Extract owner and repo from GitHub URL patterns
    - Handle URLs with or without https:// protocol
    - Remove .git suffix if present
    - Return null for invalid URLs
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

  - [ ]* 1.3 Write unit tests for `parseGithubUrl`
    - Test valid URLs with and without protocol
    - Test URLs with .git suffix
    - Test invalid URL formats
    - Test URLs with query parameters and fragments
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 2. Implement GitHub API file tree retrieval
  - [x] 2.1 Create `fetchFileTree` function
    - Use endpoint `/repos/{owner}/{repo}/git/trees/HEAD?recursive=1`
    - Include Accept header `application/vnd.github+json`
    - Include Authorization header with Bearer token when provided
    - Parse response and filter for blob type entries only
    - Handle API errors with descriptive messages
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

  - [ ]* 2.2 Write unit tests for `fetchFileTree`
    - Test successful file tree retrieval
    - Test authentication header inclusion
    - Test error handling for invalid responses
    - Test filtering of blob entries
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

- [x] 3. Implement GitHub API file content retrieval
  - [x] 3.1 Create `fetchFileContent` function
    - Use endpoint `/repos/{owner}/{repo}/contents/{path}`
    - Include Accept and Authorization headers
    - Decode base64 content to UTF-8 text
    - Return null for failed requests to allow continuation
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

  - [x] 3.2 Implement base64 UTF-8 decoding helper
    - Use atob to decode base64 strings
    - Convert binary string to Uint8Array
    - Use TextDecoder for UTF-8 conversion
    - Handle non-UTF-8 content gracefully
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

  - [ ]* 3.3 Write unit tests for `fetchFileContent` and decoding
    - Test successful content retrieval and decoding
    - Test base64 decoding with special characters
    - Test error handling for missing content
    - Test UTF-8 decoding edge cases
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 13.1, 13.2, 13.3, 13.4, 13.5_

- [ ] 4. Checkpoint - Ensure GitHub API integration tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement file filtering logic
  - [x] 5.1 Create `shouldIncludeFile` function in `src/lib/github.ts`
    - Define arrays for binary extensions, lock files, and excluded directories
    - Check file path against binary extension exclusions
    - Check file path against lock file exclusions
    - Check file path against minified file patterns (.min.js, .min.css)
    - Check file path against compiled file extensions
    - Check all path segments for excluded directory names
    - Return true only if no exclusion criteria match
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [ ]* 5.2 Write unit tests for `shouldIncludeFile`
    - Test binary file exclusion
    - Test lock file exclusion
    - Test minified file exclusion
    - Test compiled file exclusion
    - Test directory exclusion (node_modules, dist, etc.)
    - Test nested directory exclusion
    - Test files that should be included
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [ ] 6. Implement output generation logic
  - [ ] 6.1 Create `generateOutput` function
    - Accept array of file paths and contents
    - Sort files alphabetically by path
    - Format output with repository name as first line
    - Add file path on its own line for each file
    - Indent all file content lines with 4 spaces
    - Separate file sections with blank lines
    - Skip files that cannot be decoded as UTF-8
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 6.2 Write unit tests for `generateOutput`
    - Test output format with multiple files
    - Test alphabetical sorting
    - Test indentation of content lines
    - Test blank line separation
    - Test handling of non-UTF-8 files
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [ ] 7. Implement statistics calculation
  - [ ] 7.1 Create `calculateStats` function
    - Count total number of files
    - Count total number of lines across all files
    - Calculate total size in bytes
    - Return stats object with files, lines, and size properties
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

  - [ ]* 7.2 Write unit tests for `calculateStats`
    - Test file counting
    - Test line counting with various file sizes
    - Test size calculation
    - Test with empty files
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [ ] 8. Checkpoint - Ensure core logic tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Implement main conversion orchestration
  - [x] 9.1 Create `convertRepository` function in `src/App.tsx`
    - Parse GitHub URL and validate format
    - Validate token requirement for private repositories
    - Fetch file tree from GitHub API
    - Filter files using `shouldIncludeFile`
    - Fetch content for each included file sequentially
    - Update progress state after each file
    - Generate formatted output text
    - Calculate output statistics
    - Handle errors with descriptive messages
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ]* 9.2 Write integration tests for `convertRepository`
    - Test successful public repository conversion
    - Test successful private repository conversion with token
    - Test error handling for invalid URLs
    - Test error handling for missing token
    - Test error handling for API failures
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 10. Implement progress tracking UI
  - [x] 10.1 Add progress state management in `src/App.tsx`
    - Create state for progress message (progressMsg)
    - Create state for progress percentage (progressPercent)
    - Update progress message during file tree fetch
    - Update progress message and percentage during file processing
    - Display "Finalizing output..." at 100% completion
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 10.2 Create progress UI component
    - Display progress message with current file path
    - Display progress percentage
    - Render progress bar with dynamic width
    - Apply white glow effect to progress bar
    - Show progress only during loading state
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

- [x] 11. Implement output preview panel
  - [x] 11.1 Create preview panel component in `src/App.tsx`
    - Display repository name in bold white text
    - Render output text in monospace font
    - Apply white text color to file paths
    - Apply white text with 80% opacity to file contents
    - Use black/40 background with white/10 border
    - Enable vertical scrolling for content exceeding 400px
    - Truncate display at 5000 characters with notice
    - Apply liquid-glass styling with backdrop blur
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 25.1, 25.2, 25.3, 25.4, 25.5, 25.6, 25.7, 25.8_

  - [x] 11.2 Add close button to preview panel
    - Display X icon button in top-right corner
    - Reset state to idle on click
    - Clear output text, statistics, and repository name
    - Preserve URL and token inputs
    - Display hero content after reset
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5_

- [x] 12. Implement statistics display
  - [x] 12.1 Create statistics display component
    - Display file count
    - Display line count with thousands separators
    - Display size in kilobytes with one decimal place
    - Position statistics below repository name badge
    - Use white/60 text color for readability
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [ ] 13. Implement TXT export functionality
  - [x] 13.1 Create `downloadTxt` function in `src/App.tsx`
    - Create Blob with MIME type text/plain
    - Generate filename as {repository-name}.txt
    - Create temporary object URL
    - Trigger browser download
    - Revoke object URL after download
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 19.1_

  - [x] 13.2 Create TXT download button
    - Display FileText icon
    - Use white/5 background with white/10 border
    - Apply hover scale effect (scale-[1.02])
    - Apply hover background opacity increase
    - Position button in download button group
    - _Requirements: 23.1, 23.2, 23.4, 23.5_

- [ ] 14. Implement PDF export functionality
  - [x] 14.1 Create `downloadPdf` function in `src/App.tsx`
    - Initialize jsPDF document
    - Set Courier font at 8pt size
    - Split text to fit 180mm width
    - Add new pages when content exceeds 280mm height
    - Generate filename as {repository-name}.pdf
    - Trigger download
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 14.2 Create PDF download button
    - Display Download icon
    - Use white background with black text
    - Apply white glow shadow effect
    - Apply hover scale effect (scale-[1.02])
    - Apply hover opacity reduction to white/90
    - Position button in download button group
    - _Requirements: 23.1, 23.3, 23.4, 23.6, 23.7_

- [ ] 15. Checkpoint - Ensure export functionality works
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 16. Implement private repository toggle
  - [x] 16.1 Create private mode toggle button
    - Display Lock icon when enabled, Unlock icon when disabled
    - Apply white text and white/10 background when enabled
    - Apply white/50 text when disabled
    - Apply hover effects (white text, white/5 background)
    - Position above URL input with right alignment
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5_

  - [x] 16.2 Create token input field
    - Display Lock icon
    - Use password input type
    - Apply liquid-glass styling
    - Show/hide based on private mode toggle state
    - Disable during loading state
    - Position above URL input field
    - _Requirements: 2.1, 24.6_

- [ ] 17. Implement error handling UI
  - [x] 17.1 Create error message component
    - Display AlertCircle icon
    - Use red-tinted liquid-glass panel styling
    - Apply red-500/10 background and red-500/20 border
    - Use red-300 text color
    - Position above URL input field
    - Clear error message when new conversion starts
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6_

  - [x] 17.2 Implement error handling in conversion flow
    - Display "Invalid GitHub URL format." for invalid URLs
    - Display "GitHub Token required for private repositories." when token missing
    - Display API error messages or fallback message
    - Set status to error and stop loading state
    - _Requirements: 14.1, 14.2, 14.3, 14.5_

- [ ] 18. Implement loading state UI
  - [x] 18.1 Add loading state visual feedback
    - Display spinning Loader2 icon in convert button
    - Disable URL input field during loading
    - Disable token input field during loading
    - Disable convert button during loading
    - Apply opacity-50 to disabled elements
    - Prevent hover scale effects on disabled button
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 22.6_

- [ ] 19. Implement input validation
  - [x] 19.1 Add input validation logic
    - Disable convert button when URL is empty
    - Trim whitespace from URL and token inputs
    - Validate URL format before API requests
    - Prevent form submission during loading
    - Allow Enter key press in URL input to trigger conversion
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5_

- [ ] 20. Implement UI state management
  - [x] 20.1 Create state management system
    - Define state values: idle, loading, success, error
    - Display URL input form and hero content in idle state
    - Display progress tracker in loading state
    - Display preview panel and download buttons in success state
    - Display error message and input form in error state
    - Transition states based on conversion lifecycle
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_

- [ ] 21. Implement responsive design
  - [x] 21.1 Add responsive breakpoints
    - Hide desktop navigation menu items below 768px
    - Hide "Join Waitlist" button below 640px
    - Use flexible width containers with max-width constraints
    - Ensure minimum touch target size of 44x44px
    - Maintain readable text sizes across viewports
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_

- [ ] 22. Apply visual design system
  - [x] 22.1 Ensure design consistency
    - Apply liquid-glass utility class to all panels and cards
    - Use Instrument Serif font for headings and hero text
    - Use sans-serif font for UI elements and buttons
    - Use black background with white/transparent overlays
    - Apply backdrop-filter blur effects to glass morphism elements
    - Use custom animations: float, orbit, pulse-glow, spin-slow
    - Use Lucide React icons for all iconography
    - Apply smooth transitions to interactive elements
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8_

- [ ] 23. Implement memory management
  - [x] 23.1 Add cleanup logic
    - Revoke object URLs after download initiation
    - Clear token from memory after conversion completes or fails
    - Clear previous output text when starting new conversion
    - Reset progress tracking state when starting new conversion
    - Process files sequentially to avoid excessive memory usage
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5_

- [ ] 24. Final integration and testing
  - [x] 24.1 Wire all components together
    - Connect GitHub API client to conversion orchestration
    - Connect conversion orchestration to UI state management
    - Connect UI state to all display components
    - Connect download buttons to export functions
    - Connect toggle and inputs to state management
    - _Requirements: All requirements_

  - [ ]* 24.2 Write end-to-end integration tests
    - Test complete public repository conversion flow
    - Test complete private repository conversion flow
    - Test error handling flows
    - Test download functionality
    - Test UI state transitions
    - _Requirements: All requirements_

- [ ] 25. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- The implementation uses TypeScript, React, Tailwind CSS, and jsPDF
- All processing occurs client-side with no backend dependencies
- Files are processed sequentially to provide real-time progress feedback
