import { useMemo, useState } from 'react'
import { useComparison } from '../hooks/useComparison'
import type { Comparison } from '../lib/compare'
import { openFile } from '../lib/open-file'
import { compareUrl } from '../lib/repo-urls'
import { useTakoStore } from '../store'
import { CHANGE_STATUSES, LineCounts } from './ChangeCell'
import { FuzzyPicker } from './FuzzyPicker'
import { FileIcon, XCircleIcon } from './icons'
import { useTako } from './Tako'
import { Tooltip } from './Tooltip'

export const CompareBar = () => {
  const base = useTakoStore((state) => state.compareBase)
  return base === null ? null : <ActiveCompareBar base={base} />
}

const ActiveCompareBar = ({ base }: { base: string }) => {
  const { repository } = useTako()
  const setCompareBase = useTakoStore((state) => state.setCompareBase)
  const isOnlyChangesVisible = useTakoStore(
    (state) => state.isOnlyChangesVisible,
  )
  const setOnlyChangesVisible = useTakoStore(
    (state) => state.setOnlyChangesVisible,
  )
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const { data: comparison, error, isLoading } = useComparison()

  return (
    <div
      className="d-flex flex-items-center flex-wrap gap-2 px-3 py-2 f6"
      style={{
        borderBottom: 'var(--borderWidth-thin) solid var(--borderColor-muted)',
      }}
    >
      <span role="status" className="min-width-0">
        {error ? (
          <span className="color-fg-danger">
            Could not compare with <b>{base}</b>: {getErrorMessage(error)}
          </span>
        ) : (
          <>
            {isLoading ? 'Comparing' : 'Changes'} since{' '}
            <a
              href={compareUrl(repository, base)}
              title="Open comparison on GitHub"
              className="text-bold Link--primary"
            >
              {base}
            </a>
            {isLoading && '…'}
          </>
        )}
      </span>
      {comparison && comparison.count === 0 && (
        <span className="color-fg-muted">No changes</span>
      )}
      {comparison && comparison.count > 0 && (
        <>
          <button
            type="button"
            className="btn-link"
            onClick={() => setIsPickerOpen(true)}
          >
            {comparison.count}
            {comparison.isTruncated && '+'}{' '}
            {comparison.count === 1 ? 'file' : 'files'}
          </button>
          <LineCounts {...comparison} />
          <label className="d-flex flex-items-center gap-1 text-normal">
            <input
              type="checkbox"
              checked={isOnlyChangesVisible}
              onChange={(event) => setOnlyChangesVisible(event.target.checked)}
            />
            Only changed files
          </label>
          {comparison.isTruncated && (
            <span className="color-fg-attention">
              GitHub only lists the first {comparison.count}, more files changed
            </span>
          )}
        </>
      )}
      <span className="flex-auto" />
      <Tooltip label="Stop comparing">
        <button
          type="button"
          className="btn-octicon"
          aria-label="Stop comparing"
          onClick={() => setCompareBase(null)}
        >
          <XCircleIcon />
        </button>
      </Tooltip>
      {isPickerOpen && comparison && (
        <ChangedFilePicker
          comparison={comparison}
          onClose={() => setIsPickerOpen(false)}
        />
      )}
    </div>
  )
}

const ChangedFilePicker = ({
  comparison: { files, baseRepository },
  onClose,
}: {
  comparison: Comparison
  onClose: () => void
}) => {
  const { repository } = useTako()
  const paths = useMemo(() => [...files.keys()], [files])

  return (
    <FuzzyPicker
      label="Changed files"
      placeholder="Find a changed file…"
      noun="files"
      isPath
      items={paths}
      isLoading={false}
      getIcon={() => <FileIcon />}
      getDetail={(path) => {
        const { letter, label, color } =
          CHANGE_STATUSES[files.get(path)!.status]
        return (
          <span className="text-mono text-bold" style={{ color }} title={label}>
            {letter}
          </span>
        )
      }}
      onChoose={(path) => {
        const { sha, status } = files.get(path)!
        openFile({
          path,
          sha,
          virtualPath: path,
          repository: status === 'removed' ? baseRepository : repository,
        })
      }}
      onClose={onClose}
    />
  )
}

const getErrorMessage = (error: Error & { status?: number }) => {
  switch (error.status) {
    case 401:
    case 403: {
      return 'GitHub requires a token for this or its rate limit is used up'
    }
    case 404: {
      return 'no such branch, tag or commit, or no common history'
    }
    default: {
      return error.message
    }
  }
}
