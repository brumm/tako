import { useTakoStore } from '../store'
import { FoldIcon } from './icons'
import { Tooltip } from './Tooltip'

export const CollapseAllButton = () => {
  const hasExpandedPaths = useTakoStore((state) => state.expandedPaths.size > 0)
  const collapseAll = useTakoStore((state) => state.collapseAll)

  return (
    <Tooltip label="Collapse all directories">
      <button
        type="button"
        className="btn-octicon d-flex flex-shrink-0"
        aria-label="Collapse all directories"
        disabled={!hasExpandedPaths}
        // the icon sits in the column of the tree's chevrons
        style={{
          margin: '-5px -7px',
          ...(!hasExpandedPaths && { opacity: 0.4, pointerEvents: 'none' }),
        }}
        onClick={collapseAll}
      >
        <FoldIcon />
      </button>
    </Tooltip>
  )
}
