import type { RepositorySource } from '../components/Tako'
import { repoContentsQueryConfig } from '../hooks/useRepoContentsQuery'
import { queryClient } from '../queryClient'
import type { TreeEntry } from './repo-tree'

// Shown until the source has answered. Being outdated from the start makes
// every query for it fetch
export const seedContents = (
  tako: RepositorySource,
  path: string,
  entries: TreeEntry[],
) => {
  const { queryKey } = repoContentsQueryConfig(tako, path)
  if (!queryClient.getQueryData(queryKey)) {
    queryClient.setQueryData(queryKey, entries, { updatedAt: 0 })
  }
}
