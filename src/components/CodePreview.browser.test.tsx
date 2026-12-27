import { Octokit } from '@octokit/rest'
import { QueryClientProvider } from '@tanstack/react-query'
import { render, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { createApiSource } from '../lib/api-source'
import { queryClient } from '../queryClient'
import { CodePreview } from './CodePreview'
import { TakoProvider } from './Tako'

const source = createApiSource(new Octokit())
const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }
const text = '\n\nconst a = 1\nconst b = 2\n'
const html = `<pre>${text.replaceAll('const', '<span class="pl-k">const</span>')}</pre>`

const preview = (props: { text: string; html?: string }) => (
  <QueryClientProvider client={queryClient}>
    <TakoProvider source={source} repository={repository}>
      <style>{`
        .position-relative { position: relative }
        .position-absolute { position: absolute }
        .top-0 { top: 0 }
        .left-0 { left: 0 }
      `}</style>
      <CodePreview {...props} />
    </TakoProvider>
  </QueryClientProvider>
)
const getFadingText = () => document.querySelector('[data-fading-text]')
const getCode = () => document.querySelector('[data-code]')!

it('fades to colors that arrive after the text', async () => {
  const { rerender } = render(preview({ text }))
  expect(getFadingText()).toBeNull()

  rerender(preview({ text, html }))
  expect(getCode().querySelector('.pl-k')).not.toBeNull()
  expect(getCode().textContent).toBe(text)
  expect(getFadingText()!.textContent).toBe(text)
  expect(getFadingText()!.getBoundingClientRect()).toMatchObject({
    top: getCode().getBoundingClientRect().top,
    left: getCode().getBoundingClientRect().left,
    height: getCode().getBoundingClientRect().height,
  })
  await waitFor(() => expect(getFadingText()).toBeNull())
})

it('shows colors that are there already right away', () => {
  const { rerender } = render(preview({ text: 'other' }))
  rerender(preview({ text, html }))
  expect(getCode().querySelector('.pl-k')).not.toBeNull()
  expect(getFadingText()).toBeNull()
})
