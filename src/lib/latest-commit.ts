import type { Octokit } from '@octokit/rest'
import type { RepositoryInfo } from '../types'

export type LatestCommit = {
  sha: string
  title: string
  author?: { login: string; avatarUrl: string }
  totalCommitCount?: string
}

export const fetchLatestCommit = async (
  client: Octokit,
  { owner, repo, ref }: RepositoryInfo,
): Promise<LatestCommit | null> => {
  const response = await client.repos.listCommits({
    owner,
    repo,
    sha: ref,
    page: 1,
    per_page: 1,
  })

  const totalCommitCount = response.headers.link?.match(
    /page=(?<count>\d+)&per_page=1>;\srel="last"/,
  )?.groups?.count

  const item = response.data[0]
  if (!item) {
    return null
  }
  return {
    sha: item.sha,
    title: item.commit.message.split('\n')[0],
    author: item.author?.login
      ? { login: item.author.login, avatarUrl: item.author.avatar_url }
      : undefined,
    totalCommitCount,
  }
}
