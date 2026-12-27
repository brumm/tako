import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { openFile } from './open-file'
import { encodePath } from './repo-urls'

// GitHub's router ignores hash changes, a query param makes it refetch and
// replace the page. The hash holds the virtual path, so files in submodules and
// behind symlinks can be found again.
const PREFIX = '#tako='

export const getPreviewPath = () => {
  if (!location.hash.startsWith(PREFIX)) {
    return null
  }
  try {
    return decodeURIComponent(location.hash.slice(PREFIX.length)) || null
  } catch {
    return null
  }
}

export const syncPreviewUrl = (
  resolvePreview: (virtualPath: string) => Promise<PreviewFile | null>,
) => {
  const { pathname } = location
  let isActive = true

  const unsubscribe = useTakoStore.subscribe((state, previousState) => {
    if (
      state.previewedFile === previousState.previewedFile ||
      location.pathname !== pathname
    ) {
      return
    }
    const virtualPath = state.previewedFile?.virtualPath ?? null
    if (virtualPath === getPreviewPath()) {
      return
    }
    // Turbo and GitHub's router keep their own data in history.state
    history.pushState(
      history.state,
      '',
      virtualPath
        ? PREFIX + encodePath(virtualPath)
        : pathname + location.search,
    )
  })

  const handlePopState = async () => {
    const virtualPath = getPreviewPath()
    const { previewedFile, onPreviewFile } = useTakoStore.getState()
    if (
      location.pathname !== pathname ||
      virtualPath === (previewedFile?.virtualPath ?? null)
    ) {
      return
    }
    if (virtualPath === null) {
      return onPreviewFile(null)
    }

    const file = await resolvePreview(virtualPath).catch(() => null)
    const isCurrent =
      isActive &&
      location.pathname === pathname &&
      getPreviewPath() === virtualPath
    if (isCurrent && file) {
      openFile(file)
    }
  }
  window.addEventListener('popstate', handlePopState)

  return () => {
    isActive = false
    unsubscribe()
    window.removeEventListener('popstate', handlePopState)
  }
}
