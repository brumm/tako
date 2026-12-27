import { canDiff, useFileChange, usePreviewMode } from '../hooks/useComparison'
import type { Preview } from '../hooks/usePreview'
import { hasSourceMode, hasText } from '../lib/file-kind'
import { useTakoStore } from '../store'
import type { PreviewFile, PreviewMode } from '../types'
import { SegmentedControl } from './SegmentedControl'

type Segment = PreviewMode | 'blame'

const LABELS: Record<Segment, string> = {
  diff: 'Diff',
  rendered: 'Preview',
  source: 'Code',
  blame: 'Blame',
}

export const PreviewModeToggle = ({
  file,
  previewKind,
}: {
  file: PreviewFile
  previewKind: Preview['kind']
}) => {
  const previewMode = usePreviewMode(file)
  const setPreviewMode = useTakoStore((state) => state.setPreviewMode)
  const isBlameVisible = useTakoStore((state) => state.isBlameVisible)
  const setBlameVisible = useTakoStore((state) => state.setBlameVisible)
  const { change } = useFileChange(file)

  const canBlame =
    hasText(file.path) &&
    !['unknown', 'too-large', 'empty'].includes(previewKind)
  const segments: Segment[] = []
  if (canDiff(change)) {
    segments.push('diff')
  }
  if (hasSourceMode(file.path)) {
    segments.push('rendered')
  }
  segments.push('source')
  if (canBlame) {
    segments.push('blame')
  }
  if (segments.length === 1) {
    return null
  }

  // Files without a rendered version, or where rendering failed, show code
  const isCode =
    previewMode === 'source' ||
    (previewMode === 'rendered' &&
      (!hasSourceMode(file.path) || previewKind === 'code'))
  const value = !isCode
    ? previewMode
    : isBlameVisible && canBlame
      ? 'blame'
      : 'source'

  return (
    <SegmentedControl
      label="Preview mode"
      segments={segments.map((value) => ({ value, label: LABELS[value] }))}
      value={value}
      onChange={(segment) => {
        if (segment === 'source' || segment === 'blame') {
          setBlameVisible(segment === 'blame')
          setPreviewMode('source')
        } else {
          setPreviewMode(segment)
        }
      }}
    />
  )
}
