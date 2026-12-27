import { useQuery } from '@tanstack/react-query'
import { TakoContextProps, useTako } from '../components/Tako'

export const mostRecentRepoCommitQueryConfig = (tako: TakoContextProps) => ({
  queryKey: ['mostRecentRepoCommit', tako.repository],
  queryFn: () => tako.source.fetchLatestCommit(tako.repository),
})

export const useMostRecentRepoCommitQuery = (config = {}) => {
  const tako = useTako()
  return useQuery({ ...mostRecentRepoCommitQueryConfig(tako), ...config })
}
