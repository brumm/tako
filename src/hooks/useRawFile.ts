import { queryOptions, useQuery } from '@tanstack/react-query'
import invariant from 'tiny-invariant'
import { RepositorySource, useTako } from '../components/Tako'
import { fetchCdnFile } from '../lib/cdn-file'
import { hasText } from '../lib/file-kind'
import type { LatestCommit } from '../lib/latest-commit'
import { queryClient } from '../queryClient'
import type { PreviewFile, RepositoryInfo } from '../types'

// Submodules and permalinks are at a commit already
const getCommitSha = (repository: RepositoryInfo) =>
  /^[0-9a-f]{40}$/.test(repository.ref)
    ? repository.ref
    : queryClient.getQueryData<LatestCommit>([
        'mostRecentRepoCommit',
        repository,
      ])?.sha

export const rawFileQueryConfig = (
  { source }: Pick<RepositorySource, 'source'>,
  file: PreviewFile | null,
) =>
  queryOptions({
    queryKey: ['file', file?.repository, file?.path, file?.sha],
    queryFn: async () => {
      invariant(file)
      const text = await fetchCdnFile(file, getCommitSha(file.repository))
      return text === undefined ? source.fetchRawFile(file) : text
    },
  })

export const useRawFile = (
  { file }: { file: PreviewFile | null },
  { enabled = true } = {},
) =>
  useQuery({
    ...rawFileQueryConfig(useTako(), file),
    enabled: enabled && !!file && hasText(file.path),
  })
