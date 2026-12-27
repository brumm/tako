import { Octokit } from '@octokit/rest'
import { graphql, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchBlame } from './blame'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }
const pageUrl = 'https://github.com/brumm/tako/blame/main/a.ts'

describe('fetchBlame', () => {
  it('reads ranges from the page endpoint', async () => {
    server.use(
      http.get(pageUrl, () =>
        HttpResponse.json({
          payload: {
            codeViewBlameRoute: {
              blame: {
                ranges: {
                  3: { start: 3, end: 3, commitOid: 'aaa' },
                  2: { start: 1, end: 2, commitOid: 'aaa' },
                },
                commits: {
                  aaa: {
                    message: 'init\n\nbody',
                    authorAvatarUrl: null,
                    committerName: 'Brumm',
                    committedDate: '2025-01-01T00:00:00Z',
                  },
                },
              },
            },
          },
        }),
      ),
    )

    const commit = {
      title: 'init',
      author: 'Brumm',
      avatarUrl: undefined,
      date: '2025-01-01T00:00:00Z',
      url: '/brumm/tako/commit/aaa',
    }
    expect(await fetchBlame(new Octokit(), repository, 'a.ts')).toEqual([
      { start: 1, end: 2, commit },
      { start: 3, end: 3, commit },
    ])
  })

  it('falls back to the official api', async () => {
    server.use(
      http.get(pageUrl, () => HttpResponse.json({}, { status: 500 })),
      graphql
        .link('https://api.github.com/graphql')
        .operation<Record<string, unknown>>(() =>
          HttpResponse.json({
            data: {
              repository: {
                object: {
                  blame: {
                    ranges: [
                      {
                        startingLine: 1,
                        endingLine: 4,
                        commit: {
                          messageHeadline: 'init',
                          committedDate: '2025-01-01T00:00:00Z',
                          url: 'https://github.com/brumm/tako/commit/aaa',
                          author: null,
                        },
                      },
                    ],
                  },
                },
              },
            },
          }),
        ),
    )

    expect(await fetchBlame(new Octokit(), repository, 'a.ts')).toMatchObject([
      { start: 1, end: 4, commit: { title: 'init', author: '' } },
    ])
  })
})
