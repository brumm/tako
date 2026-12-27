import { formatBytes } from '../lib/format-bytes'
import type { FileMetadata } from '../lib/repo-tree'
import { useTakoStore } from '../store'
import { useTako } from './Tako'

// Rendered for directories too, so that the columns before it line up
export const FileMetadataCell = ({
  size,
  lineCount,
  language,
}: FileMetadata) => {
  const { source } = useTako()
  const hasPreviewedFile = useTakoStore((state) => state.previewedFile !== null)

  if (hasPreviewedFile || !source.hasFileMetadata) {
    return null
  }

  const title = [
    language?.name,
    lineCount !== undefined &&
      `${lineCount.toLocaleString('en')} ${lineCount === 1 ? 'line' : 'lines'}`,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <div
      role="gridcell"
      className="d-none d-lg-flex flex-items-center flex-justify-end flex-shrink-0 gap-2 ml-3 f6 color-fg-muted no-wrap"
      style={{ width: 72 }}
      title={title || undefined}
    >
      {size !== undefined && formatBytes(size)}
      <span
        className="circle flex-shrink-0"
        style={{
          width: 8,
          height: 8,
          backgroundColor: language?.color ?? undefined,
        }}
      />
    </div>
  )
}
