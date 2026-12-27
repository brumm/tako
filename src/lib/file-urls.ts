import type { RepositoryInfo } from '../types'

const encodePath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/')

// Submodules and permalinks point at commits, only branches can be edited
const isCommitSha = (ref: string) => /^[0-9a-f]{40}$/.test(ref)

export const fileUrls = (
  { owner, repo, ref }: RepositoryInfo,
  path: string,
) => {
  const url = (route: string) =>
    `/${owner}/${repo}/${route}/${encodePath(ref)}/${encodePath(path)}`

  return {
    blob: url('blob'),
    raw: url('raw'),
    edit: isCommitSha(ref) ? null : url('edit'),
    blame: url('blame'),
    history: url('commits'),
  }
}
