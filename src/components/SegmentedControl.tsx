import type { CSSProperties } from 'react'

// GitHub's own control only has styles on some pages, its variables are
// available on all of them
export const SegmentedControl = <Value extends string>({
  label,
  segments,
  value,
  onChange,
}: {
  label: string
  segments: Array<{ value: Value; label: string }>
  value: Value
  onChange: (value: Value) => void
}) => {
  const selectedIndex = segments.findIndex((segment) => segment.value === value)

  return (
    <div
      role="group"
      aria-label={label}
      className="d-inline-flex flex-shrink-0"
      style={{
        height: 28,
        borderRadius: 'var(--borderRadius-medium)',
        backgroundColor: 'var(--controlTrack-bgColor-rest)',
        boxShadow:
          'inset 0 0 0 1px var(--controlTrack-borderColor-rest, transparent)',
      }}
    >
      {segments.map((segment, index) => {
        const isSelected = index === selectedIndex
        const hasDivider =
          index > 0 && !isSelected && index - 1 !== selectedIndex
        return (
          <button
            key={segment.value}
            type="button"
            aria-pressed={isSelected}
            style={{
              ...segmentStyle,
              ...(isSelected && selectedStyle),
              ...(hasDivider && dividerStyle),
            }}
            onClick={() => onChange(segment.value)}
          >
            <span style={{ gridArea: '1 / 1' }}>{segment.label}</span>
            {/* reserves the width of the selected state */}
            <span
              aria-hidden="true"
              style={{
                gridArea: '1 / 1',
                fontWeight: 600,
                visibility: 'hidden',
              }}
            >
              {segment.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

const segmentStyle: CSSProperties = {
  display: 'inline-grid',
  placeItems: 'center',
  height: '100%',
  padding: '0 10px',
  border: '1px solid transparent',
  borderRadius: 'var(--borderRadius-medium)',
  background: 'none',
  color: 'var(--fgColor-default)',
  fontSize: 12,
  fontWeight: 400,
  cursor: 'pointer',
}

const selectedStyle: CSSProperties = {
  border: '1px solid var(--controlKnob-borderColor-rest)',
  background: 'var(--controlKnob-bgColor-rest)',
  fontWeight: 600,
}

const dividerStyle: CSSProperties = {
  background:
    'linear-gradient(var(--borderColor-default) 0 0) left / 1px 50% no-repeat',
}
