import type { PreviewFile } from '../types'

const LFS_POINTER = 'version https://git-lfs.github.com/spec/'

// Only there when signed out
const isPrivatePage = () =>
  document.querySelector<HTMLMetaElement>(
    'meta[name=octolytics-dimension-repository_public]',
  )?.content === 'false'

// Whether the CDN has files of a repository, it doesn't for private ones
const availability = new Map<string, boolean>()

// Where GitHub redirects to for raw files, much faster than going through
// github.com or the api. Going by commit it's never outdated. Resolves to
// undefined when the file has to come from elsewhere
export const fetchCdnFile = async (
  {
    repository: { owner, repo },
    path,
  }: Pick<PreviewFile, 'repository' | 'path'>,
  commitSha: string | undefined,
) => {
  const repositoryKey = `${owner}/${repo}`
  if (
    !commitSha ||
    isPrivatePage() ||
    availability.get(repositoryKey) === false
  ) {
    return undefined
  }
  try {
    const url = [owner, repo, commitSha, ...path.split('/')]
      .map(encodeURIComponent)
      .join('/')
    const response = await fetch(`https://raw.githubusercontent.com/${url}`)
    if (response.ok) {
      availability.set(repositoryKey, true)
    } else {
      if (response.status === 404 && !availability.has(repositoryKey)) {
        availability.set(repositoryKey, false)
      }
      return undefined
    }
    if (response.headers.get('Content-Type') === 'application/octet-stream') {
      return null
    }
    const text = await response.text()
    if (text.startsWith(LFS_POINTER)) {
      return undefined
    }
    return text.includes('\0') ? null : text
  } catch {
    return undefined
  }
}
