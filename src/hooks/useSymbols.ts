import { useQuery } from '@tanstack/react-query'
import { useTako } from '../components/Tako'
import { fetchSymbols } from '../lib/symbols'

export const useSymbols = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({
    queryKey: ['symbols', tako.repository, path],
    queryFn: () => fetchSymbols(tako.repository, path),
    ...config,
  })
}
