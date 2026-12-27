import { Octokit } from '@octokit/rest'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { useTakoStore } from '../store'
import { Tako, TakoProvider } from './Tako'

const renderTako = async () => {
  render(
    <>
      <button>before</button>
      <TakoProvider
        client={new Octokit()}
        repository={{ owner: 'brumm', repo: 'tako', ref: 'main' }}
      >
        <Tako />
      </TakoProvider>
    </>,
  )
  await screen.findByText('README.md')
}

const row = (virtualPath: string) =>
  document.querySelector<HTMLElement>(`[data-virtual-path="${virtualPath}"]`)
const focusTree = () => screen.getByRole('treegrid').focus()

afterEach(() => useTakoStore.setState(useTakoStore.getInitialState()))

describe('tree keyboard navigation', () => {
  it('expands, enters, leaves and collapses directories', async () => {
    await renderTako()
    focusTree()
    expect(row('src')).toHaveFocus()
    expect(row('src')).toHaveAttribute('aria-expanded', 'false')

    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(row('src/index.ts')).toBeInTheDocument())
    expect(row('src/index.ts')).toHaveAttribute('aria-level', '2')

    await userEvent.keyboard('l')
    expect(row('src/index.ts')).toHaveFocus()
    await userEvent.keyboard('j')
    expect(row('README.md')).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(row('README.md')).toHaveFocus()

    await userEvent.keyboard('kh')
    expect(row('src')).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(row('src/index.ts')).not.toBeInTheDocument()
  })

  it('previews with enter and closes with escape', async () => {
    await renderTako()
    focusTree()
    await userEvent.keyboard('{End}{Enter}')
    expect(useTakoStore.getState().previewedFile?.path).toBe('README.md')

    await userEvent.keyboard('f')
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(useTakoStore.getState().previewedFile?.path).toBe('README.md')

    await userEvent.keyboard('{Escape}')
    expect(useTakoStore.getState().previewedFile).toBeNull()
    expect(row('README.md')).toHaveFocus()
  })

  it('leaves keys alone outside of the tree', async () => {
    await renderTako()
    await userEvent.click(screen.getByText('before'))
    await userEvent.keyboard('j{ArrowDown}{Enter}')
    expect(useTakoStore.getState().hoveredFile).toBeNull()
  })

  it('has a single tab stop for rows and collapses all', async () => {
    await renderTako()
    const tabStops = () =>
      document.querySelectorAll(
        '[role=treegrid][tabindex="0"], [role=row][tabindex="0"]',
      )
    expect(tabStops()).toHaveLength(1)
    focusTree()
    expect(tabStops()).toHaveLength(1)

    await userEvent.keyboard('l')
    await userEvent.click(
      await screen.findByLabelText('Collapse all directories'),
    )
    expect(useTakoStore.getState().expandedPaths.size).toBe(0)
    expect(tabStops()).toHaveLength(1)
  })
})
