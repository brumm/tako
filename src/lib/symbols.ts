import type { RepositoryInfo } from '../types'
import { fetchPageJson } from './github-page-api'

export type OutlineItem = {
  name: string
  kind: string
  line: number
  depth: number
}

export type Outline = {
  items: OutlineItem[]
  status: 'complete' | 'timedOut' | 'notAnalyzed'
}

type RawSymbol = {
  name: string
  kind: string
  extent_start: number
  extent_end: number
  ident_utf16: { start: { line_number: number } }
}

type RawSymbols = {
  symbols: RawSymbol[]
  timed_out: boolean
  not_analyzed: boolean
}

export const fetchSymbols = async (
  repository: RepositoryInfo,
  path: string,
): Promise<Outline> => {
  const { payload } = await fetchPageJson<{
    payload: { codeViewBlobRoute: { symbols: RawSymbols | null } }
  }>(repository, 'blob', path)
  const { symbols } = payload.codeViewBlobRoute

  if (!symbols) {
    return { items: [], status: 'notAnalyzed' }
  }
  return { items: toOutlineItems(symbols.symbols), status: getStatus(symbols) }
}

const getStatus = ({ timed_out, not_analyzed }: RawSymbols) => {
  if (timed_out) {
    return 'timedOut'
  }
  return not_analyzed ? 'notAnalyzed' : 'complete'
}

const toOutlineItems = (symbols: RawSymbol[]) => {
  const parents: RawSymbol[] = []

  return [...symbols]
    .sort(
      (a, b) => a.extent_start - b.extent_start || b.extent_end - a.extent_end,
    )
    .map((symbol): OutlineItem => {
      while (
        parents.length > 0 &&
        parents.at(-1)!.extent_end < symbol.extent_end
      ) {
        parents.pop()
      }
      const depth = parents.length
      parents.push(symbol)

      const isHeading = symbol.kind.startsWith('section_')
      return {
        name: isHeading ? stripMarkdown(symbol.name) : symbol.name,
        kind: isHeading ? 'heading' : symbol.kind,
        line: symbol.ident_utf16.start.line_number + 1,
        depth,
      }
    })
}

const stripMarkdown = (text: string) =>
  text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '')
    .trim()
