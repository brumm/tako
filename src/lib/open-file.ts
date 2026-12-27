import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'

const ROW_TIMEOUT = 10_000

let stopWaiting = () => {}

// Preview a file and reveal it in the tree. Files outside of the tree's root
// directory have no row, they are only previewed
export const openFile = (file: PreviewFile) => {
  const { onPreviewFile, revealPath } = useTakoStore.getState()
  revealPath(file.virtualPath)
  onPreviewFile(file)
  scrollToRow(file.virtualPath)
}

// The row only exists once all of its ancestors have loaded
const scrollToRow = (virtualPath: string) => {
  stopWaiting()

  const selector = `[data-virtual-path="${CSS.escape(virtualPath)}"]`
  const scroll = () => {
    const row = document.querySelector(selector)
    if (row) {
      stopWaiting()
      row.scrollIntoView({ block: 'nearest' })
    }
  }

  const observer = new MutationObserver(scroll)
  const timeoutId = setTimeout(() => stopWaiting(), ROW_TIMEOUT)
  stopWaiting = () => {
    observer.disconnect()
    clearTimeout(timeoutId)
  }
  observer.observe(document.body, { childList: true, subtree: true })
  // let react commit the new layout first
  requestAnimationFrame(scroll)
}
