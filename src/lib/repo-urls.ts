import type { RepositoryInfo } from '../types'

export const encodePath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/')

const fileUrl =
  (route: string) =>
  ({ owner, repo, ref }: RepositoryInfo, path: string) =>
    `/${owner}/${repo}/${route}/${encodePath(ref)}/${encodePath(path)}`

export const blobUrl = fileUrl('blob')
export const blameUrl = fileUrl('blame')
export const historyUrl = fileUrl('commits')

export const treeUrl = ({ owner, repo, ref }: RepositoryInfo, path?: string) =>
  `/${owner}/${repo}/tree/${encodePath(ref)}` +
  (path ? `/${encodePath(path)}` : '')

export const rawUrl = (repository: RepositoryInfo, path: string) =>
  `https://github.com${fileUrl('raw')(repository, path)}`

// Submodules and permalinks point at commits, only branches can be edited
export const editUrl = (repository: RepositoryInfo, path: string) =>
  /^[0-9a-f]{40}$/.test(repository.ref)
    ? null
    : fileUrl('edit')(repository, path)

export const compareUrl = (
  { owner, repo, ref }: RepositoryInfo,
  base: string,
) => `/${owner}/${repo}/compare/${encodePath(base)}...${encodePath(ref)}`
