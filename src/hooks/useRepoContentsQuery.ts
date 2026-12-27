import { queryOptions, useQuery } from '@tanstack/react-query'
import { TakoSource, useTako } from '../components/Tako'
import { fetchTreeEntries } from '../lib/repo-tree'

export const repoContentsQueryConfig = (tako: TakoSource, path: string) =>
  queryOptions({
    queryKey: ['contents', tako.repository, path],
    queryFn: () => fetchTreeEntries(tako.client, tako.repository, path),
  })

export const useRepoContentsQuery = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({ ...repoContentsQueryConfig(tako, path), ...config })
}
