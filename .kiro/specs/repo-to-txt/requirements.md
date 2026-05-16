# Requirements Document: RepoToTXT

## Introduction

RepoToTXT is a GitHub repository to text converter feature for the CodeVault application. It enables developers to transform any GitHub repository (public or private) into a single, well-structured text file with intelligent filtering and multiple export formats. The feature maintains the existing cinematic UI design system featuring liquid glass morphism, backdrop blur effects, and smooth animations.

## Glossary

- **Repository_Converter**: The core system component that orchestrates the conversion of GitHub repositories to text format
- **GitHub_API_Client**: The component responsible for all interactions with the GitHub REST API v3
- **File_Filter**: The component that determines which files should be included or excluded from conversion
- **Output_Generator**: The component that formats the repository contents into structured text output
- **Progress_Tracker**: The component that monitors and reports conversion progress to the user
- **Export_Manager**: The component that handles downloading output in TXT and PDF formats
- **UI_Controller**: The component that manages user interface state and interactions
- **Token_Handler**: The component that manages GitHub Personal Access Tokens in-memory
- **Preview_Panel**: The UI component that displays a scrollable preview of the converted output
- **Stats_Calculator**: The component that computes file count, line count, and size metrics

## Requirements

### Requirement 1: Public Repository Conversion

**User Story:** As a developer, I want to convert public GitHub repositories to text format, so that I can share repository contents with AI assistants or documentation tools.

#### Acceptance Criteria

1. WHEN a valid public GitHub repository URL is provided, THE Repository_Converter SHALL fetch the complete file tree via the GitHub REST API
2. WHEN the file tree is retrieved, THE Repository_Converter SHALL download all non-filtered file contents
3. WHEN all files are downloaded, THE Output_Generator SHALL produce a formatted text output with repository name as the first line
4. WHEN conversion completes successfully, THE UI_Controller SHALL display the output in the Preview_Panel
5. THE Repository_Converter SHALL complete conversion without requiring authentication for public repositories

### Requirement 2: Private Repository Support

**User Story:** As a developer, I want to convert private GitHub repositories using my Personal Access Token, so that I can process repositories I have access to.

#### Acceptance Criteria

1. WHEN the user enables private repository mode, THE UI_Controller SHALL display a token input field
2. WHEN a GitHub Personal Access Token is provided, THE Token_Handler SHALL store it in-memory only for the duration of the conversion
3. WHEN making API requests for private repositories, THE GitHub_API_Client SHALL include the Bearer token in the Authorization header
4. WHEN conversion completes or fails, THE Token_Handler SHALL clear the token from memory
5. IF private repository mode is enabled and no token is provided, THEN THE UI_Controller SHALL display an error message requiring token input

### Requirement 3: Intelligent File Filtering

**User Story:** As a developer, I want the converter to automatically skip irrelevant files, so that the output contains only meaningful source code and documentation.

#### Acceptance Criteria

1. THE File_Filter SHALL exclude files with binary extensions (png, jpg, jpeg, gif, ico, svg, webp, woff, woff2, ttf, eot, mp4, mp3, wav, avi, pdf, zip, gz, tar, 7z)
2. THE File_Filter SHALL exclude lock files (package-lock.json, yarn.lock, Gemfile.lock, Cargo.lock, poetry.lock)
3. THE File_Filter SHALL exclude minified files matching patterns (.min.js, .min.css)
4. THE File_Filter SHALL exclude compiled files (pyc, class, o, exe, dll, so)
5. THE File_Filter SHALL exclude directories named node_modules, vendor, dist, build, .git, coverage, __pycache__, .next, out, or .cache
6. WHEN evaluating a file path, THE File_Filter SHALL check all path segments against the exclusion rules
7. THE File_Filter SHALL include all files that do not match any exclusion criteria

### Requirement 4: Structured Output Format

**User Story:** As a developer, I want the output to follow a consistent format, so that it is easy to parse and read.

#### Acceptance Criteria

1. THE Output_Generator SHALL place the repository name as the first line of output
2. FOR EACH included file, THE Output_Generator SHALL write the file path on its own line
3. FOR EACH included file, THE Output_Generator SHALL indent all content lines with exactly 4 spaces
4. THE Output_Generator SHALL separate each file section with a blank line
5. THE Output_Generator SHALL sort files alphabetically by path before formatting
6. WHEN a file cannot be decoded as UTF-8 text, THE Output_Generator SHALL skip that file and continue processing

### Requirement 5: Text File Export

**User Story:** As a developer, I want to download the converted output as a .txt file, so that I can use it with various tools and applications.

#### Acceptance Criteria

1. WHEN the user clicks the TXT download button, THE Export_Manager SHALL create a Blob with MIME type text/plain
2. WHEN the Blob is created, THE Export_Manager SHALL generate a download with filename format {repository-name}.txt
3. THE Export_Manager SHALL trigger the browser download mechanism using a temporary object URL
4. WHEN the download is triggered, THE Export_Manager SHALL revoke the object URL to free memory
5. THE TXT export SHALL contain the complete unmodified output text

### Requirement 6: PDF Export

**User Story:** As a developer, I want to download the converted output as a PDF, so that I can share it in a professional document format.

#### Acceptance Criteria

1. WHEN the user clicks the PDF download button, THE Export_Manager SHALL use the jsPDF library to generate a PDF document
2. THE Export_Manager SHALL use Courier font at 8pt size for monospace code rendering
3. THE Export_Manager SHALL split text to fit within 180mm width margins
4. WHEN text exceeds page height (280mm), THE Export_Manager SHALL create additional pages automatically
5. THE Export_Manager SHALL generate a download with filename format {repository-name}.pdf
6. THE PDF export SHALL contain the complete output text formatted for readability

### Requirement 7: Live Output Preview

**User Story:** As a developer, I want to see a preview of the converted output, so that I can verify the content before downloading.

#### Acceptance Criteria

1. WHEN conversion completes successfully, THE UI_Controller SHALL display the Preview_Panel
2. THE Preview_Panel SHALL render the output text in a monospace font with syntax-aware styling
3. THE Preview_Panel SHALL highlight the repository name in bold white text
4. THE Preview_Panel SHALL render file paths in white text
5. THE Preview_Panel SHALL render file contents in white text with 80% opacity
6. THE Preview_Panel SHALL provide vertical scrolling for content exceeding 400px height
7. WHEN output exceeds 5000 characters, THE Preview_Panel SHALL truncate the display and show a truncation notice
8. THE Preview_Panel SHALL maintain the liquid-glass visual style with backdrop blur effects

### Requirement 8: Output Statistics Display

**User Story:** As a developer, I want to see statistics about the converted output, so that I can understand the scope of the repository.

#### Acceptance Criteria

1. WHEN conversion completes, THE Stats_Calculator SHALL count the total number of included files
2. WHEN conversion completes, THE Stats_Calculator SHALL count the total number of lines across all files
3. WHEN conversion completes, THE Stats_Calculator SHALL calculate the total size in bytes of all file contents
4. THE UI_Controller SHALL display file count, line count, and size in kilobytes
5. THE UI_Controller SHALL format line count with thousands separators for readability
6. THE UI_Controller SHALL display size with one decimal place precision

### Requirement 9: Real-Time Progress Tracking

**User Story:** As a developer, I want to see conversion progress in real-time, so that I know the system is working and can estimate completion time.

#### Acceptance Criteria

1. WHEN conversion begins, THE Progress_Tracker SHALL display the message "Fetching file tree..."
2. WHEN processing files, THE Progress_Tracker SHALL display the current file number, total file count, and current file path
3. WHEN processing files, THE Progress_Tracker SHALL calculate percentage completion as (current_file / total_files) * 100
4. THE Progress_Tracker SHALL update the progress bar width to match the percentage completion
5. WHEN all files are processed, THE Progress_Tracker SHALL display "Finalizing output..." at 100% completion
6. THE Progress_Tracker SHALL update progress information after each file is fetched
7. THE UI_Controller SHALL render the progress bar with a white glow effect matching the design system

### Requirement 10: GitHub URL Parsing

**User Story:** As a developer, I want to paste any valid GitHub repository URL, so that I don't need to manually extract owner and repository names.

#### Acceptance Criteria

1. WHEN a URL is provided, THE GitHub_API_Client SHALL extract the owner name using the pattern github.com/{owner}/{repo}
2. WHEN a URL is provided, THE GitHub_API_Client SHALL extract the repository name using the pattern github.com/{owner}/{repo}
3. THE GitHub_API_Client SHALL remove .git suffix from repository names if present
4. IF the URL does not match the GitHub URL pattern, THEN THE UI_Controller SHALL display an error message "Invalid GitHub URL format."
5. THE GitHub_API_Client SHALL accept URLs with or without https:// protocol prefix
6. THE GitHub_API_Client SHALL ignore query parameters and URL fragments when parsing

### Requirement 11: GitHub API File Tree Retrieval

**User Story:** As a developer, I want the system to efficiently retrieve the complete repository structure, so that all files are discovered in a single API call.

#### Acceptance Criteria

1. THE GitHub_API_Client SHALL use the endpoint /repos/{owner}/{repo}/git/trees/HEAD?recursive=1 to fetch the file tree
2. THE GitHub_API_Client SHALL include the Accept header with value application/vnd.github+json
3. WHEN a token is provided, THE GitHub_API_Client SHALL include the Authorization header with value Bearer {token}
4. WHEN the API response status is not OK, THE GitHub_API_Client SHALL parse the error message from the response body
5. IF the API response contains an error message, THEN THE GitHub_API_Client SHALL throw an error with that message
6. IF the API response does not contain an error message, THEN THE GitHub_API_Client SHALL throw an error with the HTTP status text
7. THE GitHub_API_Client SHALL filter the tree to include only blob type entries

### Requirement 12: GitHub API File Content Retrieval

**User Story:** As a developer, I want the system to retrieve individual file contents, so that the complete repository can be converted to text.

#### Acceptance Criteria

1. THE GitHub_API_Client SHALL use the endpoint /repos/{owner}/{repo}/contents/{path} to fetch file content
2. THE GitHub_API_Client SHALL include the Accept header with value application/vnd.github+json
3. WHEN a token is provided, THE GitHub_API_Client SHALL include the Authorization header with value Bearer {token}
4. WHEN the API response contains base64-encoded content, THE GitHub_API_Client SHALL decode it to UTF-8 text
5. THE GitHub_API_Client SHALL remove newline characters from base64 content before decoding
6. IF the API request fails, THEN THE GitHub_API_Client SHALL return null to allow conversion to continue
7. IF the response does not contain content, THEN THE GitHub_API_Client SHALL return null

### Requirement 13: Base64 UTF-8 Decoding

**User Story:** As a developer, I want file contents to be correctly decoded from GitHub's base64 format, so that text files are readable and properly formatted.

#### Acceptance Criteria

1. THE GitHub_API_Client SHALL decode base64 strings using the atob function
2. THE GitHub_API_Client SHALL convert the decoded binary string to a Uint8Array byte representation
3. THE GitHub_API_Client SHALL decode the byte array to UTF-8 text using TextDecoder
4. WHEN a file contains non-UTF-8 bytes, THE GitHub_API_Client SHALL handle the decoding error gracefully
5. THE decoded text SHALL preserve all original whitespace, line breaks, and special characters

### Requirement 14: Error Handling and User Feedback

**User Story:** As a developer, I want clear error messages when conversion fails, so that I can understand and resolve the issue.

#### Acceptance Criteria

1. WHEN an invalid GitHub URL is provided, THE UI_Controller SHALL display the error "Invalid GitHub URL format."
2. WHEN private mode is enabled without a token, THE UI_Controller SHALL display the error "GitHub Token required for private repositories."
3. WHEN API requests fail, THE UI_Controller SHALL display the error message from the API or "Could not access repo. Check URL or token."
4. THE UI_Controller SHALL display error messages in a red-tinted liquid-glass panel with an alert icon
5. WHEN an error occurs, THE UI_Controller SHALL set the status to error and stop the loading state
6. THE UI_Controller SHALL clear previous error messages when a new conversion is started

### Requirement 15: UI State Management

**User Story:** As a developer, I want the interface to clearly indicate the current state of the conversion process, so that I know what actions are available.

#### Acceptance Criteria

1. THE UI_Controller SHALL maintain state values: idle, loading, success, and error
2. WHEN state is idle, THE UI_Controller SHALL display the URL input form and hero content
3. WHEN state is loading, THE UI_Controller SHALL display the progress tracker and disable input fields
4. WHEN state is success, THE UI_Controller SHALL display the preview panel and download buttons
5. WHEN state is error, THE UI_Controller SHALL display the error message and keep the input form visible
6. THE UI_Controller SHALL transition between states based on conversion lifecycle events

### Requirement 16: Responsive Design and Accessibility

**User Story:** As a developer, I want the interface to work well on all device sizes, so that I can use it on desktop, tablet, or mobile.

#### Acceptance Criteria

1. THE UI_Controller SHALL use responsive breakpoints (md: 768px, lg: 1024px) for layout adjustments
2. WHEN viewport width is below 768px, THE UI_Controller SHALL hide the desktop navigation menu items
3. WHEN viewport width is below 640px, THE UI_Controller SHALL hide the "Join Waitlist" button
4. THE UI_Controller SHALL use flexible width containers with max-width constraints
5. THE UI_Controller SHALL ensure all interactive elements have minimum touch target size of 44x44px
6. THE UI_Controller SHALL maintain readable text sizes across all viewport widths

### Requirement 17: Visual Design Consistency

**User Story:** As a developer, I want the RepoToTXT feature to match the existing CodeVault design system, so that the experience feels cohesive and premium.

#### Acceptance Criteria

1. THE UI_Controller SHALL apply the liquid-glass utility class to all panels, cards, and input containers
2. THE UI_Controller SHALL use the Instrument Serif font for headings and hero text
3. THE UI_Controller SHALL use sans-serif font for UI elements, buttons, and body text
4. THE UI_Controller SHALL use the color palette: black background with white/transparent overlays
5. THE UI_Controller SHALL apply backdrop-filter blur effects to all glass morphism elements
6. THE UI_Controller SHALL use custom animations: float, orbit, pulse-glow, and spin-slow where appropriate
7. THE UI_Controller SHALL use Lucide React icons for all iconography
8. THE UI_Controller SHALL apply smooth transitions (transition-all, transition-colors) to interactive elements

### Requirement 18: Input Validation and Sanitization

**User Story:** As a developer, I want the system to validate my inputs, so that I receive immediate feedback on invalid data.

#### Acceptance Criteria

1. WHEN the URL input is empty, THE UI_Controller SHALL disable the convert button
2. WHEN the convert button is clicked, THE Repository_Converter SHALL validate the URL format before making API requests
3. THE UI_Controller SHALL trim whitespace from URL and token inputs before processing
4. THE UI_Controller SHALL prevent form submission while conversion is in progress
5. THE UI_Controller SHALL allow Enter key press in URL input to trigger conversion

### Requirement 19: Memory Management and Cleanup

**User Story:** As a developer, I want the system to properly manage memory, so that repeated conversions do not cause performance degradation.

#### Acceptance Criteria

1. WHEN a download is triggered, THE Export_Manager SHALL revoke object URLs after download initiation
2. WHEN conversion completes or fails, THE Token_Handler SHALL clear the token from memory
3. THE UI_Controller SHALL clear previous output text when starting a new conversion
4. THE UI_Controller SHALL reset progress tracking state when starting a new conversion
5. THE Repository_Converter SHALL process files sequentially to avoid excessive memory usage

### Requirement 20: GitHub API Rate Limiting Awareness

**User Story:** As a developer, I want to understand API rate limits, so that I can use the tool effectively without hitting restrictions.

#### Acceptance Criteria

1. THE GitHub_API_Client SHALL be aware that authenticated requests have a rate limit of 5000 requests per hour
2. THE GitHub_API_Client SHALL be aware that unauthenticated requests have a rate limit of 60 requests per hour
3. WHEN API responses indicate rate limiting (status 403 with rate limit message), THE UI_Controller SHALL display a descriptive error message
4. THE Repository_Converter SHALL make one API call for the file tree and one API call per file for content
5. THE Repository_Converter SHALL process files sequentially to allow progress tracking and avoid overwhelming the API

### Requirement 21: Session Reset Functionality

**User Story:** As a developer, I want to easily start a new conversion after viewing results, so that I can process multiple repositories in one session.

#### Acceptance Criteria

1. WHEN viewing conversion results, THE UI_Controller SHALL display a close button in the preview panel
2. WHEN the close button is clicked, THE UI_Controller SHALL reset the state to idle
3. WHEN resetting to idle, THE UI_Controller SHALL clear the output text, statistics, and repository name
4. WHEN resetting to idle, THE UI_Controller SHALL preserve the URL and token inputs for convenience
5. THE UI_Controller SHALL display the hero content and input form after reset

### Requirement 22: Loading State Visual Feedback

**User Story:** As a developer, I want clear visual feedback during loading, so that I know the system is actively processing my request.

#### Acceptance Criteria

1. WHEN conversion is in progress, THE UI_Controller SHALL display a spinning loader icon in the convert button
2. WHEN conversion is in progress, THE UI_Controller SHALL disable the URL input field
3. WHEN conversion is in progress, THE UI_Controller SHALL disable the token input field if visible
4. WHEN conversion is in progress, THE UI_Controller SHALL disable the convert button
5. THE UI_Controller SHALL apply reduced opacity (opacity-50) to disabled elements
6. THE UI_Controller SHALL prevent hover scale effects on disabled buttons

### Requirement 23: Download Button Interaction Design

**User Story:** As a developer, I want download buttons to provide clear visual feedback, so that I understand which format I'm selecting.

#### Acceptance Criteria

1. THE UI_Controller SHALL display TXT and PDF download buttons side-by-side with equal width
2. THE UI_Controller SHALL render the TXT button with a subtle white/10 background and FileText icon
3. THE UI_Controller SHALL render the PDF button with a white background, black text, and Download icon
4. WHEN hovering over download buttons, THE UI_Controller SHALL apply a scale-up effect (scale-[1.02])
5. WHEN hovering over the TXT button, THE UI_Controller SHALL increase background opacity to white/10
6. WHEN hovering over the PDF button, THE UI_Controller SHALL reduce opacity to white/90
7. THE UI_Controller SHALL apply a white glow shadow effect to the PDF button

### Requirement 24: Private Repository Toggle Design

**User Story:** As a developer, I want the private repository toggle to be intuitive and visually clear, so that I understand when I'm in private mode.

#### Acceptance Criteria

1. THE UI_Controller SHALL display a toggle button with Lock icon for private mode and Unlock icon for public mode
2. WHEN private mode is enabled, THE UI_Controller SHALL apply white text color and white/10 background to the toggle
3. WHEN private mode is disabled, THE UI_Controller SHALL apply white/50 text color to the toggle
4. WHEN hovering over the disabled toggle, THE UI_Controller SHALL change text color to white and background to white/5
5. THE UI_Controller SHALL display the toggle button above the URL input field with right alignment
6. THE UI_Controller SHALL show or hide the token input field based on toggle state

### Requirement 25: Output Preview Styling and Readability

**User Story:** As a developer, I want the output preview to be easy to read with clear visual hierarchy, so that I can quickly scan the converted content.

#### Acceptance Criteria

1. THE Preview_Panel SHALL use a monospace font family for all text content
2. THE Preview_Panel SHALL render the repository name in bold white text
3. THE Preview_Panel SHALL render file paths in standard white text
4. THE Preview_Panel SHALL render file contents in white text with 80% opacity
5. THE Preview_Panel SHALL use a black/40 background with white/10 border for the preview container
6. THE Preview_Panel SHALL apply inner shadow effects to create depth
7. THE Preview_Panel SHALL preserve whitespace and line breaks using whitespace-pre-wrap
8. THE Preview_Panel SHALL use 14px font size and relaxed line height for readability
