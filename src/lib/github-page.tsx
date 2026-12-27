import { ReactNode } from 'react'
import { createRoot, Root } from 'react-dom/client'
import invariant from 'tiny-invariant'

import { useTakoStore } from '../store'
import { waitForElement } from '../waitForElement'

const SELECTORS = {
  fileTree: '[data-hpc]:has([aria-labelledby=folders-and-files])',
  sidebar: '[class^=prc-PageLayout-Pane-]',
  contentWrapper:
    '[class^=prc-PageLayout-Content-] > :has([aria-labelledby=folders-and-files]):not(:has([class^=prc-PageLayout-Content-]))',
}

let mounted: {
  root: Root
  container: HTMLElement
  pathname: string
  unsubscribe: () => void
} | null = null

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
  replaceFileTree(fileTree, container)

  render(container, children, () => {
    const unsubscribe = useTakoStore.subscribe((state) =>
      setWideLayout(state.previewedFile !== null),
    )
    const stopKeeping = keepAttached(fileTree, container)
    const cleanup = onMount()
    return () => {
      stopKeeping()
      unsubscribe()
      cleanup()
    }
  })
}

const replaceFileTree = (fileTree: Element, container: HTMLElement) => {
  fileTree.classList.add('d-none')
  if (fileTree.nextElementSibling !== container) {
    fileTree.after(container)
  }
}

// GitHub throws away the server-rendered page, and tako with it, when it
// hydrates after tako mounted. The container keeps its react root, so putting
// it back into the new page keeps all state
const keepAttached = (fileTree: Element, container: HTMLElement) => {
  const { pathname } = location

  const observer = new MutationObserver(() => {
    if (
      (fileTree.isConnected && container.isConnected) ||
      location.pathname !== pathname
    ) {
      return
    }
    const newFileTree = document.querySelector(SELECTORS.fileTree)
    if (newFileTree) {
      fileTree = newFileTree
      replaceFileTree(fileTree, container)
      setWideLayout(useTakoStore.getState().previewedFile !== null)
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
    mounted.unsubscribe()
    mounted.root.unmount()
    mounted.container.remove()
    mounted = null
  }

  document.querySelector(SELECTORS.fileTree)?.classList.remove('d-none')
  setWideLayout(false)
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
  root.render(children)
  mounted = {
    root,
    container,
    pathname: location.pathname,
    unsubscribe: subscribe(),
  }
}

const setWideLayout = (isWideLayoutEnabled: boolean) => {
  const sideBarElement = document.querySelector<HTMLElement>(SELECTORS.sidebar)
  const wrapperElement = document.querySelector<HTMLElement>(
    SELECTORS.contentWrapper,
  )
  const layoutElement = wrapperElement?.parentElement

  if (!isWideLayoutEnabled && !(sideBarElement && layoutElement)) {
    return
  }
  invariant(sideBarElement && wrapperElement && layoutElement)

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
