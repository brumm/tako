import { Octokit } from '@octokit/rest'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchRepoPaths, getListedEntries } from './repo-paths'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

describe('fetchRepoPaths', () => {
  it('lists the paths of the commit', async () => {
    let sha
    server.use(
      http.get('https://github.com/brumm/tako/tree-list/:sha', ({ params }) => {
        sha = params.sha
        return HttpResponse.json({ paths: ['README.md', 'src/a.ts'] })
      }),
    )
    expect(await fetchRepoPaths(new Octokit(), repository, 'abc')).toEqual({
      paths: ['README.md', 'src/a.ts'],
      isTruncated: false,
    })
    expect(sha).toBe('abc')
  })

  it('falls back to the api', async () => {
    server.use(
      http.get('https://github.com/brumm/tako/tree-list/abc', () =>
        HttpResponse.json({}, { status: 404 }),
      ),
      http.get('https://api.github.com/repos/brumm/tako/git/trees/abc', () =>
        HttpResponse.json({
          truncated: true,
          tree: [
            { path: 'src', type: 'tree' },
            { path: 'src/a.ts', type: 'blob' },
            { path: 'sub', type: 'commit' },
          ],
        }),
      ),
    )
    expect(await fetchRepoPaths(new Octokit(), repository, 'abc')).toEqual({
      paths: ['src/a.ts'],
      isTruncated: true,
    })
  })
})

it('lists directories from file paths', () => {
  const paths = ['README.md', 'src/a/deep/x.ts', 'src/a/y.ts', 'src/z.ts']
  expect(getListedEntries(paths, '')).toEqual([
    { kind: 'file', name: 'README.md', path: 'README.md' },
    { kind: 'dir', name: 'src', path: 'src' },
  ])
  expect(getListedEntries(paths, 'src')).toEqual([
    { kind: 'dir', name: 'a', path: 'src/a' },
    { kind: 'file', name: 'z.ts', path: 'src/z.ts' },
  ])
  expect(getListedEntries(paths, 'src/a')?.map(({ name }) => name)).toEqual([
    'deep',
    'y.ts',
  ])
  expect(getListedEntries(paths, 'nope')).toBeUndefined()
})
