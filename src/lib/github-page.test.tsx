import { act, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useTakoStore } from '../store'
import {
  isTakoMounted,
  mountTako,
  mountTokenPrompt,
  onFileTree,
  previewTitle,
  unmountOutdatedTako,
  unmountTako,
  waitForPageTree,
} from './github-page'

const githubRepoTreeMarkup = `
  <div><div id="repo-title-component">tako</div></div>
  <div class="prc-PageLayout-PageLayoutContent-abc">
    <div class="prc-PageLayout-Content-abc" data-width="large">
      <div class="repo-content">
        <div data-hpc>
          <table aria-labelledby="folders-and-files"></table>
        </div>
      </div>
    </div>
    <div class="prc-PageLayout-Pane-abc">sidebar</div>
  </div>
`

const getFileTree = () => document.querySelector('[data-hpc]')!
const getSidebar = () =>
  document.querySelector('[class^=prc-PageLayout-Pane-]')!
const getTitle = () => document.querySelector('#repo-title-component')!
const getLayout = () =>
  document.querySelector<HTMLElement>('[class^=prc-PageLayout-Content-]')!

const previewFile = () =>
  useTakoStore.getState().onPreviewFile({
    path: 'README.md',
    virtualPath: 'README.md',
    repository: { owner: 'brumm', repo: 'tako', ref: 'main' },
  })

describe('github page', () => {
  beforeEach(() => {
    document.body.innerHTML = githubRepoTreeMarkup
  })

  afterEach(() => {
    act(() => unmountTako())
  })

  it('replaces the file tree with tako', async () => {
    await act(() => mountTako(<div className="tako">tako</div>))

    expect(isTakoMounted()).toBe(true)
    expect(getFileTree()).toHaveClass('tako-replaced')
    expect(getFileTree().lastElementChild).toHaveClass('tako-container')
    expect(document.querySelector('.tako')).toHaveTextContent('tako')
  })

  it('mounts only once', async () => {
    await act(() => mountTako(<div className="tako" />))
    await act(() => mountTako(<div className="tako" />))

    expect(document.querySelectorAll('.tako-container')).toHaveLength(1)
  })

  it('survives github replacing the page', async () => {
    await act(() => mountTako(<div className="tako">tako</div>))
    act(() => previewFile())
    const container = document.querySelector('.tako-container')

    document.body.innerHTML = githubRepoTreeMarkup
    await waitFor(() => expect(getFileTree().lastElementChild).toBe(container))
    expect(isTakoMounted()).toBe(true)
    expect(getFileTree()).toHaveClass('tako-replaced')
    expect(getSidebar()).toHaveClass('d-none')
    expect(useTakoStore.getState().previewedFile).not.toBeNull()
  })

  it('is out of sight for react while github hydrates', async () => {
    await act(() => mountTako(<div className="tako" />))
    const boundary = getFileTree().querySelector('table')!.nextElementSibling!
      .previousSibling as Comment
    expect(boundary.nodeType).toBe(Node.COMMENT_NODE)
    expect(boundary.data).toBe('/$')
  })

  it("waits for github's tree", async () => {
    document.body.innerHTML = ''
    const repository = { owner: 'brumm', repo: 'tako' }
    expect(await waitForPageTree(() => repository)).toBeNull()

    document.body.innerHTML = githubRepoTreeMarkup.replace(
      '</table>',
      `<tbody><tr id="folder-row-0"><td>
        <a aria-label="src, (Directory)" href="/brumm/tako/tree/main/src"></a>
      </td></tr></tbody></table>`,
    )
    expect(await waitForPageTree(() => repository)).toMatchObject({
      repository: { ...repository, ref: 'main' },
      path: '',
    })
  })

  it('waits for the next page while its tree is still the previous one', async () => {
    const row = (name: string) =>
      `<tr id="folder-row-0"><td><a aria-label="${name}, (Directory)" href="/brumm/tako/tree/main/${name}"></a></td></tr>`
    const pathname = location.pathname
    const table = document.querySelector('table')!
    table.innerHTML = row('src')
    await act(() => mountTako(<div className="tako" />))

    history.pushState(null, '', '/brumm/tako/tree/main/src')
    try {
      const pageTree = waitForPageTree(() => ({ owner: 'brumm', repo: 'tako' }))
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(document.querySelector('.tako')).not.toBeNull()

      table.innerHTML = row('docs')
      expect((await pageTree)?.entries).toMatchObject([{ name: 'docs' }])
    } finally {
      history.pushState(null, '', pathname)
    }
  })

  it("shows github's tree again when the next page isn't replaced", async () => {
    const pathname = location.pathname
    await act(() => mountTako(<div className="tako" />))
    act(() => unmountOutdatedTako())
    expect(isTakoMounted()).toBe(true)

    history.pushState(null, '', '/brumm/tako/tree/main/src')
    try {
      act(() => unmountOutdatedTako())
      expect(document.querySelector('.tako-container')).toBeNull()
      expect(getFileTree()).not.toHaveClass('tako-replaced')
    } finally {
      history.pushState(null, '', pathname)
    }
  })

  it('tells when github inserts a tree', async () => {
    document.body.innerHTML = ''
    let count = 0
    onFileTree(() => count++)
    document.body.innerHTML = githubRepoTreeMarkup.replace(
      '<div data-hpc>',
      '<div data-hpc><h2 id="folders-and-files"></h2>',
    )
    await waitFor(() => expect(count).toBe(1))
    document.body.append(document.createElement('i'))
    await new Promise((resolve) => setTimeout(resolve))
    expect(count).toBe(1)
  })

  it('stays gone after unmounting', async () => {
    await act(() => mountTako(<div className="tako" />))
    act(() => unmountTako())

    document.body.innerHTML = githubRepoTreeMarkup
    await new Promise((resolve) => setTimeout(resolve))
    expect(document.querySelector('.tako-container')).toBeNull()
  })

  it('widens the layout while a file is previewed', async () => {
    await act(() => mountTako(<div className="tako" />))

    act(() => previewFile())
    expect(getSidebar()).toHaveClass('d-none')
    expect(getLayout().dataset.width).toBe('full')

    act(() => useTakoStore.getState().onPreviewFile(null))
    expect(getSidebar()).not.toHaveClass('d-none')
    expect(getLayout().dataset.width).toBe('large')
  })

  it("takes over github's title while a file is previewed", async () => {
    await act(() => mountTako(<div className="tako" />))

    act(() => previewFile())
    expect(getTitle()).toHaveClass('d-none')
    expect(getTitle().nextElementSibling).toBe(previewTitle)

    const title = getTitle()
    title.replaceWith(title.cloneNode(true))
    getTitle().classList.remove('d-none')
    getTitle().parentElement!.append(document.createElement('i'))
    await waitFor(() => expect(getTitle()).toHaveClass('d-none'))

    act(() => useTakoStore.getState().onPreviewFile(null))
    await new Promise((resolve) => setTimeout(resolve))
    expect(getTitle()).not.toHaveClass('d-none')
    expect(previewTitle.isConnected).toBe(false)
  })

  it('takes over the breadcrumbs of a directory', async () => {
    document.body.innerHTML = githubRepoTreeMarkup.replace(
      '<div id="repo-title-component">tako</div>',
      '<div id="path"><nav id="repos-header-breadcrumb--wide"></nav></div>',
    )
    await act(() => mountTako(<div className="tako" />))
    act(() => previewFile())

    const breadcrumbs = document.querySelector('#path')!
    expect(breadcrumbs).toHaveClass('d-none')
    expect(breadcrumbs.nextElementSibling).toBe(previewTitle)
  })

  it("restores github's original layout width", async () => {
    getLayout().dataset.width = 'full'
    await act(() => mountTako(<div className="tako" />))

    act(() => previewFile())
    act(() => useTakoStore.getState().onPreviewFile(null))
    expect(getLayout().dataset.width).toBe('full')

    act(() => unmountTako())
    expect(getLayout().dataset.width).toBe('full')
  })

  it('restores the github page on unmount', async () => {
    await act(() => mountTako(<div className="tako" />))
    act(() => previewFile())

    act(() => unmountTako())

    expect(isTakoMounted()).toBe(false)
    expect(document.querySelector('.tako-container')).toBeNull()
    expect(getFileTree()).not.toHaveClass('tako-replaced')
    expect(getSidebar()).not.toHaveClass('d-none')
    expect(getLayout().dataset.width).toBe('large')
    expect(useTakoStore.getState().previewedFile).toBeNull()

    act(() => previewFile())
    expect(getSidebar()).not.toHaveClass('d-none')
  })

  it('can mount again after github replaces the page', async () => {
    await act(() => mountTako(<div className="tako" />))

    document.body.innerHTML = githubRepoTreeMarkup

    let isMounted = true
    act(() => {
      isMounted = isTakoMounted()
    })
    expect(isMounted).toBe(false)

    await act(() => mountTako(<div className="tako" />))
    expect(document.querySelectorAll('.tako-container')).toHaveLength(1)
  })

  it('unmounts the token prompt without touching the page', async () => {
    await act(() => mountTokenPrompt(<form className="tako" />))
    expect(document.body.firstElementChild).toHaveClass('tako-container')

    act(() => unmountTako())

    expect(document.body).toBeInTheDocument()
    expect(document.querySelector('.tako-container')).toBeNull()
    expect(getFileTree()).toBeInTheDocument()
  })
})
