import { Octokit } from '@octokit/rest'
import invariant from 'tiny-invariant'
import type { PreviewFile } from '../types'

// Resolves to null when the content isn't text
export const fetchRawFile = async (
  client: Octokit,
  { repository, path, sha }: Pick<PreviewFile, 'repository' | 'path' | 'sha'>,
) => {
  const { owner, repo } = repository
  if (sha) {
    return fetchBlob(client, { owner, repo, sha })
  }

  const { data } = await client.repos.getContent({ ...repository, path })
  invariant(!Array.isArray(data) && data.type === 'file', `No file: ${path}`)
  // Contents leaves out files over 1 MB
  return (data.encoding as string) === 'none'
    ? fetchBlob(client, { owner, repo, sha: data.sha })
    : decodeBase64(data.content)
}

const fetchBlob = async (
  client: Octokit,
  { owner, repo, sha }: { owner: string; repo: string; sha: string },
) => {
  const { data } = await client.git.getBlob({ owner, repo, file_sha: sha })
  return decodeBase64(data.content)
}

const decodeBase64 = (content: string) => {
  const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0))
  if (bytes.includes(0)) {
    return null
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}
