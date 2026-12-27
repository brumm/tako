import { create } from 'zustand'
import { HoverFile, PreviewFile, PreviewMode } from './types'

type Store = {
  previewedFile: PreviewFile | null
  previewMode: PreviewMode
  hoveredFile: HoverFile | null // row under the pointer or keyboard focus
  isKeyboardCursor: boolean
  expandedPaths: ReadonlySet<string> // virtual paths
  isFinderOpen: boolean
  isBlameVisible: boolean
  onHoverFile: (file: HoverFile) => void
  onPreviewFile: (file: PreviewFile | null) => void
  setPreviewMode: (mode: PreviewMode) => void
  setExpanded: (virtualPath: string, isExpanded: boolean) => void
  revealPath: (virtualPath: string) => void
  collapseAll: () => void
  setFinderOpen: (isFinderOpen: boolean) => void
  setBlameVisible: (isBlameVisible: boolean) => void
}

export const useTakoStore = create<Store>()((set) => ({
  previewedFile: null,
  previewMode: 'rendered',
  hoveredFile: null,
  isKeyboardCursor: false,
  expandedPaths: new Set(),
  isFinderOpen: false,
  isBlameVisible: false,
  onHoverFile: (file) => set({ hoveredFile: file }),
  onPreviewFile: (file) =>
    set({ previewedFile: file, previewMode: 'rendered' }),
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
  setFinderOpen: (isFinderOpen) => set({ isFinderOpen }),
  setBlameVisible: (isBlameVisible) => set({ isBlameVisible }),
}))

const getAncestorPaths = (path: string) => {
  const segments = path.split('/').slice(0, -1)
  return segments.map((_, index) => segments.slice(0, index + 1).join('/'))
}
