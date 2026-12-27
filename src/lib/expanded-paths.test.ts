import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTakoStore } from '../store'
import { loadExpandedPaths, rememberExpandedPaths } from './expanded-paths'

const repository = (repo: string) => ({ owner: 'brumm', repo, ref: 'main' })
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
})
