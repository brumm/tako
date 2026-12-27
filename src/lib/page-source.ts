import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'
import { fetchPageBlame } from './blame'
import { fetchPageComparison } from './compare'
import { getExtension } from './file-kind'
import {
  assertOk,
  fetchGithubJson,
  fetchPageJson,
  pageFetch,
} from './github-page-api'
import type { LatestCommit } from './latest-commit'
import { rewriteRichText } from './markdown'
import { fetchPageRefs } from './refs'
import { fetchPageRepoPaths } from './repo-paths'
import {
  resolveRelativePath,
  sortTreeEntries,
  SymlinkTarget,
  TreeEntry,
} from './repo-tree'
import { rawUrl } from './repo-urls'
import type { Source } from './source'
import { getMessageTitle } from './tree-commit-info'

type RawItem = {
  name: string
  path: string
  contentType:
    | 'directory'
    | 'file'
    | 'submodule'
    | 'symlink_directory'
    | 'symlink_file'
  submoduleUrl?: string | null
  submoduleDisplayName?: string
}

type RawTree = {
  path: string
  refInfo: { name: string; currentOid: string }
  tree: { items: RawItem[]; totalCount: number }
}

type RawRepo = RawTree & { overview?: { commitCount?: string } }

type RawLatestCommit = {
  oid: string
  shortMessageHtmlLink: string
  author: { login?: string | null; avatarUrl: string } | null
}

const fetchTree = async (repository: RepositoryInfo, path: string) => {
  const { payload } = await fetchPageJson<{
    payload: { codeViewTreeRoute: RawTree }
  }>(repository, 'tree', path)
  return payload.codeViewTreeRoute
}

const fetchRepo = async (owner: string, repo: string) => {
  const { payload } = await fetchGithubJson<{
    payload: { codeViewRepoRoute: RawRepo }
  }>([owner, repo])
  return payload.codeViewRepoRoute
}

const resolveRepository: Source['resolveRepository'] = async (
  owner,
  repo,
  refAndPath,
) => {
  const { refInfo, path } = refAndPath
    ? await fetchTree({ owner, repo, ref: refAndPath }, '')
    : await fetchRepo(owner, repo)
  invariant(refInfo.currentOid, `Ref not found: ${refAndPath}`)
  return {
    repository: { owner, repo, ref: refInfo.name },
    path: path === '/' ? '' : path,
  }
}

const fetchTreeEntries: Source['fetchTreeEntries'] = async (
  repository,
  path,
) => {
  const { refInfo, tree } = await fetchTree(repository, path)
  const entries = tree.items.map((item) => toTreeEntry(repository, item, path))
  // Directories are cut off at 1000 entries
  if (tree.items.length < tree.totalCount) {
    const { paths } = await fetchPageRepoPaths(repository, refInfo.currentOid)
    const names = new Set(entries.map((entry) => entry.name))
    entries.push(
      ...getChildren(paths, path).filter((entry) => !names.has(entry.name)),
    )
  }
  return sortTreeEntries(entries)
}

const toTreeEntry = (
  { owner, repo }: RepositoryInfo,
  { name, path, contentType, submoduleUrl, submoduleDisplayName }: RawItem,
  parentPath: string,
): TreeEntry => {
  switch (contentType) {
    case 'directory': {
      // GitHub collapses single-child directories into one item ("docker/worker")
      const [firstName] = name.split('/')
      return {
        kind: 'dir',
        name: firstName,
        path: joinPath(parentPath, firstName),
      }
    }
    case 'submodule': {
      // There is no url for submodules hosted elsewhere, opening those fails
      const [subOwner, subRepo, , ref] = submoduleUrl?.split('/').slice(1) ?? [
        owner,
        repo,
        '',
        submoduleDisplayName?.split(' @ ')[1] ?? '',
      ]
      return {
        kind: 'submodule',
        name,
        path,
        repository: { owner: subOwner, repo: subRepo, ref },
      }
    }
    case 'symlink_directory':
    case 'symlink_file': {
      return { kind: 'symlink', name, path }
    }
    default: {
      return { kind: 'file', name, path }
    }
  }
}

const joinPath = (parentPath: string, name: string) =>
  parentPath ? `${parentPath}/${name}` : name

const getChildren = (paths: string[], parentPath: string) => {
  const prefix = parentPath && `${parentPath}/`
  const children = new Map<string, TreeEntry>()
  for (const path of paths) {
    if (path.startsWith(prefix)) {
      const [name, ...rest] = path.slice(prefix.length).split('/')
      children.set(name, {
        kind: rest.length > 0 ? 'dir' : 'file',
        name,
        path: prefix + name,
      })
    }
  }
  return [...children.values()]
}

const resolveSymlink: Source['resolveSymlink'] = async (
  repository,
  path,
): Promise<SymlinkTarget> => {
  // The raw content of a symlink is the path it points to
  const link = await fetchRawFile({ repository, path })
  invariant(link, `Symlink target not found: ${path}`)

  const targetPath = resolveRelativePath(path, link.replace(/\/$/, ''))
  if (!targetPath) {
    return { kind: 'dir', path: '' }
  }
  const parentPath = targetPath.split('/').slice(0, -1).join('/')
  const siblings = await fetchTreeEntries(repository, parentPath)
  const target = siblings.find((entry) => entry.path === targetPath)
  invariant(target, `Broken symlink: ${path} → ${targetPath}`)
  invariant(target.kind !== 'submodule', 'Symlink to submodule')

  return { kind: target.kind === 'dir' ? 'dir' : 'file', path: targetPath }
}

const fetchLatestCommit = async (
  repository: RepositoryInfo,
): Promise<LatestCommit> => {
  const [commit, repo] = await Promise.all([
    fetchPageJson<RawLatestCommit>(repository, 'latest-commit'),
    fetchRepo(repository.owner, repository.repo).catch(() => null),
  ])
  return {
    sha: commit.oid,
    title: getMessageTitle(commit.shortMessageHtmlLink),
    author: commit.author?.login
      ? { login: commit.author.login, avatarUrl: commit.author.avatarUrl }
      : undefined,
    // Only known for the default branch
    totalCommitCount:
      repo?.refInfo.name === repository.ref
        ? repo.overview?.commitCount
        : undefined,
  }
}

const fetchRawFile: Source['fetchRawFile'] = async ({ repository, path }) => {
  const response = assertOk(await pageFetch(rawUrl(repository, path)), path)
  if (response.headers.get('Content-Type') === 'application/octet-stream') {
    return null
  }
  const text = await response.text()
  return text.includes('\0') ? null : text
}

export const pageSource: Source = {
  hasFileMetadata: false,
  resolveRepository,
  fetchTreeEntries,
  resolveSymlink,
  fetchLatestCommit,
  fetchRawFile,
  fetchRepoPaths: fetchPageRepoPaths,
  fetchBlame: fetchPageBlame,
  fetchComparison: fetchPageComparison,
  fetchRefs: fetchPageRefs,
  renderMarkdown: async (repository, path) => {
    const { payload } = await fetchPageJson<{
      payload: { codeViewBlobRoute: { richText: string | null } }
    }>(repository, 'blob', path)
    const { richText } = payload.codeViewBlobRoute
    invariant(richText, `No rendered markdown: ${path}`)
    return rewriteRichText(richText, repository)
  },
  highlightCode: async (_repository, path, text) => {
    const { highlight } = await import('./highlight')
    return highlight(text, getExtension(path))
  },
}
