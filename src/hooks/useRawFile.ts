import { useQuery } from '@tanstack/react-query'
import invariant from 'tiny-invariant'
import { useTako } from '../components/Tako'
import { hasText } from '../lib/file-kind'
import { fetchRawFile } from '../lib/raw-file'
import { PreviewFile } from '../types'

export const useRawFile = (
  { file }: { file: PreviewFile | null },
  { enabled = true } = {},
) => {
  const tako = useTako()
  return useQuery({
    queryKey: ['file', file?.repository, file?.path, file?.sha],
    queryFn: () => {
      invariant(file)
      return fetchRawFile(tako.client, file)
    },
    enabled: enabled && !!file && hasText(file.path),
  })
}
