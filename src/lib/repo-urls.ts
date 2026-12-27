import type { RepositoryInfo } from '../types'

export const encodePath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/')

export const blobUrl = ({ owner, repo, ref }: RepositoryInfo, path: string) =>
  `/${owner}/${repo}/blob/${encodePath(ref)}/${encodePath(path)}`

export const rawUrl = ({ owner, repo, ref }: RepositoryInfo, path: string) =>
  `https://github.com/${owner}/${repo}/raw/${encodePath(ref)}/${encodePath(path)}`
