import { queryOptions, useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'

export const repoContentsQueryConfig = (tako: RepositorySource, path: string) =>
  queryOptions({
    queryKey: ['contents', tako.repository, path],
    queryFn: () => tako.source.fetchTreeEntries(tako.repository, path),
  })

export const useRepoContentsQuery = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({ ...repoContentsQueryConfig(tako, path), ...config })
}
