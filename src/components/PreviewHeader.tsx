import { truncateStyle } from '../lib/truncate-style'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { XCircleIcon } from './icons'
import { PreviewModeToggle } from './PreviewModeToggle'

export const PreviewHeader = ({ file }: { file: PreviewFile }) => {
  const onPreviewFile = useTakoStore((state) => state.onPreviewFile)

  return (
    <div className="d-flex flex-items-center gap-2 px-3 py-2 border-bottom flex-shrink-0">
      <div
        className="flex-auto min-width-0 text-mono f6"
        style={truncateStyle}
        title={file.path}
      >
        {file.path}
      </div>
      <PreviewModeToggle file={file} />
      <button
        type="button"
        className="btn-octicon"
        aria-label="Close preview"
        onClick={() => onPreviewFile(null)}
      >
        <XCircleIcon />
      </button>
    </div>
  )
}
