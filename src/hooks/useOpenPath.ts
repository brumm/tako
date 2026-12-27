import { useQueryClient } from '@tanstack/react-query'
import { useTako } from '../components/Tako'
import { openFile } from '../lib/open-file'
import { useTakoStore } from '../store'
import { repoContentsQueryConfig } from './useRepoContentsQuery'

// Opens a path that may be a file or a directory. Resolves to false when tako
// can't show it.
export const useOpenPath = () => {
  const tako = useTako()
  const queryClient = useQueryClient()

  // virtualPrefix is where the repository sits in the tree, e.g. "vendor/sub/"
  return async (path: string, virtualPrefix = '') => {
    const { revealPath, setExpanded } = useTakoStore.getState()
    const parentPath = path.split('/').slice(0, -1).join('/')
    const entries = await queryClient
      .fetchQuery(repoContentsQueryConfig(tako, parentPath))
      .catch(() => [])
    const entry = entries.find((entry) => entry.path === path)
    const virtualPath = virtualPrefix + path

    switch (entry?.kind) {
      case 'file': {
        openFile({
          path,
          sha: entry.sha,
          size: entry.size,
          repository: tako.repository,
          virtualPath,
        })
        return true
      }
      case 'dir': {
        revealPath(virtualPath)
        setExpanded(virtualPath, true)
        return true
      }
      default: {
        return false
      }
    }
  }
}
