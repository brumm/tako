import { createApiSource } from '../lib/api-source'
import { Octokit } from '@octokit/rest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useTakoStore } from '../store'
import { mockRepoObjects } from '../test/mocks/github'
import { server } from '../test/setup'
import { Tako, TakoProvider } from './Tako'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

const renderPreview = async (html: string) => {
  server.use(
    http.post('https://api.github.com/markdown', () => HttpResponse.text(html)),
  )
  render(
    <TakoProvider
      source={createApiSource(new Octokit())}
      repository={repository}
    >
      <Tako />
    </TakoProvider>,
  )
  fireEvent.click(await screen.findByText('README.md'))
}

beforeEach(() => {
  mockRepoObjects['src/index.ts'] = {
    __typename: 'Blob',
    oid: 'file123',
    text: 'const a = 1',
  }
})

afterEach(() => useTakoStore.setState(useTakoStore.getInitialState()))

describe('markdown preview', () => {
  it('opens relative links in the preview and reveals them', async () => {
    await renderPreview('<a href="src/index.ts">source</a>')
    fireEvent.click(await screen.findByText('source'))

    await waitFor(() =>
      expect(useTakoStore.getState().previewedFile).toMatchObject({
        path: 'src/index.ts',
        sha: 'src/index.ts-oid',
        virtualPath: 'src/index.ts',
      }),
    )
    expect(await screen.findByText('index.ts')).toBeInTheDocument()
  })

  it('expands linked directories', async () => {
    await renderPreview('<a href="./src/">sources</a>')
    fireEvent.click(await screen.findByText('sources'))
    expect(await screen.findByText('index.ts')).toBeInTheDocument()
  })

  it('leaves modified clicks to the browser', async () => {
    await renderPreview('<a href="src/index.ts">source</a>')
    const isDefaultAllowed = fireEvent.click(
      await screen.findByText('source'),
      { metaKey: true },
    )
    expect(isDefaultAllowed).toBe(true)
    expect(useTakoStore.getState().previewedFile?.path).toBe('README.md')
  })

  it('toggles between rendered and source', async () => {
    await renderPreview('<p>rendered</p>')
    await waitFor(() =>
      expect(document.querySelector('.markdown-body')).toBeInTheDocument(),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Code' }))
    await waitFor(() =>
      expect(document.querySelector('[data-code-preview]')).toBeInTheDocument(),
    )
    expect(document.querySelector('.markdown-body')).not.toBeInTheDocument()
  })
})
