import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchSymbols } from './symbols'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

const symbol = (
  name: string,
  kind: string,
  [extent_start, extent_end]: [number, number],
  line_number: number,
) => ({
  name,
  kind,
  extent_start,
  extent_end,
  ident_utf16: { start: { line_number } },
})

const mockSymbols = (symbols: unknown) =>
  server.use(
    http.get('https://github.com/brumm/tako/blob/main/a.ts', () =>
      HttpResponse.json({ payload: { codeViewBlobRoute: { symbols } } }),
    ),
  )

describe('fetchSymbols', () => {
  it('nests symbols by extent', async () => {
    mockSymbols({
      timed_out: false,
      not_analyzed: false,
      symbols: [
        symbol('after', 'function', [110, 120], 9),
        symbol('Foo', 'class', [0, 100], 0),
        symbol('bar', 'method', [10, 50], 2),
        symbol('baz', 'method', [60, 90], 5),
      ],
    })

    expect(await fetchSymbols(repository, 'a.ts')).toEqual({
      status: 'complete',
      items: [
        { name: 'Foo', kind: 'class', line: 1, depth: 0 },
        { name: 'bar', kind: 'method', line: 3, depth: 1 },
        { name: 'baz', kind: 'method', line: 6, depth: 1 },
        { name: 'after', kind: 'function', line: 10, depth: 0 },
      ],
    })
  })

  it('cleans up markdown headings', async () => {
    mockSymbols({
      timed_out: true,
      not_analyzed: false,
      symbols: [
        symbol(
          '[Tako](https://x.com) `v1` ![badge](b.svg)',
          'section_1',
          [0, 9],
          0,
        ),
      ],
    })

    expect(await fetchSymbols(repository, 'a.ts')).toEqual({
      status: 'timedOut',
      items: [{ name: 'Tako v1', kind: 'heading', line: 1, depth: 0 }],
    })
  })

  it('handles files without analysis', async () => {
    mockSymbols(null)
    expect(await fetchSymbols(repository, 'a.ts')).toEqual({
      status: 'notAnalyzed',
      items: [],
    })
  })
})
