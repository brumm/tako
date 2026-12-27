import { graphql, http, HttpResponse } from 'msw'

const github = graphql.link('https://api.github.com/graphql')

type MockObject =
  | { __typename: 'Tree'; oid: string; entries: unknown[] }
  | { __typename: 'Blob'; oid: string; text: string }

const treeEntry = (
  name: string,
  path: string,
  type: 'blob' | 'tree' | 'commit',
  mode: number,
  submodule: { gitUrl: string } | null = null,
) => ({
  name,
  path,
  type,
  mode,
  oid: `${path}-oid`,
  submodule,
  size: type === 'blob' ? 1229 : 0,
  lineCount: type === 'blob' ? 42 : null,
  isGenerated: false,
  language: type === 'blob' ? { name: 'TypeScript', color: '#3178c6' } : null,
})

export const mockRepoObjects: Record<string, MockObject> = {
  '': {
    __typename: 'Tree',
    oid: 'root-oid',
    entries: [
      treeEntry('README.md', 'README.md', 'blob', 33188),
      treeEntry('src', 'src', 'tree', 16384),
    ],
  },
  src: {
    __typename: 'Tree',
    oid: 'src-oid',
    entries: [treeEntry('index.ts', 'src/index.ts', 'blob', 33188)],
  },
  'README.md': { __typename: 'Blob', oid: 'abc123', text: '# Tako' },
  'src/index.ts': { __typename: 'Blob', oid: 'file123', text: '' },
  'link-to-file': { __typename: 'Blob', oid: 'l1', text: 'README.md' },
  'link-to-dir': { __typename: 'Blob', oid: 'l2', text: 'src' },
  'src/link-with-dotdot': {
    __typename: 'Blob',
    oid: 'l3',
    text: '../README.md',
  },
  'nested/deeper/link': {
    __typename: 'Blob',
    oid: 'l4',
    text: '../../README.md',
  },
  'link-with-dot': { __typename: 'Blob', oid: 'l5', text: './README.md' },
  'broken-link': { __typename: 'Blob', oid: 'l6', text: 'non-existent-file' },
}

export const githubHandlers = [
  // GraphQL objects are looked up by the path in `expression` ("ref:path")
  github.operation<
    { repository: { object: MockObject | null } },
    { expression: string }
  >(({ variables: { expression } }) => {
    const path = expression.slice(expression.indexOf(':') + 1)
    return HttpResponse.json({
      data: { repository: { object: mockRepoObjects[path] ?? null } },
    })
  }),

  // GET /repos/{owner}/{repo}/commits
  http.get('https://api.github.com/repos/:owner/:repo/commits', () => {
    return HttpResponse.json(
      [
        {
          sha: 'abc123def456',
          commit: {
            author: {
              name: 'Test User',
              email: 'test@example.com',
              date: '2025-01-01T00:00:00Z',
            },
            message: 'test commit',
          },
          html_url: 'https://github.com/brumm/tako/commit/abc123def456',
          author: {
            login: 'brumm',
            avatar_url: 'https://github.com/brumm.png',
          },
        },
      ],
      {
        headers: {
          Link: '<https://api.github.com/repos/brumm/tako/commits?page=100&per_page=1>; rel="last"',
        },
      },
    )
  }),

  // GET /repos/{owner}/{repo}/contents/{path}
  http.get(
    'https://api.github.com/repos/:owner/:repo/contents/*',
    ({ params }) => {
      const object = mockRepoObjects[params[0] as string]
      if (object?.__typename !== 'Blob') {
        return HttpResponse.json({ message: 'Not Found' }, { status: 404 })
      }
      return HttpResponse.json({
        type: 'file',
        encoding: 'base64',
        content: btoa(object.text),
      })
    },
  ),

  // GET /repos/{owner}/{repo}/git/blobs/{sha}, tree entries use "path-oid"
  http.get(
    'https://api.github.com/repos/:owner/:repo/git/blobs/:sha',
    ({ params }) => {
      const sha = params.sha as string
      const object =
        mockRepoObjects[sha.replace(/-oid$/, '')] ??
        Object.values(mockRepoObjects).find(({ oid }) => oid === sha)
      if (object?.__typename !== 'Blob') {
        return HttpResponse.json({ message: 'Not Found' }, { status: 404 })
      }
      return HttpResponse.json({
        encoding: 'base64',
        content: btoa(object.text),
      })
    },
  ),

  // GET github.com/{owner}/{repo}/tree-commit-info/{ref}/{path}
  http.get(
    'https://github.com/:owner/:repo/tree-commit-info/:ref/*?',
    ({ params }) => {
      const tree = mockRepoObjects[(params[0] as string | undefined) ?? '']
      if (tree?.__typename !== 'Tree') {
        return HttpResponse.json({ error: 'Not Found' }, { status: 404 })
      }
      const entries = (tree.entries as Array<{ name: string }>).map(
        ({ name }) => [
          name,
          {
            oid: 'abc123def456',
            url: '/brumm/tako/commit/abc123def456',
            date: '2025-01-01T00:00:00.000Z',
            shortMessageHtmlLink: {
              value:
                '<a title="test commit\n\nbody" href="/brumm/tako/commit/abc123def456">test commit</a>',
            },
          },
        ],
      )
      return HttpResponse.json({ entries: Object.fromEntries(entries) })
    },
  ),

  // GET github.com/{owner}/{repo}/tree-list/{sha}
  http.get('https://github.com/:owner/:repo/tree-list/:sha', () =>
    HttpResponse.json({ paths: ['README.md', 'src/index.ts'] }),
  ),

  // GET github.com/{owner}/{repo}/blob/{ref}/{path}
  http.get('https://github.com/:owner/:repo/blob/:ref/*', () =>
    HttpResponse.json({
      payload: {
        codeViewBlobRoute: {
          symbols: {
            timed_out: false,
            not_analyzed: false,
            symbols: [
              {
                name: 'firstSymbol',
                kind: 'function',
                extent_start: 0,
                extent_end: 10,
                ident_utf16: { start: { line_number: 2 } },
              },
              {
                name: 'lastSymbol',
                kind: 'function',
                extent_start: 20,
                extent_end: 30,
                ident_utf16: { start: { line_number: 150 } },
              },
            ],
          },
        },
      },
    }),
  ),

  // GET github.com/{owner}/{repo}/blame/{ref}/{path}
  http.get('https://github.com/:owner/:repo/blame/:ref/*', () => {
    const commit = (message: string) => ({
      message,
      authorAvatarUrl: null,
      committerName: 'Test User',
      committedDate: '2025-01-01T00:00:00.000Z',
    })
    return HttpResponse.json({
      payload: {
        codeViewBlameRoute: {
          blame: {
            ranges: {
              10: { start: 1, end: 10, commitOid: 'aaa' },
              202: { start: 11, end: 202, commitOid: 'bbb' },
            },
            commits: {
              aaa: commit('first commit'),
              bbb: commit('second commit'),
            },
          },
        },
      },
    })
  }),

  // GET github.com/{owner}/{repo}/refs?type={branch|tag}
  http.get('https://github.com/:owner/:repo/refs', ({ request }) =>
    HttpResponse.json({
      refs:
        new URL(request.url).searchParams.get('type') === 'tag'
          ? ['v2.0.0-beta.1', 'v1.0.0']
          : ['main', 'feature/x'],
    }),
  ),

  // GET /repos/{owner}/{repo}/compare/{base}...{head}
  http.get(
    'https://api.github.com/repos/:owner/:repo/compare/:basehead',
    ({ params }) =>
      String(params.basehead).startsWith('missing')
        ? HttpResponse.json({ message: 'Not Found' }, { status: 404 })
        : HttpResponse.json({
            merge_base_commit: { sha: 'base-sha' },
            files: [
              {
                filename: 'src/index.ts',
                sha: 'file123',
                status: 'modified',
                additions: 2,
                deletions: 1,
                patch:
                  '@@ -1,2 +1,3 @@ context\n one\n-two\n+2\n+three\n\\ No newline at end of file',
              },
              {
                filename: 'src/old.ts',
                sha: 'old-sha',
                status: 'removed',
                additions: 0,
                deletions: 1,
                patch: '@@ -1 +0,0 @@\n-gone',
              },
              {
                filename: 'lib/deep/gone.ts',
                sha: 'gone-sha',
                status: 'removed',
                additions: 0,
                deletions: 9_000,
              },
            ],
          }),
  ),

  // POST /markdown
  http.post('https://api.github.com/markdown', () => {
    return HttpResponse.text('<h1>Tako</h1>\n<p>Test README content</p>')
  }),
]
