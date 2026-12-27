import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'

// Undocumented endpoints behind github.com's own UI, authenticated by session
// cookie. They can change without notice, callers need a fallback.
export const fetchPageJson = async <T>(
  { owner, repo, ref }: RepositoryInfo,
  route: string,
  path = '',
) => {
  const segments = [owner, repo, route, ...ref.split('/')]
  if (path) {
    segments.push(...path.split('/'))
  }
  const response = await pageFetch(
    `https://github.com/${segments.map(encodeURIComponent).join('/')}`,
    { headers: { Accept: 'application/json' } },
  )
  invariant(response.ok, `${route} ${response.status}: ${path}`)
  return (await response.json()) as T
}

// Firefox content scripts only send the page's cookies through content.fetch
export const pageFetch: typeof fetch =
  (globalThis as { content?: { fetch: typeof fetch } }).content?.fetch ??
  ((input, init) => fetch(input, init))
