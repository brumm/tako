import { JSX, ReactNode, useState } from 'react'
import { usePreview } from '../hooks/usePreview'
import { useRawFile } from '../hooks/useRawFile'
import { fileUrls } from '../lib/file-urls'
import { truncateStyle } from '../lib/truncate-style'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import {
  CheckIcon,
  CodeIcon,
  CopyIcon,
  FileIcon,
  GitCommitIcon,
  HistoryIcon,
  LinkExternalIcon,
  PencilIcon,
  XCircleIcon,
} from './icons'
import { OutlineButton } from './OutlineButton'

export const PreviewHeader = ({ file }: { file: PreviewFile }) => {
  const onPreviewFile = useTakoStore((state) => state.onPreviewFile)
  const isBlameVisible = useTakoStore((state) => state.isBlameVisible)
  const onToggleBlame = useTakoStore((state) => state.onToggleBlame)
  const preview = usePreview(file)
  const { data: text } = useRawFile({ file }, { enabled: false })
  const urls = fileUrls(file.repository, file.path)

  return (
    <div className="d-flex flex-items-center gap-2 px-3 py-2 border-bottom flex-shrink-0">
      <div className="d-flex flex-items-center flex-auto min-width-0">
        <div
          className="min-width-0 text-mono f6"
          style={truncateStyle}
          title={file.path}
        >
          {file.path}
        </div>
        <CopyButton label="Copy path" text={file.path} icon={<CopyIcon />} />
      </div>
      <div className="d-flex flex-items-center flex-shrink-0">
        {(preview.kind === 'code' || preview.kind === 'markdown') && (
          <OutlineButton path={file.path} />
        )}
        {preview.kind === 'code' && (
          <button
            type="button"
            className="btn-octicon"
            style={
              isBlameVisible ? { color: 'var(--fgColor-accent)' } : undefined
            }
            aria-label="Toggle blame"
            title="Toggle blame"
            aria-pressed={isBlameVisible}
            onClick={onToggleBlame}
          >
            <GitCommitIcon />
          </button>
        )}
        {text && (
          <CopyButton label="Copy contents" text={text} icon={<FileIcon />} />
        )}
        <LinkButton label="View raw" href={urls.raw} icon={<CodeIcon />} />
        {urls.edit && (
          <LinkButton label="Edit" href={urls.edit} icon={<PencilIcon />} />
        )}
        <LinkButton
          label="History"
          href={urls.history}
          icon={<HistoryIcon />}
        />
        <LinkButton
          label="Open blame page"
          href={urls.blame}
          icon={<LinkExternalIcon />}
        />
        <button
          type="button"
          className="btn-octicon"
          aria-label="Close preview"
          title="Close preview"
          onClick={() => onPreviewFile(null)}
        >
          <XCircleIcon />
        </button>
      </div>
    </div>
  )
}

const LinkButton = ({
  label,
  icon,
  ...props
}: { label: string; icon: ReactNode } & JSX.IntrinsicElements['a']) => (
  <a className="btn-octicon" aria-label={label} title={label} {...props}>
    {icon}
  </a>
)

const CopyButton = ({
  label,
  text,
  icon,
}: {
  label: string
  text: string
  icon: ReactNode
}) => {
  const [isCopied, setIsCopied] = useState(false)
  const currentLabel = isCopied ? 'Copied!' : label

  return (
    <button
      type="button"
      className="btn-octicon"
      aria-label={currentLabel}
      title={currentLabel}
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        setIsCopied(true)
        setTimeout(() => setIsCopied(false), 1_500)
      }}
    >
      {isCopied ? <CheckIcon /> : icon}
    </button>
  )
}
