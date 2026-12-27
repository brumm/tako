import type { Octokit } from '@octokit/rest'
import type { RepositoryInfo } from '../types'
import { assertOk, pageFetch } from './github-page-api'
import { parseGitDiff } from './diff'
import type { TreeEntry } from './repo-tree'
import { compareUrl } from './repo-urls'

export type ChangedFile = {
  path: string
  previousPath?: string
  sha?: string
  status: 'added' | 'modified' | 'renamed' | 'removed'
  additions: number
  deletions: number
  patch?: string
}

export type ChangeSummary = {
  count: number
  additions: number
  deletions: number
}

export type Comparison = ChangeSummary & {
  files: Map<string, ChangedFile>
  directories: Map<string, ChangeSummary>
  // Removed files and their directories, by parent directory. Directories may
  // still exist in the tree.
  removedEntries: Map<string, TreeEntry[]>
  // Where the changes start, removed files can still be read there
  baseRepository: RepositoryInfo
  isTruncated: boolean
}

// The API doesn't return more files than this and has no pagination for them
const MAX_FILES = 300

const STATUSES: Record<string, ChangedFile['status'] | undefined> = {
  added: 'added',
  copied: 'added',
  modified: 'modified',
  changed: 'modified',
  renamed: 'renamed',
  removed: 'removed',
}

export const fetchComparison = async (
  client: Octokit,
  repository: RepositoryInfo,
  base: string,
) => {
  const { data } = await client.repos.compareCommitsWithBasehead({
    owner: repository.owner,
    repo: repository.repo,
    basehead: `${base}...${repository.ref}`,
    // paginates commits, files are always on the first page
    per_page: 1,
  })
  const rawFiles = data.files ?? []

  const files = rawFiles.flatMap((file): ChangedFile[] => {
    const status = STATUSES[file.status]
    return status
      ? [
          {
            path: file.filename,
            previousPath: file.previous_filename,
            sha: file.sha ?? undefined,
            status,
            additions: file.additions,
            deletions: file.deletions,
            patch: file.patch,
          },
        ]
      : []
  })

  const baseRepository = { ...repository, ref: data.merge_base_commit.sha }
  if (rawFiles.length < MAX_FILES) {
    return createComparison(files, baseRepository)
  }
  return fetchPageComparison(repository, base).catch(() =>
    createComparison(files, baseRepository, true),
  )
}

// The page doesn't name the merge base, so removed files are read from base
export const fetchPageComparison = async (
  repository: RepositoryInfo,
  base: string,
) => {
  const response = await pageFetch(
    `https://github.com${compareUrl(repository, base)}.diff`,
  )
  const text = await assertOk(response, `compare ${base}`).text()
  return createComparison(parseGitDiff(text), { ...repository, ref: base })
}

export const createComparison = (
  files: ChangedFile[],
  baseRepository: RepositoryInfo,
  isTruncated = false,
): Comparison => {
  const total = createSummary()
  const directories = new Map<string, ChangeSummary>()
  const removedEntries = new Map<string, TreeEntry[]>()

  const addRemovedEntry = (parent: string, entry: TreeEntry) => {
    const entries = removedEntries.get(parent) ?? []
    if (!entries.some(({ name }) => name === entry.name)) {
      removedEntries.set(parent, [...entries, entry])
    }
  }

  for (const file of files) {
    addToSummary(total, file)

    const segments = file.path.split('/')
    for (let depth = 1; depth <= segments.length; depth++) {
      const path = segments.slice(0, depth).join('/')
      const parent = segments.slice(0, depth - 1).join('/')
      const name = segments[depth - 1]
      const isFile = depth === segments.length

      if (!isFile) {
        const summary = directories.get(path) ?? createSummary()
        addToSummary(summary, file)
        directories.set(path, summary)
      }
      if (file.status === 'removed') {
        addRemovedEntry(
          parent,
          isFile
            ? { kind: 'file', name, path, sha: file.sha ?? '' }
            : { kind: 'dir', name, path },
        )
      }
    }
  }

  return {
    ...total,
    files: new Map(files.map((file) => [file.path, file])),
    directories,
    removedEntries,
    baseRepository,
    isTruncated,
  }
}

const createSummary = (): ChangeSummary => ({
  count: 0,
  additions: 0,
  deletions: 0,
})

const addToSummary = (summary: ChangeSummary, file: ChangedFile) => {
  summary.count += 1
  summary.additions += file.additions
  summary.deletions += file.deletions
}
