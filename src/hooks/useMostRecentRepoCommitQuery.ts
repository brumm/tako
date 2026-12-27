import { useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'

export const mostRecentRepoCommitQueryConfig = (tako: RepositorySource) => ({
  queryKey: ['mostRecentRepoCommit', tako.repository],
  queryFn: () => tako.source.fetchLatestCommit(tako.repository),
})

export const useMostRecentRepoCommitQuery = (config = {}) => {
  const tako = useTako()
  return useQuery({ ...mostRecentRepoCommitQueryConfig(tako), ...config })
}
