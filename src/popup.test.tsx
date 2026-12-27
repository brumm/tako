import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, it, vi } from 'vitest'
import browser from 'webextension-polyfill'
import { validateToken } from './lib/validate-token'
import { server } from './test/setup'

const respondWithScopes = (scopes?: string) =>
  server.use(
    http.get('https://api.github.com/user', () =>
      HttpResponse.json(
        {},
        scopes === undefined ? {} : { headers: { 'X-OAuth-Scopes': scopes } },
      ),
    ),
  )

afterEach(cleanup)

it.each([
  ['classic with repo', 'gist, repo', true],
  ['classic without repo', 'gist', false],
  ['classic without any scope', '', false],
  ['fine-grained', undefined, true],
])('validates %s tokens', async (_, scopes, expected) => {
  respondWithScopes(scopes)
  expect(await validateToken('token')).toBe(expected)
})

it('rejects expired tokens', async () => {
  server.use(
    http.get('https://api.github.com/user', () =>
      HttpResponse.json({}, { status: 401 }),
    ),
  )
  expect(await validateToken('token')).toBe(false)
})

it('removes the token after confirmation', async () => {
  respondWithScopes('repo')
  const reload = vi.fn()
  Object.assign(browser, {
    tabs: {
      query: async () => [{ id: 1 }],
      reload,
      sendMessage: async () => true,
    },
  })
  await browser.storage.sync.set({ token: 'ghp_1234567890' })
  document.body.innerHTML = '<div id="root"></div>'
  await act(() => import('./popup'))

  fireEvent.click(await screen.findByText('Remove'))
  expect(await browser.storage.sync.get('token')).toHaveProperty('token')

  fireEvent.click(screen.getByText('Remove token'))
  await waitFor(() => expect(reload).toHaveBeenCalledWith(1))
  expect(await browser.storage.sync.get('token')).toEqual({})
  await waitFor(() =>
    expect(screen.queryByText('GitHub Token')).not.toBeInTheDocument(),
  )
})
