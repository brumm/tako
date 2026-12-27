import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTakoStore } from '../store'
import type { RepositoryInfo } from '../types'
import {
  getExpandedPaths,
  loadRemembered,
  rememberExpandedPaths,
  restoreContents,
} from './expanded-paths'
import type { Source } from './source'
import { queryClient } from '../queryClient'

const repository = (repo: string) => ({ owner: 'brumm', repo, ref: 'main' })
const loadExpandedPaths = async (repository: RepositoryInfo) =>
  getExpandedPaths(await loadRemembered(repository), repository)
const { setExpanded, collapseAll } = useTakoStore.getState()

afterEach(() => useTakoStore.setState(useTakoStore.getInitialState()))

describe('expanded paths', () => {
  it('remembers paths per repository and ref', async () => {
    const stop = rememberExpandedPaths(repository('a'))
    setExpanded('src', true)
    setExpanded('src/lib', true)

    await vi.waitFor(async () =>
      expect(await loadExpandedPaths(repository('a'))).toEqual([
        'src',
        'src/lib',
      ]),
    )
    expect(await loadExpandedPaths(repository('b'))).toEqual([])

    // unmounting resets the store after unsubscribing
    stop()
    collapseAll()
    await new Promise((resolve) => setTimeout(resolve))
    expect(await loadExpandedPaths(repository('a'))).toHaveLength(2)
  })

  it('keeps the latest paths and repositories only', async () => {
    for (let index = 0; index < 51; index++) {
      const stop = rememberExpandedPaths(repository(`r${index}`))
      useTakoStore.setState({
        expandedPaths: new Set(Array.from({ length: 60 }, (_, i) => `d${i}`)),
      })
      await vi.waitFor(
        async () =>
          expect(await loadExpandedPaths(repository(`r${index}`))).toHaveLength(
            50,
          ),
        { interval: 1 },
      )
      stop()
    }
    expect(await loadExpandedPaths(repository('r0'))).toEqual([])
    expect((await loadExpandedPaths(repository('r1'))).at(-1)).toBe('d59')
  })

  it('restores the contents of visible directories and updates them', async () => {
    const tako = { repository: repository('c'), source: {} as Source }
    const key = (path: string) => ['contents', tako.repository, path]
    const file = { kind: 'file', name: 'a.ts', path: 'src/a.ts', sha: 'abc' }
    queryClient.setQueryData(key('src'), [file])
    const stop = rememberExpandedPaths(tako.repository)
    setExpanded('src', true)
    setExpanded('hidden/dir', true)
    await vi.waitFor(async () =>
      expect(await loadExpandedPaths(tako.repository)).toHaveLength(2),
    )
    stop()
    queryClient.clear()

    const requested: string[] = []
    tako.source.fetchTreeEntries = async (_, path) => {
      requested.push(path)
      return []
    }
    queryClient.setQueryData(key(''), [
      { kind: 'dir', name: 'src', path: 'src' },
      { kind: 'dir', name: 'hidden', path: 'hidden' },
    ])
    queryClient.setQueryDefaults(['contents', tako.repository], {
      staleTime: 0,
    })
    restoreContents(tako, await loadRemembered(tako.repository), '')

    expect(queryClient.getQueryData(key('src'))).toEqual([
      { ...file, sha: undefined },
    ])
    await vi.waitFor(() =>
      expect(queryClient.getQueryData(key('src'))).toEqual([]),
    )
    expect(requested).toEqual(['src'])
  })
})
