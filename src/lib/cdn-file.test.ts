import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchCdnFile } from './cdn-file'

const file = {
  repository: { owner: 'brumm', repo: 'tako', ref: 'main' },
  path: 'a b/#.ts',
}
const respond = (response: () => Response) =>
  server.use(
    http.get(
      'https://raw.githubusercontent.com/brumm/tako/abc/a%20b/%23.ts',
      response,
    ),
  )
const setPublic = (isPublic: boolean) => {
  document.head.innerHTML = `<meta name="octolytics-dimension-repository_public" content="${isPublic}">`
}

beforeEach(() => setPublic(true))
afterEach(() => {
  document.head.innerHTML = ''
})

it('fetches files of public repositories by commit', async () => {
  respond(() => HttpResponse.text('text'))
  expect(await fetchCdnFile(file, 'abc')).toBe('text')
  expect(await fetchCdnFile(file, undefined)).toBeUndefined()

  setPublic(false)
  expect(await fetchCdnFile(file, 'abc')).toBeUndefined()
})

it('stops asking for repositories it has no files of', async () => {
  document.head.innerHTML = ''
  const file = {
    repository: { owner: 'brumm', repo: 'secret', ref: 'main' },
    path: 'a.ts',
  }
  let requests = 0
  server.use(
    http.get('https://raw.githubusercontent.com/brumm/secret/abc/a.ts', () => {
      requests++
      return new HttpResponse(null, { status: 404 })
    }),
  )
  expect(await fetchCdnFile(file, 'abc')).toBeUndefined()
  expect(await fetchCdnFile(file, 'abc')).toBeUndefined()
  expect(requests).toBe(1)
})

it('resolves to null for binary content', async () => {
  respond(() => HttpResponse.text('a\0b'))
  expect(await fetchCdnFile(file, 'abc')).toBeNull()
})

it('leaves missing and lfs files to the source', async () => {
  respond(() => new HttpResponse(null, { status: 404 }))
  expect(await fetchCdnFile(file, 'abc')).toBeUndefined()

  respond(() =>
    HttpResponse.text(
      'version https://git-lfs.github.com/spec/v1\noid sha256:1',
    ),
  )
  expect(await fetchCdnFile(file, 'abc')).toBeUndefined()
})
