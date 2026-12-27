import type { RepositoryInfo } from '../types'
import { fetchPageJson } from './github-page-api'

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

// Latest commit of every entry in a directory in one request
export const fetchTreeCommitInfo = async (
  repository: RepositoryInfo,
  path: string,
) => {
  const { entries } = await fetchPageJson<{
    entries: Record<string, RawCommitInfo>
  }>(repository, 'tree-commit-info', path)
  // GitHub collapses single-child directories into one entry ("docker/worker")
  return Object.fromEntries(
    Object.entries(entries).map(([name, commit]) => [
      name.split('/')[0],
      toCommitInfo(commit),
    ]),
  )
}

export const getMessageTitle = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''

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
