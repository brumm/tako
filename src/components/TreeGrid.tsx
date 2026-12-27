import { ReactNode, useRef } from 'react'
import { useHotkeys } from '../hooks/useHotkeys'
import { useTakoStore } from '../store'

export const TreeGrid = ({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) => {
  const gridRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef({ x: 0, y: 0 })
  const hasCursor = useTakoStore((state) => state.hoveredFile !== null)
  const isFinderOpen = useTakoStore((state) => state.isFinderOpen)

  const getRows = () => {
    const rows = [
      ...gridRef.current!.querySelectorAll<HTMLElement>('[data-virtual-path]'),
    ]
    const virtualPath = useTakoStore.getState().hoveredFile?.virtualPath
    const index = rows.findIndex(
      (row) => row.dataset.virtualPath === virtualPath,
    )
    return { rows, index, cursor: rows[index] as HTMLElement | undefined }
  }

  const focusRow = (row?: HTMLElement) => {
    if (row) {
      // Scrolling moves rows under a resting pointer, which would steal the cursor
      useTakoStore.setState({ isKeyboardCursor: true })
      row.focus({ preventScroll: true })
      row.scrollIntoView({ block: 'nearest' })
    }
  }

  const moveBy = (offset: number) => {
    const { rows, index } = getRows()
    const nextIndex = index === -1 ? 0 : index + offset
    focusRow(rows[Math.min(Math.max(nextIndex, 0), rows.length - 1)])
  }

  const expandOrOpen = () => {
    const { cursor } = getRows()
    const { previewedFile } = useTakoStore.getState()
    if (cursor?.getAttribute('aria-expanded') === 'true') {
      moveBy(1)
    } else if (cursor?.dataset.virtualPath !== previewedFile?.virtualPath) {
      // clicking the previewed file would close it
      cursor?.click()
    }
  }

  const collapseOrLeave = () => {
    const { rows, index, cursor } = getRows()
    if (cursor?.getAttribute('aria-expanded') === 'true') {
      cursor.click()
    } else if (cursor) {
      focusRow(
        rows
          .slice(0, index)
          .findLast((row) => getLevel(row) < getLevel(cursor)),
      )
    }
  }

  const hasFocus = () => gridRef.current!.contains(document.activeElement)
  const whenFocused = (action: () => void) => (event: KeyboardEvent) => {
    if (hasFocus()) {
      event.preventDefault()
      action()
    }
  }
  // Only letters, arrow keys must keep scrolling the page while the pointer
  // merely rests on the tree
  const whenHovered = (action: () => void) => (event: KeyboardEvent) => {
    if (hasFocus() || gridRef.current!.matches(':hover')) {
      event.preventDefault()
      action()
    }
  }

  useHotkeys(
    {
      ArrowDown: whenFocused(() => moveBy(1)),
      ArrowUp: whenFocused(() => moveBy(-1)),
      ArrowRight: whenFocused(expandOrOpen),
      ArrowLeft: whenFocused(collapseOrLeave),
      Home: whenFocused(() => focusRow(getRows().rows.at(0))),
      End: whenFocused(() => focusRow(getRows().rows.at(-1))),
      j: whenHovered(() => moveBy(1)),
      k: whenHovered(() => moveBy(-1)),
      l: whenFocused(expandOrOpen),
      h: whenFocused(collapseOrLeave),
      Enter: (event) => {
        const target = event.target as HTMLElement
        const isCommitLink =
          target.closest('a') && !target.closest('[role=rowheader]')
        if (hasFocus() && !isCommitLink) {
          event.preventDefault()
          getRows().cursor?.click()
        }
      },
      Escape: (event) => {
        const { activeElement } = document
        const { previewedFile, onPreviewFile } = useTakoStore.getState()
        if (
          previewedFile &&
          !document.querySelector(':popover-open:not([data-tooltip])') &&
          (activeElement === document.body || activeElement?.closest('.tako'))
        ) {
          event.preventDefault()
          onPreviewFile(null)
        }
      },
    },
    { enabled: !isFinderOpen },
  )

  return (
    <div
      ref={gridRef}
      role="treegrid"
      aria-label="Files"
      tabIndex={hasCursor ? -1 : 0}
      className={className}
      onFocus={(event) => {
        if (event.target === event.currentTarget && !hasCursor) {
          focusRow(getRows().rows.at(0))
        }
      }}
      onWheel={() => useTakoStore.setState({ isKeyboardCursor: false })}
      onPointerMoveCapture={({ clientX: x, clientY: y }) => {
        if (pointerRef.current.x !== x || pointerRef.current.y !== y) {
          pointerRef.current = { x, y }
          useTakoStore.setState({ isKeyboardCursor: false })
        }
      }}
    >
      {children}
    </div>
  )
}

const getLevel = (row: HTMLElement) => Number(row.getAttribute('aria-level'))
