# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Tako is a browser extension for GitHub that provides a fast inline, expandable file tree with file preview. Built as a Chrome/Firefox WebExtension (Manifest V3) that runs as a content script on github.com repository pages.

## Development Commands

```bash
# Development with hot reload
pnpm dev

# Production build
pnpm build

# Clean build artifacts
pnpm clean
```

## Architecture

### Entry Point & Lifecycle

- `src/content.tsx` is the content script entry point
- Runs on `document_start` for all github.com repo pages
- Two main render paths:
  1. `renderTako()` - main app, reads through the API with a token and through github.com's page endpoints without one (or with an invalid one)
  2. `renderTokenPrompt()` - if the repository can't be read without a token
- Uses `github-url-detection` to detect repo tree pages via `isRepoTree()`
- In-app navigation: `onFileTree()` starts Tako when GitHub inserts a tree, `turbo:render` and `soft-nav:react-done` come after it's painted. Storage is read when the navigation starts
- Tako mounts before GitHub's tree is painted. Whatever gets in the way of that is visible to users:
  - `page-tree.ts` reads the directory from GitHub's rendered table, the requests for it only fill in the rest. Without a readable table everything is fetched first (`fetchTako()`)
  - `classic-content-script.ts` makes the build emit one classic script, module imports start after the first paint
  - preferences and remembered directories are read before the table arrives
- `github-page.tsx` puts the container inside of GitHub's file tree behind a comment that hides it from React's hydration, and puts it back when GitHub replaces the page

### State Management

- Zustand store in `src/store.ts` with two key states:
  - `previewedFile` - currently previewed file (opens side panel)
  - `hoveredFile` - file user is hovering over
- Store subscription in `content.tsx` manipulates GitHub DOM:
  - Removes `.Layout` class to break GitHub's layout constraints
  - Sets `max-width: unset` on repo main element
  - Hides sidebar when file previewed

### Data Fetching

- TanStack Query for all GitHub calls
- All repository data goes through a `Source` (`src/lib/source.ts`), available as `useTako().source`:
  - `api-source.ts` - Octokit with the user's personal access token
  - `page-source.ts` - github.com's undocumented JSON endpoints and raw files, no token
- Two main query configs:
  - `repoContentsQueryConfig` - fetches directory contents, handles submodules detection
  - `mostRecentRepoCommitQueryConfig` - fetches latest commit info
- Contents that may be outdated or incomplete (`seedContents()`) show until the source has answered
- `warmUp()` in `content.tsx` loads the repository's file list after mounting, `peekContents()` uses it to open directories without waiting
- Rows prefetch when the cursor enters them, `prefetchPreview()` and directory contents
- `cdn-file.ts` - files of public repositories come from raw.githubusercontent.com by commit, the source is the fallback
- `api-source.ts` batches directories requested at the same time into one query

### Component Structure

- `Tako.tsx` - root component, provides `TakoContext` with repository info and data source
- `Contents.tsx` - recursively renders directory contents (dirs, files, submodules, symlinks)
- `Preview.tsx` - renders file preview (text/images), colors code with GitHub's own highlighting
- `Item.tsx` - individual file/folder items with expand/collapse for directories
- Submodules get their own nested `TakoProvider` with separate repository context

### Preview System

- `Preview.tsx` determines file type: text/image/unknown
- Text files: fetches blob via `git.getBlob`, colors come from the data in GitHub's file page (`page-highlight.ts`), loaded alongside the text. The markdown API is the fallback with a token, code stays plain without one
- Images: uses GitHub's raw URL (`/owner/repo/blob/ref/path?raw=true`)
- Markdown: renders as HTML via GitHub API, rewrites relative image URLs
- Line numbers generated client-side for non-markdown text files

### Comparing Refs

- `compareBase` in the store is the ref the page's repository is compared with, `#tako=<path>&compare=<ref>` in the URL
- `lib/compare.ts` - `Comparison` of changed files, rolled up to directories. The API lists 300 files at most, beyond that and without a token it's parsed from `/compare/a...b.diff`
- `Contents.tsx` looks up changes for its entries and adds removed files, which render in a `TakoProvider` at the merge base. Never applies inside of submodules (`repository !== pageRepository`)
- `previewMode: 'diff'` is the default while comparing, `usePreviewMode()` falls back for unchanged files. `DiffPreview.tsx` renders the patch
- `FuzzyPicker.tsx` is the dialog shared by the finder, ref picker and changed files

### Repository Detection

- `getRepository()` in `content.tsx` extracts owner/repo/branch from URL
- Branch comes from URL path (`tree/{branch}`) or falls back to default branch
- Branch name is URI decoded to handle special characters

## Technical Details

- Built with Vite
- TypeScript with React 19
- Uses GitHub Primer CSS classes (extension runs in GitHub DOM context)
- WebExtension Polyfill for cross-browser compatibility
- Stores GitHub token in `chrome.storage.sync`
- remember to run `pnpm format` after changing code
