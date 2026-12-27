import { afterEach, describe, expect, it } from 'vitest'
import { readPageTree } from './page-tree'

const row = (label: string, href: string) =>
  `<tr id="folder-row-1"><td><a aria-label="${label}" href="${href}"></a></td></tr>`
const crumb = (ref: string) =>
  `<a data-testid="breadcrumbs-repo-link" href="/brumm/tako/tree/${ref}"></a>`
const parentRow =
  '<tr id="folder-row-0"><td><a data-testid="up-tree" aria-label="Parent directory" href="/x"></a></td></tr>'

const read = (rows: string, refAndPath?: string, before = '') => {
  document.body.innerHTML = `${before}<div data-hpc><a href="/brumm/tako/commits/main/">1,234 Commits</a><table>${rows}</table></div>`
  return readPageTree(document.querySelector('[data-hpc]')!, {
    owner: 'brumm',
    repo: 'tako',
    refAndPath,
  })
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('readPageTree', () => {
  it('reads the root directory', () => {
    expect(
      read(
        row('README.md, (File)', '/brumm/tako/blob/main/README.md') +
          row('link, (Symlink to file)', '/brumm/tako/blob/main/link') +
          row('sub @ abc, (Submodule)'.replace(' @ abc', ''), '/a/b/tree/abc') +
          row('a/b, (Directory)', '/brumm/tako/tree/main/a/b'),
      ),
    ).toEqual({
      repository: { owner: 'brumm', repo: 'tako', ref: 'main' },
      path: '',
      isComplete: true,
      commitCount: '1,234',
      entries: [
        {
          kind: 'submodule',
          name: 'sub',
          path: 'sub',
          repository: { owner: 'a', repo: 'b', ref: 'abc' },
        },
        { kind: 'dir', name: 'a', path: 'a' },
        { kind: 'file', name: 'README.md', path: 'README.md' },
        { kind: 'symlink', name: 'link', path: 'link' },
      ],
    })
  })

  it('splits refs with slashes from the path', () => {
    expect(
      read(
        parentRow +
          row('x #1.ts, (File)', '/brumm/tako/blob/feat/x/src/x%20%231.ts'),
        'feat/x/src',
        crumb('feat/x'),
      ),
    ).toMatchObject({
      repository: { ref: 'feat/x' },
      path: 'src',
      entries: [{ kind: 'file', name: 'x #1.ts', path: 'src/x #1.ts' }],
    })
  })

  it('reads the root directory of another ref', () => {
    expect(
      read(row('src, (Directory)', '/brumm/tako/tree/feat/x/src'), 'feat/x'),
    ).toMatchObject({ repository: { ref: 'feat/x' }, path: '' })
  })

  it('knows that github renders 100 rows at most', () => {
    const rows = Array.from({ length: 100 }, (_, index) =>
      row(`${index}, (File)`, `/brumm/tako/blob/main/${index}`),
    )
    expect(read(rows.join(''))).toMatchObject({ isComplete: false })
  })

  it.each([
    [
      'another page',
      row('a, (File)', '/brumm/tako/blob/main/src/a'),
      'main/lib',
    ],
    ['another repository', row('a, (File)', '/x/y/blob/main/a'), undefined],
    ['unknown labels', row('a, (Datei)', '/brumm/tako/blob/main/a'), undefined],
    [
      'directories without breadcrumbs',
      parentRow + row('a, (File)', '/brumm/tako/blob/main/src/a'),
      'main/src',
    ],
    [
      'submodules elsewhere',
      row('a, (File)', '/brumm/tako/blob/main/a') + row('b, (Submodule)', ''),
      undefined,
    ],
    ['nothing', '', undefined],
  ])('gives up on %s', (_, rows, refAndPath) => {
    expect(read(rows, refAndPath)).toBeNull()
  })
})
