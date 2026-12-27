import { useQuery } from '@tanstack/react-query'
import { RepositorySource, useTako } from '../components/Tako'

export const symlinkQueryConfig = (tako: RepositorySource, path: string) => ({
  queryKey: ['symlink', tako.repository, path],
  queryFn: () => tako.source.resolveSymlink(tako.repository, path),
})

export const useSymlinkQuery = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({ ...symlinkQueryConfig(tako, path), ...config })
}
