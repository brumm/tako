import { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, Root } from 'react-dom/client'

import { useTakoStore } from '../store'
import { waitForElement } from '../waitForElement'
import { PageTree, readPageTree } from './page-tree'

const SELECTORS = {
  fileTree: '[data-hpc]:has([aria-labelledby=folders-and-files])',
  sidebar: '[class^=prc-PageLayout-Pane-]',
  // the repository's name, or the path on pages of directories
  title: '#repo-title-component',
  breadcrumbs: '[id^=repos-header-breadcrumb]',
  contentWrapper:
    '[class^=prc-PageLayout-Content-] > :has([aria-labelledby=folders-and-files]):not(:has([class^=prc-PageLayout-Content-]))',
}

// Hides everything in GitHub's file tree but Tako
const REPLACED_CLASS = 'tako-replaced'
const replacedStyle = document.createElement('style')
replacedStyle.textContent = `.${REPLACED_CLASS} > :not(.tako-container) { display: none !important; }`

// Takes the place of GitHub's title while a file is previewed
export const previewTitle = document.createElement('div')

let stopKeeping = () => {}
let mounted: {
  root: Root
  container: HTMLElement
  pathname: string
  unsubscribe: () => void
} | null = null

// Resolves as soon as the parser is through with the file tree, or to null when
// the page has none that can be read
export const waitForPageTree = async (
  getRepository: () => Parameters<typeof readPageTree>[1] | undefined,
): Promise<PageTree | null> => {
  const isParsed = (element: Element): boolean =>
    document.readyState !== 'loading' ||
    element.nextSibling !== null ||
    (element.parentElement !== null && isParsed(element.parentElement))

  const fileTree = await new Promise<Element | null>((resolve) => {
    const check = () => {
      const element = document.querySelector(SELECTORS.fileTree)
      if (element ? isParsed(element) : document.readyState !== 'loading') {
        observer.disconnect()
        document.removeEventListener('readystatechange', check)
        resolve(element)
      }
    }
    const observer = new MutationObserver(check)
    observer.observe(document, { childList: true, subtree: true })
    document.addEventListener('readystatechange', check)
    check()
  })

  const repository = getRepository()
  return fileTree && repository ? readPageTree(fileTree, repository) : null
}

export const isTakoMounted = () => {
  if (
    mounted &&
    (!mounted.container.isConnected || mounted.pathname !== location.pathname)
  ) {
    unmountTako()
  }
  return mounted !== null
}

export const mountTako = async (
  children: ReactNode,
  onMount: () => () => void = () => () => {},
) => {
  if (isTakoMounted()) {
    return
  }

  const fileTree = await waitForElement(SELECTORS.fileTree)
  const container = createContainer()

  render(container, children, () => {
    const unsubscribe = useTakoStore.subscribe((state) =>
      setPreviewLayout(state.previewedFile !== null),
    )
    const cleanup = onMount()
    return () => {
      unsubscribe()
      cleanup()
    }
  })
  replaceFileTree(fileTree, container)
  stopKeeping = keepAttached(fileTree, container)
}

export const rerenderTako = (children: ReactNode) => {
  mounted?.root.render(children)
}

// React ignores what follows this comment while hydrating. GitHub would throw
// away the server-rendered page otherwise, as it doesn't expect the container
const hydrationBoundary = document.createComment('/$')

const replaceFileTree = (fileTree: Element, container: HTMLElement) => {
  fileTree.classList.add(REPLACED_CLASS)
  if (container.parentElement !== fileTree) {
    fileTree.append(hydrationBoundary, replacedStyle, container)
  }
}

// GitHub can still replace the page, and tako with it. The container keeps its react root, so putting
// it back into the new page keeps all state
const keepAttached = (fileTree: Element, container: HTMLElement) => {
  const { pathname } = location

  const observer = new MutationObserver(() => {
    if (location.pathname !== pathname) {
      return
    }
    if (fileTree.isConnected && container.isConnected) {
      // The rest of the page is still loading, or GitHub swapped its title
      // because the window was resized
      if (useTakoStore.getState().previewedFile !== null) {
        setPreviewLayout(true)
      }
      return
    }
    const newFileTree = document.querySelector(SELECTORS.fileTree)
    if (newFileTree) {
      fileTree = newFileTree
      replaceFileTree(fileTree, container)
      setPreviewLayout(useTakoStore.getState().previewedFile !== null)
    }
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })

  return () => observer.disconnect()
}

export const mountTokenPrompt = async (children: ReactNode) => {
  if (isTakoMounted()) {
    return
  }

  const body = await waitForElement('body')
  const container = createContainer()
  body.prepend(container)

  render(container, children)
}

export const unmountTako = () => {
  if (mounted) {
    stopKeeping()
    mounted.unsubscribe()
    mounted.root.unmount()
    mounted.container.remove()
    hydrationBoundary.remove()
    replacedStyle.remove()
    mounted = null
  }

  document.querySelector(SELECTORS.fileTree)?.classList.remove(REPLACED_CLASS)
  setPreviewLayout(false)
  useTakoStore.setState(useTakoStore.getInitialState())
}

const createContainer = () => {
  const container = document.createElement('div')
  container.classList.add('tako-container')
  return container
}

const render = (
  container: HTMLElement,
  children: ReactNode,
  subscribe = () => () => {},
) => {
  const root = createRoot(container)
  mounted = {
    root,
    container,
    pathname: location.pathname,
    unsubscribe: subscribe(),
  }
  // Nothing may paint between GitHub's tree going away and Tako's showing up
  flushSync(() => root.render(children))
}

const setPreviewLayout = (isPreviewing: boolean) => {
  setPreviewTitle(isPreviewing)
  setWideLayout(isPreviewing)
}

const setPreviewTitle = (isPreviewing: boolean) => {
  const title =
    document.querySelector(SELECTORS.title) ??
    document.querySelector(SELECTORS.breadcrumbs)?.parentElement

  title?.classList.toggle('d-none', isPreviewing)
  if (!isPreviewing) {
    previewTitle.remove()
  } else if (title && title.nextElementSibling !== previewTitle) {
    title.after(previewTitle)
  }
}

const setWideLayout = (isWideLayoutEnabled: boolean) => {
  const sideBarElement = document.querySelector<HTMLElement>(SELECTORS.sidebar)
  const wrapperElement = document.querySelector<HTMLElement>(
    SELECTORS.contentWrapper,
  )
  const layoutElement = wrapperElement?.parentElement

  if (!sideBarElement || !wrapperElement || !layoutElement) {
    return
  }

  sideBarElement.classList.toggle('d-none', isWideLayoutEnabled)
  wrapperElement.classList.toggle('tmp-pr-lg-3', isWideLayoutEnabled)
  const { dataset } = layoutElement
  if (isWideLayoutEnabled) {
    dataset.takoOriginalWidth ??= dataset.width ?? ''
    dataset.width = 'full'
  } else if (dataset.takoOriginalWidth !== undefined) {
    if (dataset.takoOriginalWidth) {
      dataset.width = dataset.takoOriginalWidth
    } else {
      delete dataset.width
    }
    delete dataset.takoOriginalWidth
  }
}
