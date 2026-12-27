import { usePreviewMode } from '../hooks/useComparison'
import { usePreview } from '../hooks/usePreview'
import { formatBytes } from '../lib/format-bytes'
import { rawUrl } from '../lib/repo-urls'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { CodePreview } from './CodePreview'
import { DiffPreview } from './DiffPreview'
import { LargeFileIcon } from './icons'
import { MarkdownPreview } from './MarkdownPreview'
import { PreviewHeader } from './PreviewHeader'
import { TakoProvider } from './Tako'

// Files in submodules belong to a different repository than the page
export const Preview = () => {
  const previewedFile = useTakoStore((state) => state.previewedFile)!

  return (
    <TakoProvider repository={previewedFile.repository}>
      <div className="d-flex flex-column flex-auto min-width-0 border-left">
        <PreviewHeader file={previewedFile} />
        <div className="d-flex flex-auto min-width-0" style={{ minHeight: 0 }}>
          <PreviewContent file={previewedFile} />
        </div>
      </div>
    </TakoProvider>
  )
}

const PreviewContent = ({ file }: { file: PreviewFile }) => {
  const previewMode = usePreviewMode(file)
  const preview = usePreview(file, previewMode)

  if (previewMode === 'diff') {
    return <DiffPreview file={file} />
  }

  switch (preview.kind) {
    case 'loading': {
      return null
    }
    case 'unknown':
    case 'too-large': {
      return (
        <div className="d-flex flex-column gap-2 flex-items-center flex-justify-center width-full p-3">
          <div>
            {preview.kind === 'too-large'
              ? `Too large to preview (${formatBytes(preview.size)})`
              : "Can't preview this file"}
          </div>
          <a
            className="btn btn-sm"
            href={rawUrl(file.repository, file.path)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open raw file
          </a>
        </div>
      )
    }
    case 'empty': {
      return (
        <div className="d-flex flex-items-center flex-justify-center width-full">
          <div className="d-flex flex-column gap-1 flex-items-center color-fg-muted">
            <LargeFileIcon />
            <div>Empty file</div>
          </div>
        </div>
      )
    }
    case 'image': {
      return (
        <div className="p-3 width-full overflow-auto">
          <img src={preview.src} alt={file.path} style={{ maxWidth: '100%' }} />
        </div>
      )
    }
    case 'markdown': {
      return <MarkdownPreview file={file} html={preview.html} />
    }
    case 'code': {
      return <CodePreview text={preview.text} html={preview.html} />
    }
  }
}
