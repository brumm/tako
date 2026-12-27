import type { ChangedFile, ChangeSummary } from '../lib/compare'
import { useTakoStore } from '../store'

export const CHANGE_STATUSES = {
  added: { letter: 'A', label: 'Added', color: 'var(--fgColor-success)' },
  modified: {
    letter: 'M',
    label: 'Modified',
    color: 'var(--fgColor-attention)',
  },
  renamed: { letter: 'R', label: 'Renamed', color: 'var(--fgColor-accent)' },
  removed: { letter: 'D', label: 'Removed', color: 'var(--fgColor-danger)' },
}

export const LineCounts = ({
  additions,
  deletions,
}: {
  additions: number
  deletions: number
}) => (
  <span className="d-inline-flex gap-1 no-wrap">
    <span className="color-fg-success">+{additions}</span>
    <span className="color-fg-danger">−{deletions}</span>
  </span>
)

// Rendered for unchanged entries too, so that the columns after it line up
export const ChangeCell = ({
  change,
}: {
  change?: ChangedFile | ChangeSummary
}) => {
  const hasPreviewedFile = useTakoStore((state) => state.previewedFile !== null)

  return (
    <div
      role="gridcell"
      className="d-flex flex-items-center flex-justify-end flex-shrink-0 gap-2 mr-3 f6"
      style={{ minWidth: hasPreviewedFile ? 24 : 112 }}
      title={change && getTitle(change)}
    >
      {change && !hasPreviewedFile && <LineCounts {...change} />}
      {change &&
        ('status' in change ? (
          <span
            className="text-mono text-bold"
            style={{ color: CHANGE_STATUSES[change.status].color }}
          >
            {CHANGE_STATUSES[change.status].letter}
          </span>
        ) : (
          <span
            className="circle"
            style={{
              width: 8,
              height: 8,
              backgroundColor: CHANGE_STATUSES.modified.color,
            }}
          />
        ))}
    </div>
  )
}

const getTitle = (change: ChangedFile | ChangeSummary) => {
  if ('status' in change) {
    const { label } = CHANGE_STATUSES[change.status]
    return change.previousPath ? `${label} from ${change.previousPath}` : label
  }
  return `${change.count} changed ${change.count === 1 ? 'file' : 'files'}`
}
