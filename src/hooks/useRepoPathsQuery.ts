import { queryOptions, useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'

export const repoPathsQueryConfig = (tako: RepositorySource, sha: string) =>
  queryOptions({
    queryKey: ['repoPaths', tako.repository, sha],
    queryFn: () => tako.source.fetchRepoPaths(tako.repository, sha),
    staleTime: Infinity,
  })

export const useRepoPathsQuery = (sha: string, config = {}) => {
  const tako = useTako()
  return useQuery({ ...repoPathsQueryConfig(tako, sha), ...config })
}
