import { usePreview } from '../hooks/usePreview'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { CodePreview } from './CodePreview'
import { LargeFileIcon } from './icons'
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
  const preview = usePreview(file)

  switch (preview.kind) {
    case 'loading': {
      return null
    }
    case 'unknown': {
      return (
        <div className="d-flex flex-items-center flex-justify-center width-full">
          Can&apos;t preview this file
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
        <div className="p-3 width-full">
          <img src={preview.src} alt={file.path} style={{ maxWidth: '100%' }} />
        </div>
      )
    }
    case 'markdown': {
      return (
        <div
          dangerouslySetInnerHTML={{ __html: preview.html }}
          className="overflow-auto markdown-body p-3 width-full"
        />
      )
    }
    case 'code': {
      return <CodePreview text={preview.text} html={preview.html} />
    }
  }
}
