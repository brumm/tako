import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { RepositorySource, useTako } from '../components/Tako'
import { getFileKind, hasText } from '../lib/file-kind'
import { canRenderMarkdown } from '../lib/markdown'
import { fetchPageHighlight, normalizeText } from '../lib/page-highlight'
import { blobUrl } from '../lib/repo-urls'
import type { PreviewFile, PreviewMode } from '../types'
import { queryClient } from '../queryClient'
import { rawFileQueryConfig, useRawFile } from './useRawFile'

type TakoSource = Pick<RepositorySource, 'source'>

export type Preview =
  | { kind: 'loading' }
  | { kind: 'unknown' }
  | { kind: 'too-large'; size: number }
  | { kind: 'empty' }
  | { kind: 'image'; src: string }
  | { kind: 'markdown'; html: string }
  | { kind: 'code'; text: string; html?: string }

const MAX_TEXT_SIZE = 5 * 1024 * 1024
const MAX_PREFETCH_SIZE = 1024 * 1024
// File pages are large, moving across rows shouldn't load all of them
const PREFETCH_HIGHLIGHT_DELAY = 50

const markdownQueryConfig = ({ source }: TakoSource, file: PreviewFile) =>
  queryOptions({
    queryKey: ['markdown', file.repository, file.path, file.sha],
    queryFn: () =>
      source.renderMarkdown(file.repository, file.path, () =>
        queryClient.fetchQuery(rawFileQueryConfig({ source }, file)),
      ),
  })

const canHighlight = (text?: string | null): text is string =>
  !!text && text.trim() !== '' && canRenderMarkdown(text)

const pageHighlightQueryConfig = ({ repository, path, sha }: PreviewFile) =>
  queryOptions({
    queryKey: ['pageHighlight', repository, path, sha],
    queryFn: () => fetchPageHighlight(repository, path),
    retry: false,
  })

const highlightQueryConfig = (
  { source }: TakoSource,
  { repository, path }: PreviewFile,
  text?: string | null,
) =>
  queryOptions({
    queryKey: [
      'highlightedFile',
      repository,
      path,
      canHighlight(text) ? text : null,
    ],
    queryFn: () => source.highlightCode!(repository, path, text!),
  })

// Everything the preview of a file is going to need
export const prefetchPreview = async (
  tako: TakoSource,
  file: PreviewFile,
  isStillWanted: () => boolean,
) => {
  if (!hasText(file.path) || (file.size ?? 0) > MAX_PREFETCH_SIZE) {
    return
  }
  const isMarkdown = getFileKind(file.path) === 'markdown'
  if (isMarkdown) {
    queryClient.prefetchQuery(markdownQueryConfig(tako, file))
  }
  queryClient.prefetchQuery(rawFileQueryConfig(tako, file))
  if (!isMarkdown) {
    await new Promise((resolve) =>
      setTimeout(resolve, PREFETCH_HIGHLIGHT_DELAY),
    )
    if (isStillWanted()) {
      queryClient.prefetchQuery(pageHighlightQueryConfig(file))
    }
  }
}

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

  const isAllowedSize = (file.size ?? 0) <= MAX_TEXT_SIZE

  const rawFileQuery = useRawFile(
    { file },
    { enabled: !isImage && isAllowedSize },
  )
  const text = rawFileQuery.data
  const size = file.size ?? text?.length ?? 0
  const isEmpty = text?.trim() === ''

  const markdownQuery = useQuery({
    ...markdownQueryConfig(tako, file),
    enabled: isMarkdown && isAllowedSize,
  })
  const isCode =
    !isImage && mode !== 'diff' && (!isMarkdown || markdownQuery.isError)
  const pageHighlightQuery = useQuery({
    ...pageHighlightQueryConfig(file),
    enabled: isCode && isAllowedSize && hasText(path),
  })
  const pageHighlight = pageHighlightQuery.data
  // The page may be of a newer commit than the text
  const pageHtml = useMemo(
    () =>
      text && pageHighlight?.text === normalizeText(text)
        ? pageHighlight.html
        : undefined,
    [pageHighlight, text],
  )
  const highlightQuery = useQuery({
    ...highlightQueryConfig(tako, file, text),
    enabled:
      !!tako.source.highlightCode &&
      isCode &&
      canHighlight(text) &&
      !pageHighlightQuery.isPending &&
      !pageHtml,
  })

  if (isImage) {
    return { kind: 'image', src: `${blobUrl(repository, path)}?raw=true` }
  }
  if (isMarkdown && markdownQuery.data) {
    return { kind: 'markdown', html: markdownQuery.data }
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
  if (isMarkdown && markdownQuery.isPending) {
    return { kind: 'loading' }
  }
  return { kind: 'code', text, html: pageHtml ?? highlightQuery.data }
}
