import { useTakoStore } from '../store'
import { FoldIcon } from './icons'
import { Tooltip } from './Tooltip'

export const CollapseAllButton = () => {
  const hasExpandedPaths = useTakoStore((state) => state.expandedPaths.size > 0)
  const collapseAll = useTakoStore((state) => state.collapseAll)

  if (!hasExpandedPaths) {
    return null
  }

  return (
    <Tooltip label="Collapse all directories">
      <button
        type="button"
        className="btn-octicon"
        aria-label="Collapse all directories"
        onClick={collapseAll}
      >
        <FoldIcon />
      </button>
    </Tooltip>
  )
}
