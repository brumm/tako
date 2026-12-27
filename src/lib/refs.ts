import type { Octokit } from '@octokit/rest'
import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'
import { pageFetch } from './github-page-api'

export type Refs = {
  defaultBranch: string
  branches: string[]
  tags: string[] // newest first
}

export const fetchRefs = async (
  client: Octokit,
  repository: RepositoryInfo,
): Promise<Refs> => {
  try {
    return await fetchPageRefs(repository)
  } catch {
    return await fetchApiRefs(client, repository)
  }
}

// Undocumented endpoint behind github.com's own branch picker, returns every
// ref in one request with the default branch first
const fetchPageRefs = async ({ owner, repo }: RepositoryInfo) => {
  const [branches, tags] = await Promise.all(
    ['branch', 'tag'].map(async (type) => {
      const response = await pageFetch(
        `https://github.com/${owner}/${repo}/refs?type=${type}`,
        { headers: { Accept: 'application/json' } },
      )
      invariant(response.ok, `refs ${response.status}: ${type}`)
      const { refs } = (await response.json()) as { refs: string[] }
      return refs
    }),
  )
  invariant(branches.length > 0, 'No branches')
  return { defaultBranch: branches[0], branches, tags }
}

const fetchApiRefs = async (
  client: Octokit,
  { owner, repo }: RepositoryInfo,
) => {
  const [repository, branches, tags] = await Promise.all([
    client.repos.get({ owner, repo }),
    client.repos.listBranches({ owner, repo, per_page: 100 }),
    client.repos.listTags({ owner, repo, per_page: 100 }),
  ])
  return {
    defaultBranch: repository.data.default_branch,
    branches: branches.data.map(({ name }) => name),
    tags: tags.data.map(({ name }) => name),
  }
}

const PRERELEASE = /[-.](?:alpha|beta|rc|canary|next|pre|dev)/i

// The most likely base comes first: the last release when looking at the
// default branch, the default branch everywhere else
export const getBaseCandidates = (
  { defaultBranch, branches, tags }: Refs,
  currentRef: string,
) => {
  const latestTag = tags.find((tag) => !PRERELEASE.test(tag)) ?? tags[0]
  const suggested = currentRef === defaultBranch ? latestTag : defaultBranch
  const candidates = new Set(
    [suggested, defaultBranch, ...branches, ...tags].filter(Boolean),
  )
  candidates.delete(currentRef)
  return [...candidates]
}
