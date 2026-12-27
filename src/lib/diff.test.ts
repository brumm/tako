import { describe, expect, it } from 'vitest'
import { parseGitDiff, parsePatch } from './diff'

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

describe('parseGitDiff', () => {
  it('splits files and reads their status', () => {
    const diff = String.raw`diff --git a/a b.txt b/a b.txt
index 111..222 100644
--- a/a b.txt	
+++ b/a b.txt	
@@ -1 +1,2 @@
-x
+--- y
+z
diff --git a/old.ts b/new.ts
similarity index 100%
rename from old.ts
rename to new.ts
diff --git a/gone.ts b/gone.ts
deleted file mode 100644
index 111..000
--- a/gone.ts
+++ /dev/null
@@ -1 +0,0 @@
-gone
diff --git a/img/x.png b/img/x.png
new file mode 100644
index 000..111
Binary files /dev/null and b/img/x.png differ
diff --git "a/\303\274.sh" "b/\303\274.sh"
old mode 100644
new mode 100755
`
    expect(parseGitDiff(diff)).toEqual([
      {
        path: 'a b.txt',
        status: 'modified',
        additions: 2,
        deletions: 1,
        patch: '@@ -1 +1,2 @@\n-x\n+--- y\n+z\n',
      },
      {
        path: 'new.ts',
        previousPath: 'old.ts',
        status: 'renamed',
        additions: 0,
        deletions: 0,
      },
      {
        path: 'gone.ts',
        status: 'removed',
        additions: 0,
        deletions: 1,
        patch: '@@ -1 +0,0 @@\n-gone\n',
      },
      { path: 'img/x.png', status: 'added', additions: 0, deletions: 0 },
      { path: 'ü.sh', status: 'modified', additions: 0, deletions: 0 },
    ])
  })
})
