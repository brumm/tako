import { create } from 'zustand'
import { HoverFile, PreviewFile, PreviewMode } from './types'

type Store = {
  previewedFile: PreviewFile | null
  previewMode: PreviewMode
  hoveredFile: HoverFile | null // row under the pointer or keyboard focus
  isKeyboardCursor: boolean
  expandedPaths: ReadonlySet<string> // virtual paths
  compareBase: string | null // ref the page's repository is compared with
  isOnlyChangesVisible: boolean
  isFinderOpen: boolean
  isBlameVisible: boolean
  onHoverFile: (file: HoverFile) => void
  onPreviewFile: (file: PreviewFile | null) => void
  setPreviewMode: (mode: PreviewMode) => void
  setExpanded: (virtualPath: string, isExpanded: boolean) => void
  revealPath: (virtualPath: string) => void
  collapseAll: () => void
  setCompareBase: (base: string | null) => void
  setOnlyChangesVisible: (isOnlyChangesVisible: boolean) => void
  setFinderOpen: (isFinderOpen: boolean) => void
  setBlameVisible: (isBlameVisible: boolean) => void
}

export const useTakoStore = create<Store>()((set) => ({
  previewedFile: null,
  previewMode: 'rendered',
  hoveredFile: null,
  isKeyboardCursor: false,
  expandedPaths: new Set(),
  compareBase: null,
  isOnlyChangesVisible: false,
  isFinderOpen: false,
  isBlameVisible: false,
  onHoverFile: (file) => set({ hoveredFile: file }),
  onPreviewFile: (file) =>
    set(({ compareBase }) => ({
      previewedFile: file,
      previewMode: getDefaultPreviewMode(compareBase),
    })),
  setPreviewMode: (mode) => set({ previewMode: mode }),
  setExpanded: (virtualPath, isExpanded) =>
    set((state) => {
      const expandedPaths = new Set(state.expandedPaths)
      if (isExpanded) {
        expandedPaths.add(virtualPath)
      } else {
        expandedPaths.delete(virtualPath)
      }
      return { expandedPaths }
    }),
  revealPath: (virtualPath) =>
    set((state) => ({
      expandedPaths: new Set([
        ...state.expandedPaths,
        ...getAncestorPaths(virtualPath),
      ]),
    })),
  collapseAll: () => set({ expandedPaths: new Set(), hoveredFile: null }),
  setCompareBase: (compareBase) =>
    set(({ isOnlyChangesVisible }) => ({
      compareBase,
      previewMode: getDefaultPreviewMode(compareBase),
      isOnlyChangesVisible: compareBase !== null && isOnlyChangesVisible,
      // its row may be gone, which would leave the tree without a tab stop
      hoveredFile: null,
    })),
  setOnlyChangesVisible: (isOnlyChangesVisible) =>
    set({ isOnlyChangesVisible, hoveredFile: null }),
  setFinderOpen: (isFinderOpen) => set({ isFinderOpen }),
  setBlameVisible: (isBlameVisible) => set({ isBlameVisible }),
}))

const getDefaultPreviewMode = (compareBase: string | null): PreviewMode =>
  compareBase === null ? 'rendered' : 'diff'

const getAncestorPaths = (path: string) => {
  const segments = path.split('/').slice(0, -1)
  return segments.map((_, index) => segments.slice(0, index + 1).join('/'))
}
