import type { RepositoryInfo } from '../types'

// Undocumented endpoints behind github.com's own UI, authenticated by session
// cookie. They can change without notice, callers need a fallback.
export const fetchPageJson = async <T>(
  { owner, repo, ref }: RepositoryInfo,
  route: string,
  path = '',
) =>
  fetchGithubJson<T>([
    owner,
    repo,
    route,
    ...ref.split('/'),
    ...(path ? path.split('/') : []),
  ])

export const fetchGithubJson = async <T>(segments: string[]) => {
  const response = await pageFetch(
    `https://github.com/${segments.map(encodeURIComponent).join('/')}`,
    { headers: { Accept: 'application/json' } },
  )
  return (await assertOk(response, segments.join('/')).json()) as T
}

// Keeps the status, queries decide by it whether to retry
export const assertOk = (response: Response, name: string) => {
  if (!response.ok) {
    throw Object.assign(new Error(`${name} ${response.status}`), {
      status: response.status,
    })
  }
  return response
}

// Firefox content scripts only send the page's cookies through content.fetch
export const pageFetch: typeof fetch =
  (globalThis as { content?: { fetch: typeof fetch } }).content?.fetch ??
  ((input, init) => fetch(input, init))
