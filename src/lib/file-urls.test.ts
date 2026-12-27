import { describe, expect, it } from 'vitest'
import { fileUrls } from './file-urls'

describe('fileUrls', () => {
  it('encodes segments but keeps slashes in refs and paths', () => {
    expect(
      fileUrls(
        { owner: 'brumm', repo: 'tako', ref: 'feat/a#1' },
        'my docs/c#/50%.md',
      ),
    ).toEqual({
      blob: '/brumm/tako/blob/feat/a%231/my%20docs/c%23/50%25.md',
      raw: '/brumm/tako/raw/feat/a%231/my%20docs/c%23/50%25.md',
      edit: '/brumm/tako/edit/feat/a%231/my%20docs/c%23/50%25.md',
      blame: '/brumm/tako/blame/feat/a%231/my%20docs/c%23/50%25.md',
      history: '/brumm/tako/commits/feat/a%231/my%20docs/c%23/50%25.md',
    })
  })

  it('offers no edit url for commits', () => {
    const ref = 'eadf4a5'.padEnd(40, '0')
    expect(
      fileUrls({ owner: 'brumm', repo: 'tako', ref }, 'a.ts').edit,
    ).toBeNull()
  })
})
