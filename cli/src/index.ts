#!/usr/bin/env node
import { intro, outro, text, password, select, spinner, cancel, isCancel, log } from '@clack/prompts';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  parseGithubUrl,
  fetchFileTree,
  fetchFileContent,
  fetchBranches,
  getRepoMeta,
  getLastRateLimitInfo,
  GithubRateLimitError,
  type GithubBranch,
} from './github.js';

/** Exits cleanly if the user cancelled a prompt (Ctrl+C / Esc). */
function bailIfCancelled(value: unknown): asserts value is string {
  if (isCancel(value)) {
    cancel('Operation cancelled.');
    process.exit(0);
  }
}

async function main(): Promise<void> {
  intro('scrapo — convert a GitHub repo into an AI-ready text file');

  const urlInput = await text({
    message: 'GitHub repository URL:',
    placeholder: 'https://github.com/owner/repo',
    validate: (value) => {
      if (!value) return 'A URL is required.';
      if (!parseGithubUrl(value)) return "That doesn't look like a valid GitHub repository URL.";
    },
  });
  bailIfCancelled(urlInput);

  const repoInfo = parseGithubUrl(urlInput);
  if (!repoInfo) {
    log.error('Invalid GitHub URL.');
    process.exit(1);
  }

  const tokenInput = await password({
    message: 'GitHub Personal Access Token (optional, raises rate limit 60 -> 5,000/hour - Enter to skip):',
  });
  bailIfCancelled(tokenInput);
  const token = tokenInput.trim() ? tokenInput.trim() : undefined;

  // ── Branch discovery ──────────────────────────────────────────────────
  const branchSpin = spinner();
  branchSpin.start('Looking up branches...');

  let branches: GithubBranch[] = [];
  let defaultBranch: string | undefined;
  try {
    const [branchList, meta] = await Promise.all([
      fetchBranches(repoInfo.owner, repoInfo.repo, token),
      getRepoMeta(repoInfo.owner, repoInfo.repo, token),
    ]);
    branches = branchList;
    defaultBranch = meta?.defaultBranch;
    branchSpin.stop(`Found ${branches.length} branch${branches.length === 1 ? '' : 'es'}.`);
  } catch {
    branchSpin.stop("Couldn't list branches - continuing with the repository's default branch.");
  }

  let selectedBranch = defaultBranch ?? 'HEAD';
  if (branches.length > 0) {
    const preselected = defaultBranch && branches.some(b => b.name === defaultBranch) ? defaultBranch : branches[0].name;
    const branchChoice = await select({
      message: 'Which branch?',
      options: branches.map(b => ({
        value: b.name,
        label: b.name === defaultBranch ? `${b.name} (default)` : b.name,
      })),
      initialValue: preselected,
    });
    bailIfCancelled(branchChoice);
    selectedBranch = branchChoice;
  }

  // ── Fetch + build output ──────────────────────────────────────────────
  const fetchSpin = spinner();
  fetchSpin.start('Fetching file tree...');

  let files;
  try {
    files = await fetchFileTree(repoInfo.owner, repoInfo.repo, token, undefined, selectedBranch);
  } catch (err) {
    fetchSpin.stop('Failed to fetch repository.');
    if (err instanceof GithubRateLimitError) {
      log.error(err.message);
    } else {
      log.error(err instanceof Error ? err.message : 'Unknown error.');
    }
    process.exit(1);
  }

  if (files.length === 0) {
    fetchSpin.stop('No matching files found.');
    log.warn('Every file in this repository was excluded by the smart filtering rules (binaries, lockfiles, build output, etc.) - nothing to save.');
    process.exit(0);
  }

  let combinedText = `${repoInfo.repo}\n`;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    fetchSpin.message(`${i + 1}/${files.length} — ${file.path}`);
    const content = await fetchFileContent(repoInfo.owner, repoInfo.repo, file.path, token);
    if (content !== null) {
      combinedText += `\n${file.path}\n`;
      combinedText += content.split('\n').map(l => '    ' + l).join('\n') + '\n';
    }
  }

  fetchSpin.stop(`Fetched ${files.length} files.`);

  const rateLimit = getLastRateLimitInfo();
  if (rateLimit && rateLimit.remaining <= 5) {
    log.warn(`Heads up: only ${rateLimit.remaining}/${rateLimit.limit} GitHub API requests remaining this hour.`);
  }

  const outputPath = resolve(process.cwd(), `${repoInfo.repo}.txt`);
  await writeFile(outputPath, combinedText, 'utf-8');

  outro(`Saved to ${outputPath}`);
}

main().catch((err: unknown) => {
  log.error(err instanceof Error ? err.message : 'Unexpected error.');
  process.exit(1);
});
