import { useRef, useState } from 'react'
import { useSymbols } from '../hooks/useSymbols'
import type { Outline, OutlineItem } from '../lib/symbols'
import { truncateStyle } from '../lib/truncate-style'
import { scrollToLine } from './CodePreview'
import { ListUnorderedIcon } from './icons'
import { Tooltip } from './Tooltip'

const WIDTH = 320

type Heading = OutlineItem & { element: HTMLElement }

export const OutlineButton = ({ path }: { path: string }) => {
  const popoverRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const [headings, setHeadings] = useState<Heading[] | null>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const symbolsQuery = useSymbols(path, { enabled: isOpen && !headings })

  const items: Array<OutlineItem | Heading> =
    headings ?? symbolsQuery.data?.items ?? []
  const needle = filter.trim().toLowerCase()
  const visibleItems = items.filter(({ name }) =>
    name.toLowerCase().includes(needle),
  )

  const getMessage = () => {
    if (headings) {
      return headings.length === 0 ? 'No headings' : null
    }
    if (symbolsQuery.isError) {
      return 'Outline isn’t available for this file'
    }
    return symbolsQuery.data ? getStatusMessage(symbolsQuery.data) : 'Loading…'
  }
  const message = getMessage()

  const onSelect = (item: OutlineItem | Heading) => {
    popoverRef.current?.hidePopover()
    if ('element' in item) {
      scrollToHeading(item.element)
    } else {
      scrollToLine(item.line)
    }
  }

  return (
    <>
      <Tooltip label="Outline">
        <button
          type="button"
          className="btn-octicon"
          aria-label="Outline"
          aria-expanded={isOpen}
          popoverTarget="tako-outline"
          onClick={(event) => {
            const { bottom, right } =
              event.currentTarget.getBoundingClientRect()
            setPosition({ top: bottom + 4, left: Math.max(8, right - WIDTH) })
            setHeadings(getRenderedHeadings())
          }}
        >
          <ListUnorderedIcon />
        </button>
      </Tooltip>
      <div
        ref={popoverRef}
        id="tako-outline"
        popover="auto"
        role="dialog"
        aria-label="Outline"
        className="border rounded-2 p-0 color-fg-default color-shadow-large"
        style={{
          ...position,
          position: 'fixed',
          margin: 0,
          width: WIDTH,
          maxHeight: '60vh',
          overflowY: 'auto',
          background: 'var(--overlay-bgColor, var(--bgColor-default))',
        }}
        onToggle={(event) => {
          setIsOpen(event.newState === 'open')
          setFilter('')
        }}
        // keep github's own shortcuts from firing
        onKeyDown={(event) => event.stopPropagation()}
      >
        {isOpen && (
          <>
            <form
              className="p-2 border-bottom"
              style={{ position: 'sticky', top: 0, background: 'inherit' }}
              onSubmit={(event) => {
                event.preventDefault()
                if (visibleItems[0]) {
                  onSelect(visibleItems[0])
                }
              }}
            >
              <input
                autoFocus
                type="text"
                className="form-control input-sm width-full"
                aria-label="Filter outline"
                placeholder="Filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </form>
            {message && <div className="p-2 f6 color-fg-muted">{message}</div>}
            {visibleItems.map((item, index) => (
              <button
                key={index}
                type="button"
                className="d-flex flex-items-center gap-2 width-full border-0 color-bg-transparent py-1 pr-2 f6 text-left"
                style={{ paddingLeft: 8 + item.depth * 12 }}
                onClick={() => onSelect(item)}
              >
                <span
                  className="flex-auto min-width-0 color-fg-default"
                  style={truncateStyle}
                >
                  {item.name}
                </span>
                <span className="color-fg-muted flex-shrink-0">
                  {item.kind}
                </span>
              </button>
            ))}
          </>
        )}
      </div>
    </>
  )
}

const getStatusMessage = ({ items, status }: Outline) => {
  switch (status) {
    case 'timedOut': {
      return 'GitHub’s analysis timed out, symbols may be missing'
    }
    case 'notAnalyzed': {
      return 'GitHub hasn’t analyzed this file'
    }
    case 'complete': {
      return items.length === 0 ? 'No symbols' : null
    }
  }
}

// Rendered markdown has no lines to scroll to, but its headings are in the page
const getRenderedHeadings = (): Heading[] | null => {
  const markdown = document.querySelector('.tako .markdown-body')
  if (!markdown) {
    return null
  }
  const elements = [
    ...markdown.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'),
  ]
  const levels = elements.map((element) => Number(element.tagName[1]))
  const topLevel = Math.min(...levels)
  return elements.map((element, index) => ({
    element,
    name: element.textContent?.trim() ?? '',
    kind: `h${levels[index]}`,
    line: 0,
    depth: levels[index] - topLevel,
  }))
}

// scrollIntoView would scroll the page as well
const scrollToHeading = (heading: HTMLElement) => {
  const container = heading.closest('.markdown-body')
  container?.scrollBy({
    top:
      heading.getBoundingClientRect().top -
      container.getBoundingClientRect().top,
  })
}
