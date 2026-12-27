import { useQuery } from '@tanstack/react-query'
import { useTako } from '../components/Tako'

export const useBlame = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({
    queryKey: ['blame', tako.repository, path],
    queryFn: () => tako.source.fetchBlame(tako.repository, path),
    ...config,
  })
}
