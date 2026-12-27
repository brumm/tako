import { Octokit } from '@octokit/rest'
import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { ReactNode } from 'react'
import { createApiSource } from '../lib/api-source'
import { describe, expect, it } from 'vitest'
import { TakoProvider } from '../components/Tako'
import { queryClient } from '../queryClient'
import { mockRepoObjects } from '../test/mocks/github'
import { server } from '../test/setup'
import type { PreviewMode, RepositoryInfo } from '../types'
import { usePreview } from './usePreview'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <TakoProvider
      source={createApiSource(new Octokit())}
      repository={repository}
    >
      {children}
    </TakoProvider>
  </QueryClientProvider>
)

const preview = (
  path: string,
  text?: string,
  {
    mode,
    ...file
  }: { mode?: PreviewMode; repository?: RepositoryInfo; size?: number } = {},
) => {
  if (text !== undefined) {
    mockRepoObjects[path] = { __typename: 'Blob', oid: path, text }
  }
  return renderHook(
    () => usePreview({ path, repository, virtualPath: path, ...file }, mode),
    {
      wrapper,
    },
  )
}

const renderedMarkdown = (html: string) =>
  server.use(
    http.post('https://api.github.com/markdown', () => HttpResponse.text(html)),
  )

describe('usePreview', () => {
  it('previews images by url', () => {
    const { result } = preview('docs/logo.PNG')
    expect(result.current).toEqual({
      kind: 'image',
      src: '/brumm/tako/blob/main/docs/logo.PNG?raw=true',
    })
  })

  it('refuses other binary files', () => {
    expect(preview('app.zip').result.current).toEqual({ kind: 'unknown' })
  })

  it('detects empty files', async () => {
    const { result } = preview('empty.txt', '  \n')
    await waitFor(() => expect(result.current).toEqual({ kind: 'empty' }))
  })

  it('shows code before highlighting finishes', async () => {
    renderedMarkdown('<pre>highlighted</pre>')
    const { result } = preview('src/a.ts', 'const a = 1')

    await waitFor(() =>
      expect(result.current).toMatchObject({
        kind: 'code',
        text: 'const a = 1',
      }),
    )
    await waitFor(() =>
      expect(result.current).toEqual({
        kind: 'code',
        text: 'const a = 1',
        html: '<pre>highlighted</pre>',
      }),
    )
  })

  it('takes colors from the file page when it has the same text', async () => {
    let text = 'const a = 1'
    server.use(
      http.get('https://github.com/brumm/tako/blob/main/src/*', () =>
        HttpResponse.text(
          `<script data-target="react-app.embeddedData">${JSON.stringify({
            payload: {
              'codeViewBlobLayoutRoute.StyledBlob': {
                rawLines: [text],
                stylingDirectives: [[[0, 5, 'pl-k']]],
              },
            },
          })}</script>`,
        ),
      ),
    )
    renderedMarkdown('<pre>api</pre>')

    const { result } = preview('src/same.ts', 'const a = 1\r\n')
    await waitFor(() =>
      expect(result.current).toMatchObject({
        html: '<pre><span class="pl-k">const</span> a = 1</pre>',
      }),
    )

    text = 'const a = 2'
    const { result: outdated } = preview('src/newer.ts', 'const a = 1')
    await waitFor(() =>
      expect(outdated.current).toMatchObject({ html: '<pre>api</pre>' }),
    )
  })

  it('highlights extensionless files by name', async () => {
    let body = ''
    server.use(
      http.post('https://api.github.com/markdown', async ({ request }) => {
        body = ((await request.json()) as { text: string }).text
        return HttpResponse.text('<pre></pre>')
      }),
    )
    const { result } = preview('build.d/Makefile', 'all:')

    await waitFor(() =>
      expect(result.current).toMatchObject({ html: '<pre></pre>' }),
    )
    expect(body.startsWith('```Makefile\n')).toBe(true)
  })

  it('resolves relative markdown images against the file', async () => {
    renderedMarkdown(
      '<img src="img/a.png"><img src="../b.png"><img src="https://x.com/c.png">',
    )
    const { result } = preview('docs/README.md', '# Docs')

    await waitFor(() => expect(result.current.kind).toBe('markdown'))
    expect(result.current).toEqual({
      kind: 'markdown',
      html:
        '<img src="https://github.com/brumm/tako/raw/main/docs/img/a.png">' +
        '<img src="https://github.com/brumm/tako/raw/main/b.png">' +
        '<img src="https://x.com/c.png">',
    })
  })

  it.each(['webp', 'avif', 'ico', 'bmp', 'svg'])('previews %s', (extension) => {
    expect(preview(`a.${extension}`).result.current.kind).toBe('image')
  })

  it('shows svg and markdown source in source mode', async () => {
    renderedMarkdown('<pre>source</pre>')
    for (const path of ['icon.svg', 'doc.md']) {
      const { result } = preview(path, '<svg></svg>', { mode: 'source' })
      await waitFor(() =>
        expect(result.current).toEqual({
          kind: 'code',
          text: '<svg></svg>',
          html: '<pre>source</pre>',
        }),
      )
    }
  })

  it('loads files the contents api leaves out as blobs', async () => {
    server.use(
      http.get('https://api.github.com/repos/:owner/:repo/contents/*', () =>
        HttpResponse.json({
          type: 'file',
          encoding: 'none',
          content: '',
          sha: 'big.txt-oid',
        }),
      ),
    )
    const { result } = preview('big.txt', 'big')
    await waitFor(() => expect(result.current).toMatchObject({ text: 'big' }))
  })

  it('refuses undecodable content', async () => {
    const { result } = preview('data', '\xff\xfe')
    await waitFor(() => expect(result.current).toEqual({ kind: 'unknown' }))
  })

  it('refuses huge files without loading them', () => {
    const { result } = preview('huge.json', undefined, { size: 6_000_000 })
    expect(result.current).toEqual({ kind: 'too-large', size: 6_000_000 })
  })

  it('shows text over the markdown api limit unrendered', async () => {
    const text = 'a'.repeat(400_001)
    const { result } = preview('big.md', text)
    await waitFor(() =>
      expect(result.current).toEqual({ kind: 'code', text, html: undefined }),
    )
  })

  it('falls back to source when rendering fails', async () => {
    server.use(
      http.post('https://api.github.com/markdown', () =>
        HttpResponse.json({}, { status: 403 }),
      ),
    )
    const { result } = preview('doc.md', '# Doc')
    await waitFor(() =>
      expect(result.current).toMatchObject({ kind: 'code', text: '# Doc' }),
    )
  })

  it('resolves urls against the repository of the file', async () => {
    const submodule = { owner: 'other', repo: 'sub', ref: 'abc' }
    expect(
      preview('a.png', undefined, { repository: submodule }).result.current,
    ).toEqual({ kind: 'image', src: '/other/sub/blob/abc/a.png?raw=true' })

    renderedMarkdown('<img src="a.png">')
    const { result } = preview('sub.md', '# Sub', { repository: submodule })
    await waitFor(() =>
      expect(result.current).toEqual({
        kind: 'markdown',
        html: '<img src="https://github.com/other/sub/raw/abc/a.png">',
      }),
    )
  })
})
