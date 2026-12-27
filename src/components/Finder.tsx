import { useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { KeyboardEvent, useDeferredValue, useMemo, useState } from 'react'

import { useHotkeys } from '../hooks/useHotkeys'
import {
  repoPathsQueryConfig,
  useRepoPathsQuery,
} from '../hooks/useRepoPathsQuery'
import { createCandidates, FuzzyMatch, fuzzyMatch } from '../lib/fuzzy-match'
import { openFile } from '../lib/open-file'
import { truncateStyle } from '../lib/truncate-style'
import { useTakoStore } from '../store'
import { FileIcon, LoadingSpinnerIcon, SearchIcon } from './icons'
import { useTako } from './Tako'

const MAX_RESULTS = 50

export const Finder = ({ sha }: { sha: string }) => {
  const tako = useTako()
  const queryClient = useQueryClient()
  const isOpen = useTakoStore((state) => state.isFinderOpen)
  const setFinderOpen = useTakoStore((state) => state.setFinderOpen)

  const prefetch = () =>
    queryClient.prefetchQuery(repoPathsQueryConfig(tako, sha))

  useHotkeys(
    {
      f: (event) => {
        // keeps the "f" out of the input that is about to be focused
        event.preventDefault()
        setFinderOpen(true)
      },
    },
    { enabled: !isOpen },
  )

  return (
    <>
      <button
        type="button"
        className="btn btn-sm d-flex flex-items-center gap-1 flex-shrink-0"
        aria-label="Find file"
        aria-keyshortcuts="f"
        title="Find file (f)"
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onClick={() => setFinderOpen(true)}
      >
        <SearchIcon />
        <span className="d-none d-md-block">Find file</span>
      </button>
      {isOpen && <FinderDialog sha={sha} />}
    </>
  )
}

const showDialog = (dialog: HTMLDialogElement) => {
  dialog.showModal()
  // closing before removal hands focus back to where it was
  return () => dialog.close()
}

const FinderDialog = ({ sha }: { sha: string }) => {
  const { repository } = useTako()
  const setFinderOpen = useTakoStore((state) => state.setFinderOpen)
  const pathsQuery = useRepoPathsQuery(sha)

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const deferredQuery = useDeferredValue(query)

  const candidates = useMemo(
    () => createCandidates(pathsQuery.data?.paths ?? []),
    [pathsQuery.data],
  )
  const { matches, total } = useMemo(
    () => fuzzyMatch(candidates, deferredQuery, MAX_RESULTS),
    [candidates, deferredQuery],
  )

  const close = () => setFinderOpen(false)

  const choose = (match?: FuzzyMatch) => {
    if (match) {
      close()
      openFile({ path: match.path, virtualPath: match.path, repository })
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
          query === deferredQuery
            ? matches
            : fuzzyMatch(candidates, query, MAX_RESULTS).matches
        choose(latest[activeIndex])
        break
      }
      case 'Escape': {
        event.preventDefault()
        close()
        break
      }
    }
  }

  return (
    <dialog
      ref={showDialog}
      aria-label="Find file"
      onKeyDown={onKeyDown}
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close()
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
          {pathsQuery.isLoading ? <LoadingSpinnerIcon /> : <SearchIcon />}
        </span>
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Find file"
          aria-autocomplete="list"
          aria-expanded={matches.length > 0}
          aria-controls="tako-finder-results"
          aria-activedescendant={
            matches[activeIndex] ? getOptionId(activeIndex) : undefined
          }
          autoComplete="off"
          spellCheck={false}
          placeholder="Find a file…"
          className="flex-auto min-width-0 color-fg-default"
          style={{ background: 'none', border: 0, outline: 'none' }}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(0)
          }}
        />
        {pathsQuery.data && (
          <span className="color-fg-muted f6 no-wrap">
            {total.toLocaleString()} files
          </span>
        )}
      </div>

      <div
        id="tako-finder-results"
        role="listbox"
        aria-label="Files"
        className="overflow-y-auto p-2"
        style={{ maxHeight: '60vh' }}
      >
        {matches.map((match, index) => (
          <Result
            key={match.path}
            match={match}
            index={index}
            isActive={index === activeIndex}
            onHover={() => setActiveIndex(index)}
            onChoose={() => choose(match)}
          />
        ))}
      </div>

      <Status
        message={
          pathsQuery.isError
            ? 'Could not load the file list'
            : pathsQuery.data && matches.length === 0
              ? 'No matching files'
              : pathsQuery.data?.isTruncated
                ? 'This repository is too large, some files are missing'
                : null
        }
      />
    </dialog>
  )
}

const Status = ({ message }: { message: string | null }) => (
  <div role="status">
    {message && <div className="px-3 pb-3 color-fg-muted f6">{message}</div>}
  </div>
)

const getOptionId = (index: number) => `tako-finder-result-${index}`

const scrollIntoView = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: 'nearest' })

const Result = ({
  match: { path, positions },
  index,
  isActive,
  onHover,
  onChoose,
}: {
  match: FuzzyMatch
  index: number
  isActive: boolean
  onHover: () => void
  onChoose: () => void
}) => {
  const basenameStart = path.lastIndexOf('/') + 1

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
      <span className="d-flex flex-shrink-0">
        <FileIcon />
      </span>
      <span className="flex-shrink-0" style={{ maxWidth: '100%' }}>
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
