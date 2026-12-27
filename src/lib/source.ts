import type { PreviewFile, RepositoryInfo } from '../types'
import type { BlameRange } from './blame'
import type { Comparison } from './compare'
import type { LatestCommit } from './latest-commit'
import type { Refs } from './refs'
import type { RepoPaths } from './repo-paths'
import type { ResolvedRepository } from './repository'
import type { SymlinkTarget, TreeEntry } from './repo-tree'

// Where repository data comes from: the API with a token (api-source) or
// github.com itself without one (page-source)
export type Source = {
  hasFileMetadata: boolean
  // refAndPath is what follows tree/ in the url, the default branch without it
  resolveRepository: (
    owner: string,
    repo: string,
    refAndPath?: string,
  ) => Promise<ResolvedRepository>
  fetchTreeEntries: (
    repository: RepositoryInfo,
    path: string,
  ) => Promise<TreeEntry[]>
  resolveSymlink: (
    repository: RepositoryInfo,
    path: string,
  ) => Promise<SymlinkTarget>
  fetchLatestCommit: (
    repository: RepositoryInfo,
  ) => Promise<LatestCommit | null>
  fetchRepoPaths: (
    repository: RepositoryInfo,
    sha: string,
  ) => Promise<RepoPaths>
  // null when the content isn't text
  fetchRawFile: (
    file: Pick<PreviewFile, 'repository' | 'path' | 'sha'>,
  ) => Promise<string | null>
  fetchBlame: (
    repository: RepositoryInfo,
    path: string,
  ) => Promise<BlameRange[]>
  // Changes on the repository's ref since it diverged from base
  fetchComparison: (
    repository: RepositoryInfo,
    base: string,
  ) => Promise<Comparison>
  fetchRefs: (repository: RepositoryInfo) => Promise<Refs>
  // getText is for sources that can't render a file by its path
  renderMarkdown: (
    repository: RepositoryInfo,
    path: string,
    getText: () => Promise<string | null>,
  ) => Promise<string>
  // For files whose colors can't be read from GitHub's page
  highlightCode?: (
    repository: RepositoryInfo,
    path: string,
    text: string,
  ) => Promise<string>
}
