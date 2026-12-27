import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'

export type CommitInfo = {
  title: string
  message: string
  date: string
  url: string
}

type RawCommitInfo = {
  oid: string
  url: string
  date: string
  shortMessageHtmlLink: { value: string }
}

// Undocumented endpoint behind github.com's own file list: latest commit of
// every entry in a directory in one request, authenticated by session cookie
export const fetchTreeCommitInfo = async (
  { owner, repo, ref }: RepositoryInfo,
  path: string,
) => {
  const segments = [owner, repo, 'tree-commit-info', ...ref.split('/')]
  if (path) {
    segments.push(...path.split('/'))
  }
  const response = await pageFetch(
    `https://github.com/${segments.map(encodeURIComponent).join('/')}`,
    { headers: { Accept: 'application/json' } },
  )
  invariant(response.ok, `tree-commit-info ${response.status}: ${path}`)

  const { entries } = (await response.json()) as {
    entries: Record<string, RawCommitInfo>
  }
  // GitHub collapses single-child directories into one entry ("docker/worker")
  return Object.fromEntries(
    Object.entries(entries).map(([name, commit]) => [
      name.split('/')[0],
      toCommitInfo(commit),
    ]),
  )
}

const toCommitInfo = ({
  url,
  date,
  shortMessageHtmlLink,
}: RawCommitInfo): CommitInfo => {
  // Issue references split the message into multiple sibling links
  const { body } = new DOMParser().parseFromString(
    shortMessageHtmlLink.value,
    'text/html',
  )
  const title = body.textContent ?? ''
  return {
    title,
    message: body.querySelector('a')?.getAttribute('title') || title,
    date,
    url,
  }
}

// Firefox content scripts only send the page's cookies through content.fetch
const pageFetch: typeof fetch =
  (globalThis as { content?: { fetch: typeof fetch } }).content?.fetch ??
  ((input, init) => fetch(input, init))
