import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTakoStore } from '../store'
import { getCompareBase, getPreviewPath, syncPreviewUrl } from './preview-url'

const file = (path: string) => ({
  path,
  virtualPath: path,
  repository: { owner: 'brumm', repo: 'tako', ref: 'main' },
})
const resolve = vi.fn(async (path: string) =>
  path === 'missing.md' ? null : file(path),
)
const getPreviewedPath = () => useTakoStore.getState().previewedFile?.path
const { onPreviewFile, onHoverFile } = useTakoStore.getState()

// happy-dom's history doesn't navigate
const navigate = (url: string) => {
  history.replaceState(history.state, '', url)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

let stopSyncing: () => void

beforeEach(() => {
  history.replaceState({ turbo: 1 }, '', '/brumm/tako?tab=readme')
  stopSyncing = syncPreviewUrl(resolve)
})

afterEach(() => {
  stopSyncing()
  useTakoStore.setState(useTakoStore.getInitialState())
  vi.restoreAllMocks()
})

describe('preview url', () => {
  it('writes the previewed file to the hash and keeps history state', () => {
    onPreviewFile(file('docs/50% #1?.md'))
    expect(location.hash).toBe('#tako=docs/50%25%20%231%3F.md')
    expect(getPreviewPath()).toBe('docs/50% #1?.md')
    expect(history.state).toEqual({ turbo: 1 })

    onPreviewFile(null)
    expect(location.pathname + location.search + location.hash).toBe(
      '/brumm/tako?tab=readme',
    )
  })

  it('follows history navigation without adding entries', async () => {
    const pushState = vi.spyOn(history, 'pushState')

    navigate('/brumm/tako#tako=src/a.ts')
    await vi.waitFor(() => expect(getPreviewedPath()).toBe('src/a.ts'))
    expect(useTakoStore.getState().expandedPaths.has('src')).toBe(true)

    navigate('/brumm/tako')
    expect(getPreviewedPath()).toBeUndefined()
    expect(pushState).not.toHaveBeenCalled()
  })

  it('keeps the compared ref next to the previewed file', async () => {
    const { setCompareBase } = useTakoStore.getState()
    setCompareBase('release/1&2')
    expect(location.hash).toBe('#tako=&compare=release/1%262')
    expect(getPreviewPath()).toBeNull()

    onPreviewFile(file('a&compare=b.ts'))
    expect(getPreviewPath()).toBe('a&compare=b.ts')
    expect(getCompareBase()).toBe('release/1&2')

    const pushState = vi.spyOn(history, 'pushState')
    navigate('/brumm/tako#tako=src/a.ts&compare=v1')
    await vi.waitFor(() => expect(getPreviewedPath()).toBe('src/a.ts'))
    expect(useTakoStore.getState()).toMatchObject({
      compareBase: 'v1',
      previewMode: 'diff',
    })

    navigate('/brumm/tako')
    expect(useTakoStore.getState()).toMatchObject({
      compareBase: null,
      previewedFile: null,
    })
    expect(pushState).not.toHaveBeenCalled()
  })

  it('shows a guess until the path has resolved', async () => {
    stopSyncing()
    stopSyncing = syncPreviewUrl(resolve, file)

    navigate('/brumm/tako#tako=src/a.ts')
    expect(getPreviewedPath()).toBe('src/a.ts')

    const pushState = vi.spyOn(history, 'pushState')
    navigate('/brumm/tako#tako=missing.md')
    expect(getPreviewedPath()).toBe('missing.md')
    await vi.waitFor(() => expect(getPreviewedPath()).toBeUndefined())
    expect(pushState).not.toHaveBeenCalled()
  })

  it('drops a file that resolves after navigating on', async () => {
    navigate('/brumm/tako#tako=src/a.ts')
    navigate('/brumm/tako#tako=src/b.ts')
    await vi.waitFor(() => expect(getPreviewedPath()).toBe('src/b.ts'))
  })

  it('leaves unrelated hashes and other pages alone', () => {
    navigate('/brumm/tako#readme')
    onHoverFile(file('a.ts'))
    expect(location.hash).toBe('#readme')

    navigate('/brumm/other')
    onPreviewFile(file('a.ts'))
    expect(location.hash).toBe('')
  })

  it('survives missing files, broken escapes and stops', async () => {
    navigate('/brumm/tako#tako=missing.md')
    await resolve.mock.results.at(-1)!.value
    expect(getPreviewedPath()).toBeUndefined()

    navigate('/brumm/tako#tako=%')
    expect(getPreviewPath()).toBeNull()

    stopSyncing()
    onPreviewFile(file('a.ts'))
    expect(location.hash).toBe('#tako=%')
  })
})
