import { create } from 'zustand'
import { HoverFile, PreviewFile } from './types'

type Store = {
  previewedFile: PreviewFile | null
  hoveredFile: HoverFile | null
  expandedPaths: ReadonlySet<string> // virtual paths
  isFinderOpen: boolean
  isBlameVisible: boolean
  onHoverFile: (file: HoverFile) => void
  onPreviewFile: (file: PreviewFile | null) => void
  setExpanded: (virtualPath: string, isExpanded: boolean) => void
  revealPath: (virtualPath: string) => void
  collapseAll: () => void
  setFinderOpen: (isFinderOpen: boolean) => void
  onToggleBlame: () => void
}

export const useTakoStore = create<Store>()((set) => ({
  previewedFile: null,
  hoveredFile: null,
  expandedPaths: new Set(),
  isFinderOpen: false,
  isBlameVisible: false,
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
  collapseAll: () => set({ expandedPaths: new Set() }),
  setFinderOpen: (isFinderOpen) => set({ isFinderOpen }),
  onToggleBlame: () =>
    set((state) => ({ isBlameVisible: !state.isBlameVisible })),
}))

const getAncestorPaths = (path: string) => {
  const segments = path.split('/').slice(0, -1)
  return segments.map((_, index) => segments.slice(0, index + 1).join('/'))
}
