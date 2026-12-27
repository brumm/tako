import type { RepositoryInfo } from '../types'
import { sortTreeEntries, TreeEntry } from './repo-tree'

export type PageTree = {
  repository: RepositoryInfo
  path: string
  entries: TreeEntry[]
  isComplete: boolean
  commitCount?: string
}

// GitHub renders the other rows once it has hydrated
const MAX_RENDERED_ROWS = 100
const LABEL =
  /^(.+), \((Directory|File|Submodule|Symlink to file|Symlink to directory)\)$/

// Reads the directory from the table GitHub rendered, which saves the requests
// for it. Resolves to null for anything unexpected, callers fetch it instead
export const readPageTree = (
  fileTree: Element,
  {
    owner,
    repo,
    refAndPath,
  }: { owner: string; repo: string; refAndPath?: string },
): PageTree | null => {
  const base = `/${owner}/${repo}/`
  const parseUrl = (link: Element | null) => {
    const url = decode(link?.getAttribute('href') ?? '')
    const [, route, rest] =
      url.toLowerCase().startsWith(base.toLowerCase()) && url.startsWith('/')
        ? (url.slice(base.length - 1).match(/^\/(tree|blob)\/(.+)$/) ?? [])
        : []
    return route ? rest : null
  }

  const links = [...fileTree.querySelectorAll('tr[id^=folder-row-]')]
    .map((row) => row.querySelector('a[aria-label]'))
    .filter((link) => link?.getAttribute('data-testid') !== 'up-tree')
  const rows = links.map((link) => {
    const [, name, kind] = link?.getAttribute('aria-label')?.match(LABEL) ?? []
    return { name, kind, link }
  })

  const first = rows.find(({ kind }) => kind !== 'Submodule')
  const firstPath = parseUrl(first?.link ?? null)
  if (!first?.name || !firstPath?.endsWith(`/${first.name}`)) {
    return null
  }
  const parent = firstPath.slice(0, -first.name.length - 1)
  if (refAndPath !== undefined && refAndPath !== parent) {
    return null
  }

  const isDirectory = fileTree.querySelector('[data-testid=up-tree]') !== null
  const ref = isDirectory
    ? parseUrl(document.querySelector('[data-testid=breadcrumbs-repo-link]'))
    : parent
  if (!ref || !(parent === ref || parent.startsWith(`${ref}/`))) {
    return null
  }
  const path = parent.slice(ref.length + 1)
  if (isDirectory !== (path !== '')) {
    return null
  }

  const entries: TreeEntry[] = []
  for (const { name: label, kind, link } of rows) {
    if (!label) {
      return null
    }
    // GitHub collapses single-child directories into one row ("docker/worker")
    const [name] = label.split('/')
    const entry = { name, path: path ? `${path}/${name}` : name }
    switch (kind) {
      case 'Directory': {
        entries.push({ kind: 'dir', ...entry })
        break
      }
      case 'File': {
        entries.push({ kind: 'file', ...entry })
        break
      }
      case 'Submodule': {
        const [, subOwner, subRepo, route, subRef] =
          link?.getAttribute('href')?.split('/') ?? []
        if (route !== 'tree' || !subRef) {
          return null
        }
        entries.push({
          kind: 'submodule',
          ...entry,
          repository: { owner: subOwner, repo: subRepo, ref: subRef },
        })
        break
      }
      default: {
        entries.push({ kind: 'symlink', ...entry })
      }
    }
  }

  return {
    repository: { owner, repo, ref },
    path,
    entries: sortTreeEntries(entries),
    isComplete: rows.length < MAX_RENDERED_ROWS,
    commitCount: [...fileTree.querySelectorAll('a[href*="/commits/"]')]
      .map((link) => link.textContent?.match(/[\d,]+/)?.[0])
      .find(Boolean),
  }
}

const decode = (url: string) => {
  try {
    return decodeURIComponent(url)
  } catch {
    return ''
  }
}
