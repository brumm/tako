import type { Octokit } from '@octokit/rest'
import type { RepositoryInfo } from '../types'
import { fetchPageJson } from './github-page-api'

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
