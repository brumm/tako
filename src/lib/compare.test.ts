import { Octokit } from '@octokit/rest'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchComparison } from './compare'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

describe('fetchComparison', () => {
  it('rolls changes up to directories', async () => {
    const comparison = await fetchComparison(new Octokit(), repository, 'v1')

    expect(comparison).toMatchObject({
      count: 3,
      additions: 2,
      deletions: 9_002,
      isTruncated: false,
      baseRepository: { ...repository, ref: 'base-sha' },
    })
    expect(comparison.directories.get('src')).toEqual({
      count: 2,
      additions: 2,
      deletions: 2,
    })
    expect(comparison.directories.has('lib/deep')).toBe(true)
  })

  it('lists removed files in directories that may be gone', async () => {
    const { removedEntries } = await fetchComparison(
      new Octokit(),
      repository,
      'v1',
    )
    expect(Object.fromEntries(removedEntries)).toEqual({
      '': [
        { kind: 'dir', name: 'src', path: 'src' },
        { kind: 'dir', name: 'lib', path: 'lib' },
      ],
      src: [
        { kind: 'file', name: 'old.ts', path: 'src/old.ts', sha: 'old-sha' },
      ],
      lib: [{ kind: 'dir', name: 'deep', path: 'lib/deep' }],
      'lib/deep': [
        {
          kind: 'file',
          name: 'gone.ts',
          path: 'lib/deep/gone.ts',
          sha: 'gone-sha',
        },
      ],
    })
  })

  it('reads past the file limit from the page or reports it', async () => {
    let basehead = ''
    server.use(
      http.get(
        'https://api.github.com/repos/:owner/:repo/compare/:basehead',
        ({ params }) => {
          basehead = String(params.basehead)
          return HttpResponse.json({
            merge_base_commit: { sha: 'x' },
            files: Array.from({ length: 300 }, (_, index) => ({
              filename: `${index}.txt`,
              sha: `${index}`,
              status: 'added',
              additions: 1,
              deletions: 0,
            })),
          })
        },
      ),
      http.get(
        'https://github.com/brumm/tako/compare/*',
        () => new HttpResponse(null, { status: 500 }),
      ),
    )
    const comparison = await fetchComparison(
      new Octokit(),
      repository,
      'feature/x',
    )
    expect(basehead).toBe('feature/x...main')
    expect(comparison.isTruncated).toBe(true)

    server.use(
      http.get('https://github.com/brumm/tako/compare/*', () =>
        HttpResponse.text(
          'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-a\n+b\n',
        ),
      ),
    )
    expect(
      await fetchComparison(new Octokit(), repository, 'feature/x'),
    ).toMatchObject({ count: 1, isTruncated: false })
  })
})
