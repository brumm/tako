import { queryOptions, useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'
import { fetchTreeCommitInfo } from '../lib/tree-commit-info'

export const treeCommitInfoQueryConfig = (
  { repository }: Pick<RepositorySource, 'repository'>,
  path: string,
) =>
  queryOptions({
    queryKey: ['treeCommitInfo', repository, path],
    queryFn: () => fetchTreeCommitInfo(repository, path),
  })

export const useTreeCommitInfo = (path: string, config = {}) =>
  useQuery({ ...treeCommitInfoQueryConfig(useTako(), path), ...config })
