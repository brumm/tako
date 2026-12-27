import { queryOptions, useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'
import { getListedEntries, RepoPaths } from '../lib/repo-paths'
import type { TreeEntry } from '../lib/repo-tree'
import { queryClient } from '../queryClient'

export const repoContentsQueryConfig = (tako: RepositorySource, path: string) =>
  queryOptions({
    queryKey: ['contents', tako.repository, path],
    queryFn: () => tako.source.fetchTreeEntries(tako.repository, path),
  })

// What is known about a directory without waiting for it
export const peekContents = (
  { repository }: RepositorySource,
  path: string,
) => {
  const contents = queryClient.getQueryData<TreeEntry[]>([
    'contents',
    repository,
    path,
  ])
  const [, list] =
    queryClient
      .getQueriesData<RepoPaths>({ queryKey: ['repoPaths', repository] })
      .find(([, list]) => list) ?? []
  return contents ?? (list && getListedEntries(list.paths, path))
}

export const useRepoContentsQuery = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({
    ...repoContentsQueryConfig(tako, path),
    placeholderData: () => peekContents(tako, path),
    ...config,
  })
}
