import clsx from 'clsx'
import { canDiff, useFileChange, usePreviewMode } from '../hooks/useComparison'
import { hasSourceMode } from '../lib/file-kind'
import { useTakoStore } from '../store'
import type { PreviewFile, PreviewMode } from '../types'

export const PreviewModeToggle = ({ file }: { file: PreviewFile }) => {
  const previewMode = usePreviewMode(file)
  const setPreviewMode = useTakoStore((state) => state.setPreviewMode)
  const { change } = useFileChange(file)

  const modes: Array<{ mode: PreviewMode; label: string }> = [
    ...(canDiff(change) ? [{ mode: 'diff' as const, label: 'Diff' }] : []),
    ...(hasSourceMode(file.path)
      ? [
          { mode: 'rendered' as const, label: 'Preview' },
          { mode: 'source' as const, label: 'Code' },
        ]
      : [{ mode: 'source' as const, label: 'Code' }]),
  ]
  if (modes.length === 1) {
    return null
  }

  return (
    <div className="BtnGroup flex-shrink-0 d-flex">
      {modes.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          className={clsx('btn btn-sm BtnGroup-item', {
            selected: previewMode === mode,
          })}
          aria-pressed={previewMode === mode}
          onClick={() => setPreviewMode(mode)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
