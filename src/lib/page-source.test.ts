import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/setup'
import { pageSource } from './page-source'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }
const refInfo = { name: 'main', currentOid: 'abc' }

const json = (path: string, body: object, status = 200) =>
  server.use(
    http.get(`https://github.com/${path}`, () =>
      HttpResponse.json(body, { status }),
    ),
  )

const tree = (
  path: string,
  items: object[],
  { totalCount = items.length } = {},
) =>
  json(`brumm/tako/tree/main${path && `/${path}`}`, {
    payload: {
      codeViewTreeRoute: { path, refInfo, tree: { items, totalCount } },
    },
  })

const raw = (path: string, body: string, type = 'text/plain; charset=utf-8') =>
  server.use(
    http.get(`https://github.com/brumm/tako/raw/main/${path}`, () =>
      HttpResponse.text(body, { headers: { 'Content-Type': type } }),
    ),
  )

describe('resolveRepository', () => {
  it('uses the default branch', async () => {
    json('brumm/tako', {
      payload: { codeViewRepoRoute: { path: '/', refInfo } },
    })
    expect(await pageSource.resolveRepository('brumm', 'tako')).toEqual({
      repository,
      path: '',
    })
  })

  it('splits refs with slashes from the path', async () => {
    json('brumm/tako/tree/feat/x/src/lib', {
      payload: {
        codeViewTreeRoute: {
          path: 'src/lib',
          refInfo: { name: 'feat/x', currentOid: 'abc' },
        },
      },
    })
    expect(
      await pageSource.resolveRepository('brumm', 'tako', 'feat/x/src/lib'),
    ).toEqual({ repository: { ...repository, ref: 'feat/x' }, path: 'src/lib' })
  })
})

describe('fetchTreeEntries', () => {
  it('normalises and sorts items', async () => {
    tree('libs', [
      { name: 'a/b', path: 'libs/a/b', contentType: 'directory' },
      { name: 'z.ts', path: 'libs/z.ts', contentType: 'file' },
      { name: 'link', path: 'libs/link', contentType: 'symlink_file' },
      {
        name: 'sub',
        path: 'libs/sub',
        contentType: 'submodule',
        submoduleUrl: '/other/sub/tree/6bd97b3843f3',
        submoduleDisplayName: 'sub @ 6bd97b3',
      },
    ])
    expect(await pageSource.fetchTreeEntries(repository, 'libs')).toEqual([
      {
        kind: 'submodule',
        name: 'sub',
        path: 'libs/sub',
        repository: { owner: 'other', repo: 'sub', ref: '6bd97b3843f3' },
      },
      { kind: 'dir', name: 'a', path: 'libs/a' },
      { kind: 'file', name: 'z.ts', path: 'libs/z.ts' },
      { kind: 'symlink', name: 'link', path: 'libs/link' },
    ])
  })

  it('completes directories GitHub cuts off', async () => {
    tree('types', [{ name: 'a', path: 'types/a', contentType: 'directory' }], {
      totalCount: 3,
    })
    json('brumm/tako/tree-list/abc', {
      paths: ['README.md', 'types/a/x.ts', 'types/b/y.ts', 'types/c.ts'],
    })
    expect(await pageSource.fetchTreeEntries(repository, 'types')).toEqual([
      { kind: 'dir', name: 'a', path: 'types/a' },
      { kind: 'dir', name: 'b', path: 'types/b' },
      { kind: 'file', name: 'c.ts', path: 'types/c.ts' },
    ])
  })

  it('rejects with the status', async () => {
    json('brumm/tako/tree/main/nope', {}, 404)
    await expect(
      pageSource.fetchTreeEntries(repository, 'nope'),
    ).rejects.toMatchObject({ status: 404 })
  })
})

describe('resolveSymlink', () => {
  it('resolves the target and its kind', async () => {
    raw('docs/link', '../src')
    tree('', [{ name: 'src', path: 'src', contentType: 'directory' }])
    expect(await pageSource.resolveSymlink(repository, 'docs/link')).toEqual({
      kind: 'dir',
      path: 'src',
    })
  })

  it('rejects broken symlinks', async () => {
    raw('link', 'nope')
    tree('', [])
    await expect(
      pageSource.resolveSymlink(repository, 'link'),
    ).rejects.toThrow()
  })
})

describe('fetchRawFile', () => {
  it('resolves to null for binary content', async () => {
    raw('a', 'text')
    expect(await pageSource.fetchRawFile({ repository, path: 'a' })).toBe(
      'text',
    )
    raw('b', 'x', 'application/octet-stream')
    expect(await pageSource.fetchRawFile({ repository, path: 'b' })).toBeNull()
  })
})

it('fetches the latest commit', async () => {
  json('brumm/tako/latest-commit/main', {
    oid: 'abc',
    shortMessageHtmlLink:
      '<a href="/x">Fix (</a><a href="/y">#1</a><a href="/x">)</a>',
    author: { login: 'brumm', avatarUrl: 'https://a.b/c' },
  })
  json('brumm/tako', {
    payload: {
      codeViewRepoRoute: { refInfo, overview: { commitCount: '99' } },
    },
  })
  expect(await pageSource.fetchLatestCommit(repository)).toEqual({
    sha: 'abc',
    title: 'Fix (#1)',
    author: { login: 'brumm', avatarUrl: 'https://a.b/c' },
    totalCommitCount: '99',
  })
})
