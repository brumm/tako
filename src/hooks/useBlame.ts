import { useQuery } from '@tanstack/react-query'
import { useTako } from '../components/Tako'
import { fetchBlame } from '../lib/blame'

export const useBlame = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({
    queryKey: ['blame', tako.repository, path],
    queryFn: () => fetchBlame(tako.client, tako.repository, path),
    ...config,
  })
}
