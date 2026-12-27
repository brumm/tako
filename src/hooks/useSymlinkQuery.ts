import { useQuery } from '@tanstack/react-query'
import { TakoSource, useTako } from '../components/Tako'
import { resolveSymlink } from '../lib/repo-tree'

export const symlinkQueryConfig = (tako: TakoSource, path: string) => ({
  queryKey: ['symlink', tako.repository, path],
  queryFn: () => resolveSymlink(tako.client, tako.repository, path),
})

export const useSymlinkQuery = (path: string, config = {}) => {
  const tako = useTako()
  return useQuery({ ...symlinkQueryConfig(tako, path), ...config })
}
