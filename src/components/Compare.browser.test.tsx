import { Octokit } from '@octokit/rest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { createApiSource } from '../lib/api-source'
import { useTakoStore } from '../store'
import { Tako, TakoProvider } from './Tako'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

const renderTako = async (compareBase: string | null = null) => {
  useTakoStore.setState({ compareBase })
  render(
    <TakoProvider
      source={createApiSource(new Octokit())}
      repository={repository}
    >
      <Tako />
    </TakoProvider>,
  )
  await screen.findByText('README.md')
}
const getRow = (path: string) =>
  document.querySelector<HTMLElement>(`[data-virtual-path="${path}"]`)

afterEach(() => {
  cleanup()
  useTakoStore.setState(useTakoStore.getInitialState())
})

describe('comparing refs', () => {
  it('starts from the suggested ref and stops again', async () => {
    await renderTako()
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }))
    await screen.findAllByRole('option')
    expect(screen.getByRole('option', { selected: true })).toHaveAccessibleName(
      'v1.0.0',
    )
    await userEvent.keyboard('{Enter}')

    expect(await screen.findByText('3 files')).toBeInTheDocument()
    expect(useTakoStore.getState().compareBase).toBe('v1.0.0')
    expect(getRow('src')).toHaveTextContent('+2−2')
    expect(getRow('README.md')).not.toHaveTextContent('−')

    await userEvent.click(screen.getByLabelText('Stop comparing'))
    expect(screen.queryByText('3 files')).not.toBeInTheDocument()
    expect(getRow('lib')).toBeNull()
  })

  it('accepts a typed ref and reports unknown ones', async () => {
    await renderTako()
    await userEvent.click(screen.getByRole('button', { name: 'Compare' }))
    await userEvent.keyboard('missing')
    await waitFor(() =>
      expect(
        screen.getByRole('option', { selected: true }),
      ).toHaveAccessibleName('missing'),
    )
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText(/no such branch/)).toBeInTheDocument()
  })

  it('shows removed files, also in removed directories', async () => {
    await renderTako('v1')
    await userEvent.click(await screen.findByText('lib'))
    await userEvent.click(await screen.findByText('deep'))
    await userEvent.click(await screen.findByText('gone.ts'))

    expect(useTakoStore.getState().previewedFile).toMatchObject({
      virtualPath: 'lib/deep/gone.ts',
      repository: { ref: 'base-sha' },
    })
    expect(await screen.findByText(/leaves out diffs/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Open comparison on GitHub' }),
    ).toHaveAttribute('href', '/brumm/tako/compare/v1...main')
  })

  it('previews changed files as diff and others as before', async () => {
    await renderTako('v1')
    await userEvent.click(await screen.findByText('src'))
    await userEvent.click(await screen.findByText('index.ts'))

    const addition = await waitFor(() => {
      const element = document.querySelector('[data-diff-kind=addition]')
      expect(element).toBeInTheDocument()
      return element
    })
    expect(addition).toHaveTextContent(/2 3.*2 three/s)
    expect(screen.queryByLabelText('Outline')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Code' }))
    expect(document.querySelector('[data-diff]')).not.toBeInTheDocument()

    await userEvent.click(screen.getByText('README.md'))
    expect(await screen.findByText('Test README content')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Diff' }),
    ).not.toBeInTheDocument()
  })

  it('filters to changed files and keeps the keyboard cursor', async () => {
    await renderTako('v1')
    await userEvent.click(await screen.findByText('src'))
    await screen.findByText('old.ts')
    await userEvent.click(screen.getByLabelText('Only changed files'))
    expect(screen.queryByText('README.md')).not.toBeInTheDocument()

    document.querySelector<HTMLElement>('[role=treegrid]')!.focus()
    const paths = [document.activeElement?.getAttribute('data-virtual-path')]
    for (let index = 0; index < 3; index++) {
      await userEvent.keyboard('{ArrowDown}')
      paths.push(document.activeElement?.getAttribute('data-virtual-path'))
    }
    expect(paths).toEqual(['lib', 'src', 'src/index.ts', 'src/old.ts'])
  })

  it('opens changed files from the summary', async () => {
    await renderTako('v1')
    await userEvent.click(await screen.findByText('3 files'))
    await userEvent.keyboard('old')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(getRow('src/old.ts')).toBeVisible())
    expect(
      document.querySelector('[data-diff-kind=deletion]'),
    ).toHaveTextContent('gone')
  })
})
