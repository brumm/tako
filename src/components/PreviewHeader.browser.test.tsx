import { createApiSource } from '../lib/api-source'
import { Octokit } from '@octokit/rest'
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { queryClient } from '../queryClient'
import { useTakoStore } from '../store'
import { mockRepoObjects } from '../test/mocks/github'
import { Preview } from './Preview'
import { TakoProvider } from './Tako'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }
const code = `\n\n${Array.from({ length: 200 }, (_, index) => `line ${index + 3}`).join('\n')}`

// the parts of github's stylesheet that scrolling depends on
const styles = `
  .d-flex { display: flex }
  .d-inline-flex { display: inline-flex }
  .flex-column { flex-direction: column }
  .flex-auto { flex: auto }
  .flex-shrink-0 { flex-shrink: 0 }
  .min-width-0 { min-width: 0 }
  .overflow-auto { overflow: auto }
`

const renderPreview = (path: string, ref = 'main') => {
  mockRepoObjects['src/long.txt'] = {
    __typename: 'Blob',
    oid: 'long',
    text: code,
  }
  useTakoStore.setState({
    previewedFile: {
      path,
      virtualPath: path,
      repository: { ...repository, ref },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <TakoProvider
        source={createApiSource(new Octokit())}
        repository={repository}
      >
        <style>{styles}</style>
        <div className="tako" style={{ display: 'flex', height: 300 }}>
          <Preview />
        </div>
      </TakoProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  useTakoStore.setState(useTakoStore.getInitialState())
  vi.restoreAllMocks()
})

describe('PreviewHeader', () => {
  it('copies contents and links to github', async () => {
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue()
    renderPreview('src/long.txt')

    await userEvent.click(await screen.findByLabelText('Copy contents'))
    expect(writeText).toHaveBeenCalledWith(code)
    expect(await screen.findByLabelText('Copied!')).toBeInTheDocument()
    expect(screen.getByLabelText('Edit')).toHaveAttribute(
      'href',
      '/brumm/tako/edit/main/src/long.txt',
    )
  })

  it('shows tooltips', async () => {
    renderPreview('src/long.txt')
    const getTooltip = () => document.querySelector('[data-tooltip]')
    const copy = await screen.findByLabelText('Copy contents')
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()

    await userEvent.hover(copy)
    expect(getTooltip()).toHaveTextContent('Copy contents')
    expect(getTooltip()).toBeVisible()
    await userEvent.click(copy)
    await waitFor(() => expect(getTooltip()).toHaveTextContent('Copied!'))
    expect(getTooltip()).toBeVisible()

    // stays inside of the window
    await userEvent.hover(screen.getByLabelText('Close preview'))
    expect(getTooltip()).toHaveTextContent('Close preview')
    expect(getTooltip()!.getBoundingClientRect().right).toBeLessThanOrEqual(
      innerWidth,
    )

    await userEvent.unhover(screen.getByLabelText('Close preview'))
    expect(getTooltip()).toBeNull()
  })

  it('hides edit for commits', async () => {
    renderPreview('src/long.txt', 'a'.repeat(40))
    expect(await screen.findByRole('link', { name: 'Raw' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Edit')).not.toBeInTheDocument()
  })

  it('filters the outline and jumps to a line', async () => {
    renderPreview('src/long.txt')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Outline' }),
    )
    expect(await screen.findByText('firstSymbol')).toBeVisible()
    expect(screen.getByLabelText('Filter outline')).toHaveFocus()

    await userEvent.keyboard('LAST')
    expect(screen.queryByText('firstSymbol')).not.toBeInTheDocument()
    await userEvent.keyboard('{Enter}')

    await waitFor(() =>
      expect(screen.queryByText('lastSymbol')).not.toBeInTheDocument(),
    )
    const container = document.querySelector('[data-code-preview]')!
    expect(container.scrollTop).toBeGreaterThan(1_000)
  })

  it('outlines rendered markdown by its headings', async () => {
    renderPreview('README.md')
    await screen.findByText('Test README content')
    await userEvent.click(screen.getByRole('button', { name: 'Outline' }))
    expect(await screen.findByRole('button', { name: 'Tako h1' })).toBeVisible()
  })

  it('switches rendered files to source for blame', async () => {
    renderPreview('README.md')
    await screen.findByText('Test README content')
    const toggle = screen.getByRole('button', { name: 'Blame' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(toggle)
    expect(useTakoStore.getState().previewMode).toBe('source')
    expect(
      await screen.findByRole('link', { name: 'first commit' }),
    ).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Code' }))
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.queryByRole('link', { name: 'first commit' }),
    ).not.toBeInTheDocument()
  })

  it('shows blame next to the lines it belongs to', async () => {
    renderPreview('src/long.txt')
    await userEvent.click(await screen.findByRole('button', { name: 'Blame' }))

    const second = await screen.findByRole('link', { name: 'second commit' })
    const row = second.parentElement!
    // the second range starts at line 11
    expect(
      row.getBoundingClientRect().top -
        row.parentElement!.getBoundingClientRect().top,
    ).toBe(10 * 20)
  })

  it('keeps line numbers aligned with code', async () => {
    renderPreview('src/long.txt')
    await screen.findByLabelText('Copy contents')
    const numbers = document.querySelector('[data-line-numbers]')!
    expect(numbers.getBoundingClientRect().height).toBe(202 * 20)
    // the markdown api drops leading blank lines
    await waitFor(() =>
      expect(document.querySelector('[data-code]')!.textContent).toMatch(
        /^\n\nTako/,
      ),
    )
  })
})
