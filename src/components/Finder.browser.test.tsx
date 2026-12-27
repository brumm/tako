import { createApiSource } from '../lib/api-source'
import { Octokit } from '@octokit/rest'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { useTakoStore } from '../store'
import { Tako, TakoProvider } from './Tako'

const renderTako = async () => {
  render(
    <TakoProvider
      source={createApiSource(new Octokit())}
      repository={{ owner: 'brumm', repo: 'tako', ref: 'main' }}
    >
      <Tako />
    </TakoProvider>,
  )
  await screen.findByRole('button', { name: 'Find file' })
}

afterEach(() => useTakoStore.setState(useTakoStore.getInitialState()))

describe('Finder', () => {
  it('opens with a hotkey, previews and reveals the chosen file', async () => {
    await renderTako()
    const onDocumentKeyDown = vi.fn()

    await userEvent.keyboard('f')
    const input = await screen.findByRole('combobox')
    expect(input).toHaveFocus()
    expect(input).toHaveValue('')

    document.addEventListener('keydown', onDocumentKeyDown)
    await userEvent.keyboard('index')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    await userEvent.keyboard('{Enter}')
    document.removeEventListener('keydown', onDocumentKeyDown)
    expect(onDocumentKeyDown).not.toHaveBeenCalled()

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(useTakoStore.getState().previewedFile).toMatchObject({
      path: 'src/index.ts',
      virtualPath: 'src/index.ts',
    })
    await waitFor(() =>
      expect(
        document.querySelector('[data-virtual-path="src/index.ts"]'),
      ).toBeVisible(),
    )
  })

  it('moves through results and closes on escape', async () => {
    await renderTako()
    await userEvent.click(screen.getByRole('button', { name: 'Find file' }))

    const selected = () => screen.getByRole('option', { selected: true })
    await screen.findAllByRole('option')
    expect(selected()).toHaveAccessibleName('README.md')
    await userEvent.keyboard('{ArrowDown}')
    expect(selected()).toHaveAccessibleName('src/index.ts')
    await userEvent.keyboard('{ArrowDown}')
    expect(selected()).toHaveAccessibleName('README.md')

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Find file' })).toHaveFocus()
  })

  it('leaves modified keys and inputs alone', async () => {
    await renderTako()
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    await userEvent.keyboard('f')
    input.remove()
    expect(input.value).toBe('f')

    await userEvent.keyboard('{Control>}f{/Control}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
