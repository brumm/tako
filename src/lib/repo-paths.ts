import type { Octokit } from '@octokit/rest'
import type { RepositoryInfo } from '../types'
import { fetchPageJson } from './github-page-api'
import type { TreeEntry } from './repo-tree'

export type RepoPaths = { paths: string[]; isTruncated: boolean }

// Every file path in the repository. This only accepts a full commit sha, not
// a branch name
export const fetchPageRepoPaths = async (
  { owner, repo }: RepositoryInfo,
  sha: string,
): Promise<RepoPaths> => {
  const { paths } = await fetchPageJson<{ paths: string[] }>(
    { owner, repo, ref: sha },
    'tree-list',
  )
  return { paths: [...paths], isTruncated: false }
}

export const fetchRepoPaths = async (
  client: Octokit,
  repository: RepositoryInfo,
  sha: string,
): Promise<RepoPaths> => {
  try {
    return await fetchPageRepoPaths(repository, sha)
  } catch {
    const { owner, repo } = repository
    const { data } = await client.git.getTree({
      owner,
      repo,
      tree_sha: sha,
      recursive: '1',
    })
    return {
      paths: data.tree
        .filter((entry) => entry.type === 'blob')
        .map((entry) => entry.path),
      isTruncated: data.truncated,
    }
  }
}

const directories = new WeakMap<string[], Map<string, TreeEntry[]>>()

// Contents of a directory going by the files in it. Submodules are missing and
// symlinks look like files, so this only bridges the time until it's fetched
export const getListedEntries = (paths: string[], path: string) => {
  if (!directories.has(paths)) {
    directories.set(paths, indexDirectories(paths))
  }
  return directories.get(paths)!.get(path)
}

const indexDirectories = (paths: string[]) => {
  const index = new Map<string, TreeEntry[]>()

  const add = (path: string, kind: 'dir' | 'file') => {
    const slashIndex = path.lastIndexOf('/')
    const parentPath = slashIndex === -1 ? '' : path.slice(0, slashIndex)
    let siblings = index.get(parentPath)
    if (!siblings) {
      siblings = []
      index.set(parentPath, siblings)
      if (parentPath) {
        add(parentPath, 'dir')
      }
    }
    siblings.push({ kind, name: path.slice(slashIndex + 1), path })
  }

  for (const path of paths) {
    add(path, 'file')
  }
  return index
}
