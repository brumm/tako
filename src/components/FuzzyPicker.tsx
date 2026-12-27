import clsx from 'clsx'
import {
  KeyboardEvent,
  ReactNode,
  useDeferredValue,
  useMemo,
  useState,
} from 'react'

import { createCandidates, FuzzyMatch, fuzzyMatch } from '../lib/fuzzy-match'
import { truncateStyle } from '../lib/truncate-style'
import { LoadingSpinnerIcon, SearchIcon } from './icons'

const MAX_RESULTS = 50

const showDialog = (dialog: HTMLDialogElement) => {
  dialog.showModal()
  // closing before removal hands focus back to where it was
  return () => dialog.close()
}

// Modal dialog for choosing one of many strings
export const FuzzyPicker = ({
  label,
  placeholder,
  noun,
  items,
  isLoading,
  message,
  isPath = false,
  customDetail,
  getIcon,
  getDetail,
  onChoose,
  onClose,
}: {
  label: string
  placeholder: string
  noun: string
  items: string[]
  isLoading: boolean
  message?: string | false
  isPath?: boolean // shows the file name before its directory
  customDetail?: string // allows choosing what was typed and describes it
  getIcon: (item: string) => ReactNode
  getDetail?: (item: string) => ReactNode
  onChoose: (item: string) => void
  onClose: () => void
}) => {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const deferredQuery = useDeferredValue(query)

  const candidates = useMemo(() => createCandidates(items), [items])
  const getMatches = (query: string) => {
    const { matches, total } = fuzzyMatch(candidates, query, MAX_RESULTS)
    const custom = query.trim()
    const isCustom =
      customDetail && custom && !matches.some(({ path }) => path === custom)
    return {
      matches: isCustom
        ? [...matches, { path: custom, score: 0, positions: [] }]
        : matches,
      total,
      customIndex: isCustom ? matches.length : -1,
    }
  }
  const { matches, total, customIndex } = useMemo(
    () => getMatches(deferredQuery),
    [candidates, deferredQuery],
  )

  const choose = (match?: FuzzyMatch) => {
    if (match) {
      onClose()
      onChoose(match.path)
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    // keep github's own shortcuts from firing
    event.stopPropagation()

    if (event.nativeEvent.isComposing) {
      return
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        if (matches.length > 0) {
          const offset = event.key === 'ArrowDown' ? 1 : -1
          setActiveIndex(
            (activeIndex + offset + matches.length) % matches.length,
          )
        }
        break
      }
      case 'Enter': {
        event.preventDefault()
        // the rendered matches can lag behind what was typed
        const latest =
          query === deferredQuery ? matches : getMatches(query).matches
        choose(latest[activeIndex])
        break
      }
      case 'Escape': {
        event.preventDefault()
        onClose()
        break
      }
    }
  }

  return (
    <dialog
      ref={showDialog}
      aria-label={label}
      onKeyDown={onKeyDown}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
      className="border rounded-2 p-0 color-fg-default color-shadow-large"
      style={{
        background: 'var(--overlay-bgColor, var(--bgColor-default))',
        margin: '10vh auto auto',
        width: 'min(640px, 90vw)',
        overflow: 'hidden',
      }}
    >
      <div className="d-flex flex-items-center gap-2 px-3 py-2 border-bottom">
        <span className="d-flex color-fg-muted">
          {isLoading ? <LoadingSpinnerIcon /> : <SearchIcon />}
        </span>
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={matches.length > 0}
          aria-controls="tako-picker-results"
          aria-activedescendant={
            matches[activeIndex] ? getOptionId(activeIndex) : undefined
          }
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          className="flex-auto min-width-0 color-fg-default"
          style={{ background: 'none', border: 0, outline: 'none' }}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(0)
          }}
        />
        {!isLoading && (
          <span className="color-fg-muted f6 no-wrap">
            {total.toLocaleString()} {noun}
          </span>
        )}
      </div>

      <div
        id="tako-picker-results"
        role="listbox"
        aria-label={noun}
        className="overflow-y-auto p-2"
        style={{ maxHeight: '60vh' }}
      >
        {matches.map((match, index) => (
          <Result
            key={match.path}
            match={match}
            index={index}
            isActive={index === activeIndex}
            isPath={isPath}
            icon={getIcon(match.path)}
            detail={
              index === customIndex ? customDetail : getDetail?.(match.path)
            }
            onHover={() => setActiveIndex(index)}
            onChoose={() => choose(match)}
          />
        ))}
      </div>

      <div role="status">
        {(message || (!isLoading && matches.length === 0)) && (
          <div className="px-3 pb-3 color-fg-muted f6">
            {message || `No matching ${noun}`}
          </div>
        )}
      </div>
    </dialog>
  )
}

const getOptionId = (index: number) => `tako-picker-result-${index}`

const scrollIntoView = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: 'nearest' })

const Result = ({
  match: { path, positions },
  index,
  isActive,
  isPath,
  icon,
  detail,
  onHover,
  onChoose,
}: {
  match: FuzzyMatch
  index: number
  isActive: boolean
  isPath: boolean
  icon: ReactNode
  detail: ReactNode
  onHover: () => void
  onChoose: () => void
}) => {
  const basenameStart = isPath ? path.lastIndexOf('/') + 1 : 0

  return (
    <div
      ref={isActive ? scrollIntoView : null}
      id={getOptionId(index)}
      role="option"
      aria-selected={isActive}
      aria-label={path}
      title={path}
      className={clsx(
        'd-flex flex-items-center gap-2 px-2 py-1 rounded-2 cursor-pointer',
        { 'color-bg-subtle': isActive },
      )}
      // pointermove, so results scrolling under a resting cursor don't activate
      onPointerMove={() => {
        if (!isActive) {
          onHover()
        }
      }}
      onClick={onChoose}
    >
      <span className="d-flex flex-shrink-0">{icon}</span>
      <span
        className={isPath ? 'flex-shrink-0' : 'min-width-0'}
        style={{ maxWidth: '100%', ...(!isPath && truncateStyle) }}
      >
        <Highlight text={path} positions={positions} start={basenameStart} />
      </span>
      <span
        className="flex-auto min-width-0 color-fg-muted f6"
        style={truncateStyle}
      >
        <Highlight
          text={path}
          positions={positions}
          end={Math.max(basenameStart - 1, 0)}
        />
      </span>
      {detail && <span className="color-fg-muted f6 no-wrap">{detail}</span>}
    </div>
  )
}

const Highlight = ({
  text,
  positions,
  start = 0,
  end = text.length,
}: {
  text: string
  positions: number[]
  start?: number
  end?: number
}) => {
  const matched = new Set(positions)
  const chunks: Array<{ start: number; text: string; isMatch: boolean }> = []
  for (let index = start; index < end; index++) {
    const isMatch = matched.has(index)
    const last = chunks.at(-1)
    if (last?.isMatch === isMatch) {
      last.text += text[index]
    } else {
      chunks.push({ start: index, text: text[index], isMatch })
    }
  }

  return chunks.map((chunk) =>
    chunk.isMatch ? (
      <b key={chunk.start} className="color-fg-accent">
        {chunk.text}
      </b>
    ) : (
      <span key={chunk.start}>{chunk.text}</span>
    ),
  )
}
