import { Octokit } from '@octokit/rest'
import { utils } from 'github-url-detection'
import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'
import type { Source } from './source'

// tree/{ref}/{path} is ambiguous when the ref contains slashes, so resolve
// every prefix and pick the longest one that exists
const resolveRef = async (
  octokit: Octokit,
  owner: string,
  repo: string,
  refAndPath: string,
) => {
  const segments = refAndPath.split('/')
  const candidates = segments.map((_, index) =>
    segments.slice(0, index + 1).join('/'),
  )

  const response = await octokit.graphql<{
    repository: Record<string, { oid: string } | null>
  }>(`
    query {
      repository(owner: "${owner}", name: "${repo}") {
        ${candidates
          .map(
            (candidate, index) =>
              `ref${index}: object(expression: ${JSON.stringify(candidate)}) { oid }`,
          )
          .join('\n')}
      }
    }
  `)

  const ref = candidates.findLast(
    (_, index) => response.repository[`ref${index}`] !== null,
  )
  invariant(ref)
  return ref
}

export type ResolvedRepository = { repository: RepositoryInfo; path: string }

export const resolveRepository = async (
  octokit: Octokit,
  owner: string,
  repo: string,
  refAndPath?: string,
): Promise<ResolvedRepository> => {
  if (refAndPath) {
    const ref = await resolveRef(octokit, owner, repo, refAndPath)
    return {
      repository: { owner, repo, ref },
      path: refAndPath.slice(ref.length + 1),
    }
  }

  const repoResponse = await octokit.repos.get({ owner, repo })
  return {
    repository: { owner, repo, ref: repoResponse.data.default_branch },
    path: '',
  }
}

export const parseLocation = () => {
  const info = utils.getRepositoryInfo()
  return (
    info && {
      owner: info.owner,
      repo: info.name,
      refAndPath: info.path?.startsWith('tree/')
        ? decodeURIComponent(info.path.replace('tree/', ''))
        : undefined,
    }
  )
}

export const getRepository = (source: Source) => {
  const info = parseLocation()
  invariant(info)
  return source.resolveRepository(info.owner, info.repo, info.refAndPath)
}
