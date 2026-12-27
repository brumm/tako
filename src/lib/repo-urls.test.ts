import { describe, expect, it } from 'vitest'
import { blobUrl, editUrl, rawUrl } from './repo-urls'

const repository = { owner: 'brumm', repo: 'tako', ref: 'feat/a#1' }

describe('repo urls', () => {
  it('encodes segments but keeps slashes in refs and paths', () => {
    expect(blobUrl(repository, 'my docs/c#/50%.md')).toBe(
      '/brumm/tako/blob/feat/a%231/my%20docs/c%23/50%25.md',
    )
    expect(rawUrl(repository, 'a.ts')).toBe(
      'https://github.com/brumm/tako/raw/feat/a%231/a.ts',
    )
  })

  it('only edits on branches', () => {
    expect(editUrl(repository, 'a.ts')).toBe('/brumm/tako/edit/feat/a%231/a.ts')
    expect(editUrl({ ...repository, ref: 'a'.repeat(40) }, 'a.ts')).toBeNull()
  })
})
