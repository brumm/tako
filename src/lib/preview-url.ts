import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { openFile } from './open-file'
import { encodePath } from './repo-urls'

// GitHub's router ignores hash changes, a query param makes it refetch and
// replace the page. The hash holds the virtual path, so files in submodules and
// behind symlinks can be found again.
const PREFIX = '#tako='
const COMPARE_PARAM = '&compare='

const parseHash = () => {
  if (!location.hash.startsWith(PREFIX)) {
    return { virtualPath: null, compareBase: null }
  }
  // both values are encoded, so the first & separates them
  const [virtualPath, compareBase = ''] = location.hash
    .slice(PREFIX.length)
    .split(COMPARE_PARAM)
    .map(decode)
  return {
    virtualPath: virtualPath || null,
    compareBase: compareBase || null,
  }
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return ''
  }
}

export const getPreviewPath = () => parseHash().virtualPath
export const getCompareBase = () => parseHash().compareBase

const createHash = (virtualPath: string | null, compareBase: string | null) =>
  PREFIX +
  encodePath(virtualPath ?? '') +
  (compareBase === null ? '' : COMPARE_PARAM + encodePath(compareBase))

export const syncPreviewUrl = (
  resolvePreview: (virtualPath: string) => Promise<PreviewFile | null>,
  // what the path most likely resolves to, shown in the meantime
  guessPreview: (virtualPath: string) => PreviewFile | null = () => null,
) => {
  const { pathname } = location
  let isActive = true
  let isRestoring = false

  const unsubscribe = useTakoStore.subscribe((state, previousState) => {
    if (
      isRestoring ||
      (state.previewedFile === previousState.previewedFile &&
        state.compareBase === previousState.compareBase) ||
      location.pathname !== pathname
    ) {
      return
    }
    const virtualPath = state.previewedFile?.virtualPath ?? null
    const { compareBase } = state
    if (virtualPath === getPreviewPath() && compareBase === getCompareBase()) {
      return
    }
    // Turbo and GitHub's router keep their own data in history.state
    history.pushState(
      history.state,
      '',
      virtualPath !== null || compareBase !== null
        ? createHash(virtualPath, compareBase)
        : pathname + location.search,
    )
  })

  const restore = async () => {
    const virtualPath = getPreviewPath()
    const base = getCompareBase()
    const { previewedFile, compareBase, onPreviewFile, setCompareBase } =
      useTakoStore.getState()
    if (location.pathname !== pathname) {
      return
    }

    isRestoring = true
    if (base !== compareBase) {
      setCompareBase(base)
    }
    if (virtualPath === null && previewedFile) {
      onPreviewFile(null)
    }
    isRestoring = false
    if (virtualPath === null || virtualPath === previewedFile?.virtualPath) {
      return
    }

    const guess = guessPreview(virtualPath)
    if (guess) {
      openFile(guess)
    }
    const file = await resolvePreview(virtualPath).catch(() => null)
    const isCurrent =
      isActive &&
      location.pathname === pathname &&
      getPreviewPath() === virtualPath
    if (!isCurrent) {
      return
    }
    if (!file && guess) {
      isRestoring = true
      onPreviewFile(null)
      isRestoring = false
    }
    if (
      file &&
      (file.path !== guess?.path || file.repository !== guess.repository)
    ) {
      openFile(file)
    }
  }
  window.addEventListener('popstate', restore)
  restore()

  return () => {
    isActive = false
    unsubscribe()
    window.removeEventListener('popstate', restore)
  }
}
