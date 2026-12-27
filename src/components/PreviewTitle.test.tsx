import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { previewTitle } from '../lib/github-page'
import { useTakoStore } from '../store'
import { PreviewTitle } from './PreviewTitle'

const file = {
  path: 'src/lib/diff.ts',
  virtualPath: 'src/lib/diff.ts',
  repository: { owner: 'brumm', repo: 'tako', ref: 'main' },
}

// the test page would follow the links
const stayOnPage = (event: Event) => event.preventDefault()

beforeEach(() => {
  window.addEventListener('click', stayOnPage)
  document.body.append(previewTitle)
  useTakoStore.setState({ previewedFile: file })
})

afterEach(() => {
  window.removeEventListener('click', stayOnPage)
  previewTitle.remove()
  history.replaceState(null, '', '/')
  useTakoStore.setState(useTakoStore.getInitialState())
})

const getHrefs = () =>
  screen.getAllByRole('link').map((link) => link.getAttribute('href'))

it('links to every directory', () => {
  render(<PreviewTitle file={file} />)
  expect(screen.getByRole('navigation')).toHaveTextContent(
    'tako/src/lib/diff.ts',
  )
  expect(getHrefs()).toEqual([
    '/brumm/tako/tree/main',
    '/brumm/tako/tree/main/src',
    '/brumm/tako/tree/main/src/lib',
  ])
})

it.each([
  ['/brumm/tako', 'tako', 'src'],
  ['/brumm/tako/tree/main', 'tako', 'src'],
  ['/brumm/tako/tree/main/src', 'src', 'tako'],
])('closes the preview for the current page %s', (page, current, other) => {
  history.replaceState(null, '', page)
  render(<PreviewTitle file={file} />)

  fireEvent.click(screen.getByRole('link', { name: other }))
  expect(useTakoStore.getState().previewedFile).not.toBeNull()
  fireEvent.click(screen.getByRole('link', { name: current }))
  expect(useTakoStore.getState().previewedFile).toBeNull()
})
