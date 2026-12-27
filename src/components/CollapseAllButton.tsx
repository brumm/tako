import { useTakoStore } from '../store'
import { FoldIcon } from './icons'

export const CollapseAllButton = () => {
  const hasExpandedPaths = useTakoStore((state) => state.expandedPaths.size > 0)
  const collapseAll = useTakoStore((state) => state.collapseAll)

  if (!hasExpandedPaths) {
    return null
  }

  return (
    <button
      type="button"
      className="btn-octicon"
      aria-label="Collapse all directories"
      title="Collapse all directories"
      onClick={collapseAll}
    >
      <FoldIcon />
    </button>
  )
}
