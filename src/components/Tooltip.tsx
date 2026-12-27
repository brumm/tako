import { ReactElement, SyntheticEvent, useState } from 'react'

const GAP = 4

// GitHub's own tooltips are out of reach for extensions, this one looks the
// same. The label is only visual, the child needs an accessible name
export const Tooltip = ({
  label,
  children,
}: {
  label: string
  children: ReactElement
}) => {
  const [anchor, setAnchor] = useState<Element | null>(null)

  const show = (event: SyntheticEvent) =>
    setAnchor(event.currentTarget.firstElementChild)
  const hide = () => setAnchor(null)

  return (
    <span
      style={{ display: 'contents' }}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={(event) => event.target.matches(':focus-visible') && show(event)}
      onBlur={hide}
    >
      {children}
      {anchor && (
        <span
          key={label}
          ref={(tooltip) => {
            if (tooltip) {
              tooltip.showPopover()
              place(tooltip, anchor)
            }
          }}
          popover="manual"
          aria-hidden="true"
          data-tooltip
          className="text-normal text-center"
          style={{
            position: 'fixed',
            inset: 'auto',
            margin: 0,
            padding: '4px 8px',
            border: 0,
            borderRadius: 'var(--borderRadius-medium)',
            maxWidth: 250,
            pointerEvents: 'none',
            fontSize: 12,
            lineHeight: '19.5px',
            color: 'var(--tooltip-fgColor, var(--fgColor-onEmphasis))',
            background: 'var(--tooltip-bgColor, var(--bgColor-emphasis))',
          }}
        >
          {label}
        </span>
      )}
    </span>
  )
}

const place = (tooltip: HTMLElement, anchor: Element) => {
  const { top, bottom, left, width } = anchor.getBoundingClientRect()
  const { offsetWidth, offsetHeight } = tooltip
  const { clientWidth } = document.documentElement

  const centered = left + (width - offsetWidth) / 2
  const maxLeft = clientWidth - offsetWidth - GAP
  const above = top - GAP - offsetHeight
  tooltip.style.left = `${Math.max(GAP, Math.min(centered, maxLeft))}px`
  tooltip.style.top = `${above >= 0 ? above : bottom + GAP}px`
}
