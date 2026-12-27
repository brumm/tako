import { useQuery } from '@tanstack/react-query'
import { useTako } from '../components/Tako'
import { getFileKind } from '../lib/file-kind'
import { canRenderMarkdown } from '../lib/markdown'
import { blobUrl } from '../lib/repo-urls'
import type { PreviewFile, PreviewMode } from '../types'
import { useRawFile } from './useRawFile'

export type Preview =
  | { kind: 'loading' }
  | { kind: 'unknown' }
  | { kind: 'too-large'; size: number }
  | { kind: 'empty' }
  | { kind: 'image'; src: string }
  | { kind: 'markdown'; html: string }
  | { kind: 'code'; text: string; html?: string }

const MAX_TEXT_SIZE = 5 * 1024 * 1024

export const usePreview = (
  file: PreviewFile,
  mode: PreviewMode = 'rendered',
): Preview => {
  const tako = useTako()
  const { repository, path } = file
  const fileKind = getFileKind(path)
  const isImage =
    fileKind === 'image' || (fileKind === 'svg' && mode === 'rendered')
  const isMarkdown = fileKind === 'markdown' && mode === 'rendered'

  const rawFileQuery = useRawFile(
    { file },
    { enabled: !isImage && (file.size ?? 0) <= MAX_TEXT_SIZE },
  )
  const text = rawFileQuery.data
  const size = file.size ?? text?.length ?? 0
  const isEmpty = text?.trim() === ''
  const canHighlight = !!text && !isEmpty && canRenderMarkdown(text)

  const highlightQuery = useQuery({
    queryKey: [
      'highlightedFile',
      repository,
      path,
      isMarkdown,
      canHighlight ? text : null,
    ],
    queryFn: () =>
      isMarkdown
        ? tako.source.renderMarkdown(repository, path, text!)
        : tako.source.highlightCode(repository, path, text!),
    enabled: canHighlight && !isImage && mode !== 'diff',
  })

  if (isImage) {
    return { kind: 'image', src: `${blobUrl(repository, path)}?raw=true` }
  }
  if (fileKind === 'binary' || text === null || rawFileQuery.isError) {
    return { kind: 'unknown' }
  }
  if (size > MAX_TEXT_SIZE) {
    return { kind: 'too-large', size }
  }
  if (text === undefined) {
    return { kind: 'loading' }
  }
  if (isEmpty) {
    return { kind: 'empty' }
  }
  if (isMarkdown && canHighlight && !highlightQuery.isError) {
    return highlightQuery.data
      ? { kind: 'markdown', html: highlightQuery.data }
      : { kind: 'loading' }
  }
  return { kind: 'code', text, html: highlightQuery.data ?? undefined }
}
