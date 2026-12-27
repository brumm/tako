import { describe, expect, it } from 'vitest'
import { parsePatch } from './diff'

describe('parsePatch', () => {
  it('groups lines and numbers both sides', () => {
    expect(
      parsePatch(
        [
          '@@ -10,3 +10,4 @@ function a() {',
          ' same',
          '-old',
          '+new',
          '+--- not a header',
          ' ',
          '@@ -30 +31 @@',
          '-x',
          '\\ No newline at end of file',
        ].join('\n'),
      ),
    ).toEqual([
      {
        kind: 'hunk',
        oldLines: [],
        newLines: [],
        lines: ['@@ -10,3 +10,4 @@ function a() {'],
      },
      { kind: 'context', oldLines: [10], newLines: [10], lines: ['same'] },
      { kind: 'deletion', oldLines: [11], newLines: [], lines: ['old'] },
      {
        kind: 'addition',
        oldLines: [],
        newLines: [11, 12],
        lines: ['new', '--- not a header'],
      },
      { kind: 'context', oldLines: [12], newLines: [13], lines: [''] },
      { kind: 'hunk', oldLines: [], newLines: [], lines: ['@@ -30 +31 @@'] },
      { kind: 'deletion', oldLines: [30], newLines: [], lines: ['x'] },
      {
        kind: 'note',
        oldLines: [],
        newLines: [],
        lines: [' No newline at end of file'],
      },
    ])
  })
})
