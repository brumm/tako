import { queryOptions, useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'

export const refsQueryConfig = (tako: RepositorySource) =>
  queryOptions({
    queryKey: ['refs', tako.repository.owner, tako.repository.repo],
    queryFn: () => tako.source.fetchRefs(tako.repository),
  })

export const useRefsQuery = () => useQuery(refsQueryConfig(useTako()))
