import { queryOptions, useQuery } from '@tanstack/react-query'
import { TakoContextProps, useTako } from '../components/Tako'
import { fetchRepoPaths } from '../lib/repo-paths'

export const repoPathsQueryConfig = (tako: TakoContextProps, sha: string) =>
  queryOptions({
    queryKey: ['repoPaths', tako.repository, sha],
    queryFn: () => fetchRepoPaths(tako.client, tako.repository, sha),
    staleTime: Infinity,
  })

export const useRepoPathsQuery = (sha: string, config = {}) => {
  const tako = useTako()
  return useQuery({ ...repoPathsQueryConfig(tako, sha), ...config })
}
