import type { RepositorySource } from '../components/Tako'
import { comparisonQueryConfig } from '../hooks/useComparison'
import { repoContentsQueryConfig } from '../hooks/useRepoContentsQuery'
import { symlinkQueryConfig } from '../hooks/useSymlinkQuery'
import { queryClient } from '../queryClient'
import type { PreviewFile } from '../types'

// Walks the tree like a user would, through symlinks and into submodules
export const resolveVirtualPath = async (
  { source, repository }: RepositorySource,
  virtualPath: string,
  rootPath = '',
): Promise<PreviewFile | null> => {
  const isInRoot = rootPath !== '' && virtualPath.startsWith(`${rootPath}/`)
  let path = isInRoot ? rootPath : ''
  const names = virtualPath.slice(isInRoot ? rootPath.length + 1 : 0).split('/')

  // Most paths lead through plain directories, which can load all at once
  for (let depth = 1; depth < names.length; depth++) {
    queryClient.prefetchQuery(
      repoContentsQueryConfig(
        { source, repository },
        [path, ...names.slice(0, depth)].filter(Boolean).join('/'),
      ),
    )
  }

  for (const [index, name] of names.entries()) {
    const tako = { source, repository }
    const entries = await queryClient.fetchQuery(
      repoContentsQueryConfig(tako, path),
    )
    const entry = entries.find((entry) => entry.name === name)
    if (!entry) {
      return null
    }
    if (entry.kind === 'submodule') {
      repository = entry.repository
      path = ''
      continue
    }

    const target =
      entry.kind === 'symlink'
        ? await queryClient.fetchQuery(symlinkQueryConfig(tako, entry.path))
        : entry
    if (target.kind === 'file') {
      return index === names.length - 1
        ? {
            path: target.path,
            sha: target.sha,
            size: target.size,
            repository,
            virtualPath,
          }
        : null
    }
    path = target.path
  }

  return null
}

// Files that a comparison lists as removed aren't in the tree anymore
export const resolveRemovedFile = async (
  tako: RepositorySource,
  path: string,
  compareBase: string,
): Promise<PreviewFile | null> => {
  const { files, baseRepository } = await queryClient.fetchQuery(
    comparisonQueryConfig(tako, compareBase),
  )
  const file = files.get(path)
  return file?.status === 'removed'
    ? { path, sha: file.sha, repository: baseRepository, virtualPath: path }
    : null
}
