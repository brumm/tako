import { afterEach, describe, expect, it } from 'vitest'
import { useTakoStore } from './store'

afterEach(() => useTakoStore.setState(useTakoStore.getInitialState()))

describe('expanded paths', () => {
  it('reveals a path by expanding its ancestors', () => {
    const { setExpanded, revealPath } = useTakoStore.getState()
    setExpanded('docs', true)
    revealPath('src/lib/a.ts')

    expect([...useTakoStore.getState().expandedPaths]).toEqual([
      'docs',
      'src',
      'src/lib',
    ])
  })

  it('collapses single and all paths', () => {
    const { setExpanded, collapseAll } = useTakoStore.getState()
    setExpanded('src', true)
    setExpanded('docs', true)
    setExpanded('src', false)
    expect([...useTakoStore.getState().expandedPaths]).toEqual(['docs'])

    collapseAll()
    expect(useTakoStore.getState().expandedPaths.size).toBe(0)
  })
})
