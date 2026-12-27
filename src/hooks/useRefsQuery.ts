import { queryOptions, useQuery } from '@tanstack/react-query'
import { TakoSource, useTako } from '../components/Tako'
import { fetchRefs } from '../lib/refs'

export const refsQueryConfig = (tako: TakoSource) =>
  queryOptions({
    queryKey: ['refs', tako.repository.owner, tako.repository.repo],
    queryFn: () => fetchRefs(tako.client, tako.repository),
  })

export const useRefsQuery = () => useQuery(refsQueryConfig(useTako()))
