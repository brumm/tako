import { describe, expect, it } from 'vitest'
import { createCandidates, fuzzyMatch } from './fuzzy-match'

const search = (query: string, paths: string[], limit = 10) =>
  fuzzyMatch(createCandidates(paths), query, limit)

const order = (query: string, paths: string[]) =>
  search(query, paths).matches.map((match) => match.path)

const matched = (query: string, path: string) =>
  search(query, [path])
    .matches[0].positions.map((position) => path[position])
    .join('')

describe('fuzzyMatch', () => {
  it('only matches subsequences', () => {
    expect(order('abc', ['a/b/c', 'acb', 'ab', 'xaxbxc'])).toEqual([
      'a/b/c',
      'xaxbxc',
    ])
  })

  it('ignores case and spaces', () => {
    expect(order('READ me', ['readme.md'])).toEqual(['readme.md'])
  })

  it('prefers the basename over directories', () => {
    expect(order('item', ['item/a.ts', 'src/components/Item.tsx'])[0]).toBe(
      'src/components/Item.tsx',
    )
  })

  it('prefers contiguous runs over scattered characters', () => {
    expect(order('store', ['src/s_t_o_r_e.ts', 'src/store.ts'])[0]).toBe(
      'src/store.ts',
    )
  })

  it('prefers word boundaries', () => {
    expect(order('rpq', ['src/carpq.ts', 'src/RepoPathsQuery.ts'])[0]).toBe(
      'src/RepoPathsQuery.ts',
    )
  })

  it('prefers shorter paths for equal matches', () => {
    expect(order('index', ['a/b/c/index.ts', 'a/index.ts'])[0]).toBe(
      'a/index.ts',
    )
  })

  it('returns the positions of the best match', () => {
    const path = 'item/src/Item.tsx'
    expect(search('item', [path]).matches[0].positions).toEqual([9, 10, 11, 12])
    expect(matched('srcitem', path)).toBe('srcItem')
  })

  it('limits the matches but counts all of them', () => {
    const paths = Array.from({ length: 30 }, (_, index) => `file${index}.ts`)
    expect(search('file', paths, 5)).toMatchObject({ total: 30 })
    expect(search('file', paths, 5).matches).toHaveLength(5)
    expect(search('', paths, 5).matches[0].path).toBe('file0.ts')
  })

  it('survives characters that change length when lower cased', () => {
    expect(search('b', ['İİ/b']).matches[0].positions).toEqual([3])
  })
})
