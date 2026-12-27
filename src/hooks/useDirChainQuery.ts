import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTako } from '../components/Tako'
import { peekContents, repoContentsQueryConfig } from './useRepoContentsQuery'

export const useDirChainQuery = (path: string, config = {}) => {
  const tako = useTako()
  const queryClient = useQueryClient()

  return useQuery({
    queryKey: ['dir-chain', tako.repository, path],
    queryFn: async () => {
      const chain: string[] = []
      let currentPath = path

      // Recursively fetch until non-single-child
      while (true) {
        const contents = await queryClient.fetchQuery(
          repoContentsQueryConfig(tako, currentPath),
        )

        // Stop if: empty, multiple children, or single non-dir child
        if (contents.length !== 1 || contents[0].kind !== 'dir') {
          break
        }

        // Continue chain
        chain.push(contents[0].name)
        currentPath = contents[0].path
      }

      // Fetch final level's contents
      const leafContents = await queryClient.fetchQuery(
        repoContentsQueryConfig(tako, currentPath),
      )

      return { chain, leafPath: currentPath, leafContents }
    },
    placeholderData: () => {
      const chain: string[] = []
      let leafPath = path
      let leafContents = peekContents(tako, leafPath)
      while (leafContents?.length === 1 && leafContents[0].kind === 'dir') {
        chain.push(leafContents[0].name)
        leafPath = leafContents[0].path
        leafContents = peekContents(tako, leafPath)
      }
      return leafContents && { chain, leafPath, leafContents }
    },
    ...config,
  })
}
