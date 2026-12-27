import { hasSourceMode } from '../lib/file-kind'
import { useTakoStore } from '../store'
import type { PreviewFile, PreviewMode } from '../types'

const MODES: Array<{ mode: PreviewMode; label: string }> = [
  { mode: 'rendered', label: 'Preview' },
  { mode: 'source', label: 'Code' },
]

export const PreviewModeToggle = ({ file }: { file: PreviewFile }) => {
  const previewMode = useTakoStore((state) => state.previewMode)
  const setPreviewMode = useTakoStore((state) => state.setPreviewMode)

  if (!hasSourceMode(file.path)) {
    return null
  }

  return (
    <div className="BtnGroup flex-shrink-0 d-flex">
      {MODES.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          className="btn btn-sm BtnGroup-item"
          aria-pressed={previewMode === mode}
          onClick={() => setPreviewMode(mode)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
