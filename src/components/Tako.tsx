import { Octokit } from '@octokit/rest'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import clsx from 'clsx'
import { createContext, useContext, useMemo } from 'react'

import { queryClient } from '../queryClient'
import { useTakoStore } from '../store'
import { RepositoryInfo } from '../types'
import { CompareBar } from './CompareBar'
import { Contents } from './Contents'
import { LatestRepoCommit } from './LatestRepoCommit'
import { Preview } from './Preview'
import { TreeGrid } from './TreeGrid'

export type TakoSource = {
  repository: RepositoryInfo
  client: Octokit
}

export type TakoContextProps = TakoSource & {
  pageRepository: RepositoryInfo // differs from repository in submodules
}

const TakoContext = createContext<TakoContextProps>({} as TakoContextProps)

export const TakoProvider = ({
  repository,
  client: optionalClient,
  children,
}: {
  repository: RepositoryInfo
  client?: Octokit
  children: React.ReactNode
}) => {
  const tako = useTako()
  const client = optionalClient || tako.client
  const pageRepository = tako.pageRepository ?? repository

  const contextValue = useMemo(
    () => ({ repository, pageRepository, client }),
    [repository, pageRepository, client],
  )
  return (
    <TakoContext.Provider value={contextValue}>{children}</TakoContext.Provider>
  )
}

export const useTako = () => {
  const context = useContext(TakoContext)
  return context
}

export const Tako = ({ path = '' }: { path?: string }) => {
  const previewedFile = useTakoStore((state) => state.previewedFile)
  const hasPreviewedFile = !!previewedFile

  return (
    <>
      <QueryClientProvider client={queryClient}>
        <div className="overflow-hidden tako border rounded">
          <LatestRepoCommit />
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
