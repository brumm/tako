import { queryOptions, useQuery } from '@tanstack/react-query'
import { TakoSource, useTako } from '../components/Tako'
import { ChangedFile, fetchComparison } from '../lib/compare'
import { getFileKind } from '../lib/file-kind'
import { useTakoStore } from '../store'
import type { PreviewFile, PreviewMode } from '../types'

export const comparisonQueryConfig = (tako: TakoSource, base: string) =>
  queryOptions({
    queryKey: ['comparison', tako.repository, base],
    queryFn: () => fetchComparison(tako.client, tako.repository, base),
  })

// Always about the page's repository, also when used inside of a submodule
export const useComparison = () => {
  const { client, pageRepository } = useTako()
  const base = useTakoStore((state) => state.compareBase)
  return useQuery({
    ...comparisonQueryConfig({ client, repository: pageRepository }, base!),
    enabled: base !== null,
  })
}

export const useFileChange = ({ path, repository }: PreviewFile) => {
  const { pageRepository } = useTako()
  const { data: comparison, isLoading } = useComparison()
  const isComparable =
    repository === pageRepository || repository === comparison?.baseRepository

  return {
    change: isComparable ? comparison?.files.get(path) : undefined,
    isLoading,
  }
}

export const canDiff = (change?: ChangedFile): change is ChangedFile =>
  change !== undefined && getFileKind(change.path) !== 'image'

// Unchanged files have no diff to show
export const usePreviewMode = (file: PreviewFile): PreviewMode => {
  const previewMode = useTakoStore((state) => state.previewMode)
  const { change, isLoading } = useFileChange(file)
  return previewMode === 'diff' && !isLoading && !canDiff(change)
    ? 'rendered'
    : previewMode
}
