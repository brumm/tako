import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import clsx from 'clsx'
import { createContext, useContext, useMemo } from 'react'

import { queryClient } from '../queryClient'
import type { Source } from '../lib/source'
import { useTakoStore } from '../store'
import { RepositoryInfo } from '../types'
import { CompareBar } from './CompareBar'
import { Contents } from './Contents'
import { LatestRepoCommit } from './LatestRepoCommit'
import { Preview } from './Preview'
import { TreeGrid } from './TreeGrid'

export type RepositorySource = {
  repository: RepositoryInfo
  source: Source
}

export type TakoContextProps = RepositorySource & {
  pageRepository: RepositoryInfo // differs from repository in submodules
}

const TakoContext = createContext<TakoContextProps>({} as TakoContextProps)

export const TakoProvider = ({
  repository,
  source: optionalSource,
  children,
}: {
  repository: RepositoryInfo
  source?: Source
  children: React.ReactNode
}) => {
  const tako = useTako()
  const source = optionalSource || tako.source
  const pageRepository = tako.pageRepository ?? repository

  const contextValue = useMemo(
    () => ({ repository, pageRepository, source }),
    [repository, pageRepository, source],
  )
  return (
    <TakoContext.Provider value={contextValue}>{children}</TakoContext.Provider>
  )
}

export const useTako = () => {
  const context = useContext(TakoContext)
  return context
}

export const Tako = ({
  path = '',
  commitCount,
}: {
  path?: string
  commitCount?: string // known before the latest commit is
}) => {
  const previewedFile = useTakoStore((state) => state.previewedFile)
  const hasPreviewedFile = !!previewedFile

  return (
    <>
      <QueryClientProvider client={queryClient}>
        <div className="overflow-hidden tako border rounded">
          <LatestRepoCommit commitCount={commitCount} />
          <CompareBar />

          <div
            className="d-flex position-relative"
            style={{ maxHeight: '80vh' }}
          >
            <TreeGrid
              className={clsx('min-width-0 d-md-block overflow-y-auto', {
                'flex-auto': !hasPreviewedFile,
                'flex-shrink-0': hasPreviewedFile,
              })}
            >
              <Contents path={path} virtualPath={path} />
            </TreeGrid>

            {hasPreviewedFile && (
              <Preview
                key={`${previewedFile.repository.repo}/${previewedFile.virtualPath}`}
              />
            )}
          </div>

          <ReactQueryDevtools />
        </div>
      </QueryClientProvider>
    </>
  )
}
