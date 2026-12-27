import { useQueryClient } from '@tanstack/react-query'

import { useHotkeys } from '../hooks/useHotkeys'
import {
  repoPathsQueryConfig,
  useRepoPathsQuery,
} from '../hooks/useRepoPathsQuery'
import { openFile } from '../lib/open-file'
import { useTakoStore } from '../store'
import { FuzzyPicker } from './FuzzyPicker'
import { FileIcon, SearchIcon } from './icons'
import { KeybindingHint } from './KeybindingHint'
import { useTako } from './Tako'

const NO_PATHS: string[] = []

export const Finder = ({ sha }: { sha?: string }) => {
  const tako = useTako()
  const queryClient = useQueryClient()
  const isOpen = useTakoStore((state) => state.isFinderOpen)
  const setFinderOpen = useTakoStore((state) => state.setFinderOpen)

  const prefetch = () =>
    sha && queryClient.prefetchQuery(repoPathsQueryConfig(tako, sha))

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
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onClick={() => setFinderOpen(true)}
      >
        <SearchIcon />
        <span className="d-none d-md-block">Find file</span>
        <KeybindingHint>F</KeybindingHint>
      </button>
      {isOpen && <FinderDialog sha={sha} />}
    </>
  )
}

const FinderDialog = ({ sha }: { sha?: string }) => {
  const { repository } = useTako()
  const setFinderOpen = useTakoStore((state) => state.setFinderOpen)
  const pathsQuery = useRepoPathsQuery(sha ?? '', { enabled: !!sha })

  return (
    <FuzzyPicker
      label="Find file"
      placeholder="Find a file…"
      noun="files"
      isPath
      items={pathsQuery.data?.paths ?? NO_PATHS}
      isLoading={pathsQuery.isPending}
      message={
        pathsQuery.isError
          ? 'Could not load the file list'
          : pathsQuery.data?.isTruncated &&
            'This repository is too large, some files are missing'
      }
      getIcon={() => <FileIcon />}
      onChoose={(path) => openFile({ path, virtualPath: path, repository })}
      onClose={() => setFinderOpen(false)}
    />
  )
}
