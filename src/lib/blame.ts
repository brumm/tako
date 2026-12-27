import { Octokit } from '@octokit/rest'
import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'
import { fetchPageJson } from './github-page-api'

export type BlameRange = {
  start: number
  end: number
  commit: {
    title: string
    author: string
    avatarUrl?: string
    date: string
    url: string
  }
}

export const fetchBlame = async (
  client: Octokit,
  repository: RepositoryInfo,
  path: string,
) => {
  try {
    return await fetchPageBlame(repository, path)
  } catch {
    return await fetchGraphqlBlame(client, repository, path)
  }
}

type RawPageBlame = {
  ranges: Record<string, { start: number; end: number; commitOid: string }>
  commits: Record<
    string,
    {
      message: string
      authorAvatarUrl: string | null
      committerName: string
      committedDate: string
    }
  >
}

export const fetchPageBlame = async (
  repository: RepositoryInfo,
  path: string,
) => {
  const { payload } = await fetchPageJson<{
    payload: { codeViewBlameRoute: { blame: RawPageBlame } }
  }>(repository, 'blame', path)
  const { ranges, commits } = payload.codeViewBlameRoute.blame

  return Object.values(ranges)
    .map(({ start, end, commitOid }): BlameRange => {
      const commit = commits[commitOid]
      return {
        start,
        end,
        commit: {
          title: commit.message.split('\n')[0],
          author: commit.committerName,
          avatarUrl: commit.authorAvatarUrl ?? undefined,
          date: commit.committedDate,
          url: `/${repository.owner}/${repository.repo}/commit/${commitOid}`,
        },
      }
    })
    .sort((a, b) => a.start - b.start)
}

type RawGraphqlRange = {
  startingLine: number
  endingLine: number
  commit: {
    messageHeadline: string
    committedDate: string
    url: string
    author: { name: string | null; avatarUrl: string } | null
  }
}

const fetchGraphqlBlame = async (
  client: Octokit,
  { owner, repo, ref }: RepositoryInfo,
  path: string,
) => {
  const response = await client.graphql<{
    repository: { object: { blame?: { ranges: RawGraphqlRange[] } } | null }
  }>(
    `
      query ($owner: String!, $repo: String!, $expression: String!, $path: String!) {
        repository(owner: $owner, name: $repo) {
          object(expression: $expression) {
            ... on Commit {
              blame(path: $path) {
                ranges {
                  startingLine
                  endingLine
                  commit {
                    messageHeadline
                    committedDate
                    url
                    author {
                      name
                      avatarUrl
                    }
                  }
                }
              }
            }
          }
        }
      }
    `,
    { owner, repo, path, expression: ref },
  )

  const blame = response.repository.object?.blame
  invariant(blame, `Blame not found: ${path}`)

  return blame.ranges.map(
    ({ startingLine, endingLine, commit }): BlameRange => ({
      start: startingLine,
      end: endingLine,
      commit: {
        title: commit.messageHeadline,
        author: commit.author?.name ?? '',
        avatarUrl: commit.author?.avatarUrl,
        date: commit.committedDate,
        url: commit.url,
      },
    }),
  )
}
