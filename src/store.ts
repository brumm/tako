import { create } from 'zustand'
import { HoverFile, PreviewFile } from './types'

type Store = {
  previewedFile: PreviewFile | null
  hoveredFile: HoverFile | null // row under the pointer or keyboard focus
  isKeyboardCursor: boolean
  expandedPaths: ReadonlySet<string> // virtual paths
  isFinderOpen: boolean
  onHoverFile: (file: HoverFile) => void
  onPreviewFile: (file: PreviewFile | null) => void
  setExpanded: (virtualPath: string, isExpanded: boolean) => void
  revealPath: (virtualPath: string) => void
  collapseAll: () => void
  setFinderOpen: (isFinderOpen: boolean) => void
}

export const useTakoStore = create<Store>()((set) => ({
  previewedFile: null,
  hoveredFile: null,
  isKeyboardCursor: false,
  expandedPaths: new Set(),
  isFinderOpen: false,
  onHoverFile: (file) => set({ hoveredFile: file }),
  onPreviewFile: (file) => set({ previewedFile: file }),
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
}))

const getAncestorPaths = (path: string) => {
  const segments = path.split('/').slice(0, -1)
  return segments.map((_, index) => segments.slice(0, index + 1).join('/'))
}
