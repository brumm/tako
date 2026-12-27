import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { refsQueryConfig, useRefsQuery } from '../hooks/useRefsQuery'
import { getBaseCandidates } from '../lib/refs'
import { useTakoStore } from '../store'
import { FuzzyPicker } from './FuzzyPicker'
import { GitCompareIcon } from './icons'
import { useTako } from './Tako'
import { Tooltip } from './Tooltip'

export const CompareButton = () => {
  const tako = useTako()
  const queryClient = useQueryClient()
  const [isOpen, setIsOpen] = useState(false)
  const isComparing = useTakoStore((state) => state.compareBase !== null)

  const prefetch = () => queryClient.prefetchQuery(refsQueryConfig(tako))

  return (
    <>
      <Tooltip label="Compare with a branch or tag">
        <button
          type="button"
          className="btn btn-sm d-flex flex-items-center gap-1 flex-shrink-0"
          aria-label="Compare"
          aria-pressed={isComparing}
          onPointerEnter={prefetch}
          onFocus={prefetch}
          onClick={() => setIsOpen(true)}
        >
          <GitCompareIcon />
          <span className="d-none d-md-block">Compare</span>
        </button>
      </Tooltip>
      {isOpen && <BasePicker onClose={() => setIsOpen(false)} />}
    </>
  )
}

const BasePicker = ({ onClose }: { onClose: () => void }) => {
  const { repository } = useTako()
  const setCompareBase = useTakoStore((state) => state.setCompareBase)
  const refsQuery = useRefsQuery()
  const refs = refsQuery.data

  const candidates = useMemo(
    () => (refs ? getBaseCandidates(refs, repository.ref) : []),
    [refs, repository.ref],
  )
  const branches = useMemo(() => new Set(refs?.branches), [refs])

  const getDetail = (ref: string) => {
    if (ref === refs?.defaultBranch) {
      return 'default branch'
    }
    return branches.has(ref) ? 'branch' : 'tag'
  }

  return (
    <FuzzyPicker
      label="Compare with"
      placeholder={`Compare ${repository.ref} with a branch, tag or commit…`}
      noun="refs"
      items={candidates}
      isLoading={refsQuery.isLoading}
      message={
        refsQuery.isError &&
        'Could not load branches and tags, type one to compare with it'
      }
      customDetail="use as typed"
      getIcon={() => <GitCompareIcon />}
      getDetail={getDetail}
      onChoose={setCompareBase}
      onClose={onClose}
    />
  )
}
