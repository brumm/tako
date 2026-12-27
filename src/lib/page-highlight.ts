import invariant from 'tiny-invariant'
import type { RepositoryInfo } from '../types'
import { assertOk, pageFetch } from './github-page-api'
import { blobUrl } from './repo-urls'

type StyledRange = [start: number, end: number, className: string]

type StyledBlob = {
  // null for files GitHub doesn't show
  rawLines: string[] | null
  // Either of them, html for most files and ranges for large ones
  colorizedLines?: string[] | null
  stylingDirectives?: (StyledRange[] | null)[] | null
}

const DATA_START = 'data-target="react-app.embeddedData">'

// GitHub's file page is the only place that has a file's colors without sending
// its text first. The page is undocumented, callers need a fallback
export const fetchPageHighlight = async (
  repository: RepositoryInfo,
  path: string,
) => {
  const response = await pageFetch(
    `https://github.com${blobUrl(repository, path)}`,
    { headers: { Accept: 'text/html' } },
  )
  const page = await assertOk(response, path).text()
  const start = page.indexOf(DATA_START)
  invariant(start !== -1, `No data in page: ${path}`)
  const { payload } = JSON.parse(
    page.slice(
      start + DATA_START.length,
      page.indexOf('</script>', start + DATA_START.length),
    ),
  ) as { payload: { 'codeViewBlobLayoutRoute.StyledBlob'?: StyledBlob } }
  const { rawLines, colorizedLines, stylingDirectives } =
    payload['codeViewBlobLayoutRoute.StyledBlob'] ?? {}
  const lines =
    colorizedLines ??
    (stylingDirectives &&
      rawLines?.map((line, index) =>
        highlightLine(line, stylingDirectives[index] ?? []),
      ))
  if (!rawLines || lines?.length !== rawLines.length) {
    return null
  }

  return {
    text: normalizeText(rawLines.join('\n')),
    html: `<pre>${lines.join('\n')}</pre>`,
  }
}

// The page and raw files differ in line endings
export const normalizeText = (text: string) =>
  text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trimEnd()

// Ranges come sorted, those within others follow them
const highlightLine = (line: string, ranges: StyledRange[]) => {
  const openEnds: number[] = []
  let html = ''
  let position = 0
  const advance = (to: number) => {
    html += escapeHtml(line.slice(position, to))
    position = Math.max(position, to)
  }
  const closeUntil = (start: number) => {
    while (openEnds.length && openEnds.at(-1)! <= start) {
      advance(openEnds.pop()!)
      html += '</span>'
    }
  }

  for (const [start, end, className] of ranges) {
    closeUntil(start)
    advance(start)
    html += `<span class="${escapeHtml(className)}">`
    openEnds.push(Math.min(end, openEnds.at(-1) ?? line.length))
  }
  closeUntil(Infinity)
  advance(line.length)
  return html
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
