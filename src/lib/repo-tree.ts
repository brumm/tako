import { Octokit } from '@octokit/rest'
import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'

// Only some sources know these
export type FileMetadata = {
  size?: number
  lineCount?: number
  isGenerated?: boolean
  language?: { name: string; color: string | null }
}

export type TreeEntry =
  | { kind: 'dir'; name: string; path: string }
  | ({ kind: 'file'; name: string; path: string; sha?: string } & FileMetadata)
  | { kind: 'symlink'; name: string; path: string }
  | {
      kind: 'submodule'
      name: string
      path: string
      repository: RepositoryInfo
    }

export type SymlinkTarget =
  | { kind: 'dir'; path: string }
  | ({ kind: 'file'; path: string; sha?: string } & FileMetadata)

// GitHub file modes (decimal)
const SYMLINK_MODE = 40960
const SORT_ORDER = ['submodule', 'dir', 'file', 'symlink']

// Much faster than localeCompare
const { compare: compareNames } = new Intl.Collator()

type RawTreeEntry = {
  name: string
  path: string
  type: 'blob' | 'tree' | 'commit'
  mode: number
  oid: string
  submodule: { gitUrl: string } | null
  size: number
  lineCount: number | null
  isGenerated: boolean
  language: { name: string; color: string | null } | null
}

const ENTRIES = `
  ... on Tree {
    entries {
      name
      path
      type
      mode
      oid
      size
      lineCount
      isGenerated
      language {
        name
        color
      }
      submodule {
        gitUrl
      }
    }
  }
`
// GitHub gives up on queries that take too long
const MAX_BATCH_SIZE = 10

export const fetchTreeEntries = async (
  client: Octokit,
  repository: RepositoryInfo,
  path: string,
) => {
  const tree = await fetchObject<{ entries: RawTreeEntry[] }>(
    client,
    repository,
    path,
    ENTRIES,
  )
  return toTreeEntries(repository, path, tree)
}

const toTreeEntries = (
  repository: RepositoryInfo,
  path: string,
  tree: { entries?: RawTreeEntry[] } | null,
) => {
  invariant(tree?.entries, `Tree not found: ${path}`)
  return sortTreeEntries(
    tree.entries.map((entry) => toTreeEntry(repository, entry)),
  )
}

const fetchTreeEntriesBatch = async (
  client: Octokit,
  repository: RepositoryInfo,
  paths: string[],
) => {
  const variables = paths.map((_, index) => `$expression${index}: String!`)
  const response = await client.graphql<{
    repository: Record<string, { entries?: RawTreeEntry[] } | null>
  }>(
    `
      query ($owner: String!, $repo: String!, ${variables.join(', ')}) {
        repository(owner: $owner, name: $repo) {
          ${paths
            .map(
              (_, index) =>
                `tree${index}: object(expression: $expression${index}) { ${ENTRIES} }`,
            )
            .join('\n')}
        }
      }
    `,
    {
      owner: repository.owner,
      repo: repository.repo,
      ...Object.fromEntries(
        paths.map((path, index) => [
          `expression${index}`,
          `${repository.ref}:${path}`,
        ]),
      ),
    },
  )
  return paths.map((_, index) => response.repository[`tree${index}`])
}

// Directories that are asked for at the same time share a request
export const createTreeEntriesFetcher = (client: Octokit) => {
  type Trees = Awaited<ReturnType<typeof fetchTreeEntriesBatch>> | null
  type Batch = { paths: string[]; trees: Promise<Trees> }
  const batches = new Map<string, Batch>()

  return async (repository: RepositoryInfo, path: string) => {
    const key = JSON.stringify(repository)
    let batch = batches.get(key)
    if (!batch || batch.paths.length === MAX_BATCH_SIZE) {
      const paths: string[] = []
      batch = {
        paths,
        trees: Promise.resolve().then(() => {
          if (batches.get(key)?.paths === paths) {
            batches.delete(key)
          }
          return paths.length > 1
            ? fetchTreeEntriesBatch(client, repository, paths).catch(() => null)
            : null
        }),
      }
      batches.set(key, batch)
    }
    const index = batch.paths.push(path) - 1
    const trees = await batch.trees
    // One bad directory fails the whole request, so each gets its own then
    return trees
      ? toTreeEntries(repository, path, trees[index])
      : fetchTreeEntries(client, repository, path)
  }
}

export const sortTreeEntries = (entries: TreeEntry[]) =>
  entries.toSorted(
    (a, b) =>
      SORT_ORDER.indexOf(a.kind) - SORT_ORDER.indexOf(b.kind) ||
      compareNames(a.name, b.name),
  )

export const resolveSymlink = async (
  client: Octokit,
  repository: RepositoryInfo,
  path: string,
): Promise<SymlinkTarget> => {
  const symlink = await fetchObject<{ text: string | null }>(
    client,
    repository,
    path,
    '... on Blob { text }',
  )
  invariant(symlink?.text, `Symlink target not found: ${path}`)

  const targetPath = resolveRelativePath(path, symlink.text)
  const target = await fetchObject<{
    __typename: 'Tree' | 'Blob' | 'Commit'
    oid: string
  }>(client, repository, targetPath, '__typename oid')

  invariant(target, `Broken symlink: ${path} → ${targetPath}`)
  invariant(target.__typename !== 'Commit', 'Symlink to submodule')

  return target.__typename === 'Tree'
    ? { kind: 'dir', path: targetPath }
    : { kind: 'file', path: targetPath, sha: target.oid }
}

const fetchObject = async <T>(
  client: Octokit,
  repository: RepositoryInfo,
  path: string,
  fields: string,
) => {
  const response = await client.graphql<{
    repository: { object: T | null }
  }>(
    `
      query ($owner: String!, $repo: String!, $expression: String!) {
        repository(owner: $owner, name: $repo) {
          object(expression: $expression) {
            ${fields}
          }
        }
      }
    `,
    {
      owner: repository.owner,
      repo: repository.repo,
      expression: `${repository.ref}:${path}`,
    },
  )
  return response.repository.object
}

const toTreeEntry = (
  repository: RepositoryInfo,
  entry: RawTreeEntry,
): TreeEntry => {
  const { name, path, type, mode, oid, submodule } = entry
  if (type === 'tree') {
    return { kind: 'dir', name, path }
  }
  if (type === 'commit') {
    invariant(submodule, `Submodule without url: ${path}`)
    return {
      kind: 'submodule',
      name,
      path,
      repository: getSubmoduleRepository(repository, submodule.gitUrl, oid),
    }
  }
  if (mode === SYMLINK_MODE) {
    return { kind: 'symlink', name, path }
  }
  return {
    kind: 'file',
    name,
    path,
    sha: oid,
    size: entry.size,
    lineCount: entry.lineCount ?? undefined,
    isGenerated: entry.isGenerated,
    language: entry.language ?? undefined,
  }
}

// gitUrl can be ssh, https or relative to the parent repository
const getSubmoduleRepository = (
  { owner, repo }: RepositoryInfo,
  gitUrl: string,
  oid: string,
): RepositoryInfo => {
  const { pathname } = new URL(
    gitUrl.replace(/^git@github\.com:/, 'https://github.com/'),
    `https://github.com/${owner}/${repo}/`,
  )
  const [submoduleOwner, submoduleRepo] = pathname
    .slice(1)
    .replace(/\.git$/, '')
    .split('/')
  return { owner: submoduleOwner, repo: submoduleRepo, ref: oid }
}

export const resolveRelativePath = (symlinkPath: string, target: string) => {
  const parts = symlinkPath.split('/').slice(0, -1)
  for (const part of target.split('/')) {
    if (part === '..') {
      parts.pop()
    } else if (part !== '.') {
      parts.push(part)
    }
  }
  return parts.join('/')
}
