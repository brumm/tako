import type { RepositoryInfo } from '../types'
import { blobUrl, rawUrl } from './repo-urls'

// The API rejects texts over 400 KB, leave room for fences
const MAX_API_BYTES = 399_000

export const canRenderMarkdown = (text: string) =>
  text.length <= MAX_API_BYTES &&
  new TextEncoder().encode(text).length <= MAX_API_BYTES

export const toCodeBlock = (text: string, language: string) => {
  const longestRun = (text.match(/`{3,}/g) ?? []).reduce(
    (longest, run) => Math.max(longest, run.length),
    0,
  )
  const fence = '`'.repeat(Math.max(3, longestRun + 1))
  return `${fence}${language}\n${text}\n${fence}`
}

export const frontmatterToCodeBlock = (text: string) =>
  text.replace(
    /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/,
    (_, frontmatter: string) => `${toCodeBlock(frontmatter, 'yaml')}\n\n`,
  )

// The API returns links and images as written, headings without anchors
export const rewriteMarkdownHtml = (
  html: string,
  repository: RepositoryInfo,
  path: string,
) => {
  const { body } = new DOMParser().parseFromString(html, 'text/html')

  const toRawUrl = (url: string) => {
    const target = resolveRepoPath(url, path)
    return target ? rawUrl(repository, target.path) + target.suffix : url
  }

  for (const element of body.querySelectorAll('[src]')) {
    element.setAttribute('src', toRawUrl(element.getAttribute('src')!))
  }

  for (const element of body.querySelectorAll('[srcset]')) {
    const candidates = element.getAttribute('srcset')!.split(/,\s+/)
    element.setAttribute(
      'srcset',
      candidates
        .map((candidate) => {
          const [url, ...descriptors] = candidate.trim().split(/\s+/)
          return [toRawUrl(url), ...descriptors].join(' ')
        })
        .join(', '),
    )
  }

  for (const element of body.querySelectorAll('a[href]')) {
    const target = resolveRepoPath(element.getAttribute('href')!, path)
    if (target) {
      element.setAttribute(
        'href',
        blobUrl(repository, target.path) + target.suffix,
      )
      element.setAttribute('data-repo-path', target.path)
    }
  }

  addAnchors(body)

  return body.innerHTML
}

// What github.com renders itself. Links are already absolute
export const rewriteRichText = (html: string, repository: RepositoryInfo) => {
  const { body } = new DOMParser().parseFromString(html, 'text/html')

  for (const element of body.querySelectorAll('a[href]')) {
    const path = getLinkedPath(element.getAttribute('href')!, repository)
    if (path) {
      element.setAttribute('data-repo-path', path)
    }
  }

  addAnchors(body)

  return (body.querySelector('article') ?? body).innerHTML
}

const getLinkedPath = (href: string, { owner, repo, ref }: RepositoryInfo) => {
  try {
    const { origin, pathname } = new URL(href, 'https://github.com')
    const url = origin + decodeURIComponent(pathname)
    const [base] = ['blob', 'tree']
      .map((route) => `https://github.com/${owner}/${repo}/${route}/${ref}/`)
      .filter((base) => url.toLowerCase().startsWith(base.toLowerCase()))
    return base && url.slice(base.length)
  } catch {
    return null
  }
}

const addAnchors = (body: HTMLElement) => {
  const slugCounts = new Map<string, number>()
  for (const heading of body.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    const slug = slugify(heading.textContent ?? '')
    const count = slugCounts.get(slug) ?? 0
    slugCounts.set(slug, count + 1)
    heading.setAttribute('data-anchor', count ? `${slug}-${count}` : slug)
  }
}

// Leading slashes are relative to the repository root, not to github.com
const resolveRepoPath = (url: string, path: string) => {
  if (!url || url.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(url)) {
    return null
  }
  const origin = 'https://repository.invalid'
  try {
    const resolved = new URL(
      url,
      `${origin}/${path.split('/').map(encodeURIComponent).join('/')}`,
    )
    if (resolved.origin !== origin) {
      return null
    }
    return {
      path: decodeURIComponent(resolved.pathname).replace(/^\/|\/$/g, ''),
      suffix: resolved.search + resolved.hash,
    }
  } catch {
    return null
  }
}

const slugify = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-')
