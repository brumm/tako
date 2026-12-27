import { JSX, ReactNode, useState } from 'react'
import { usePreviewMode } from '../hooks/useComparison'
import { usePreview } from '../hooks/usePreview'
import { useRawFile } from '../hooks/useRawFile'
import { hasText } from '../lib/file-kind'
import { blameUrl, editUrl, historyUrl, rawUrl } from '../lib/repo-urls'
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
import { PreviewModeToggle } from './PreviewModeToggle'

export const PreviewHeader = ({ file }: { file: PreviewFile }) => {
  const onPreviewFile = useTakoStore((state) => state.onPreviewFile)
  const isBlameVisible = useTakoStore((state) => state.isBlameVisible)
  const setBlameVisible = useTakoStore((state) => state.setBlameVisible)
  const previewMode = usePreviewMode(file)
  const isDiff = previewMode === 'diff'
  const setPreviewMode = useTakoStore((state) => state.setPreviewMode)
  const preview = usePreview(file, previewMode)
  const { data: text } = useRawFile({ file }, { enabled: false })
  const editHref = editUrl(file.repository, file.path)
  const canBlame =
    hasText(file.path) && ['code', 'markdown', 'image'].includes(preview.kind)
  // blame belongs to lines, which rendered files don't have
  const isBlameShown = isBlameVisible && preview.kind === 'code' && !isDiff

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
      <PreviewModeToggle file={file} />
      <div className="d-flex flex-items-center flex-shrink-0">
        {!isDiff && ['code', 'markdown'].includes(preview.kind) && (
          <OutlineButton path={file.path} />
        )}
        {canBlame && (
          <button
            type="button"
            className="btn-octicon"
            style={
              isBlameShown ? { color: 'var(--fgColor-accent)' } : undefined
            }
            aria-label="Toggle blame"
            title="Toggle blame"
            aria-pressed={isBlameShown}
            onClick={() => {
              setBlameVisible(!isBlameShown)
              if (!isBlameShown) {
                setPreviewMode('source')
              }
            }}
          >
            <GitCommitIcon />
          </button>
        )}
        {text && (
          <CopyButton label="Copy contents" text={text} icon={<FileIcon />} />
        )}
        <LinkButton
          label="View raw"
          href={rawUrl(file.repository, file.path)}
          icon={<CodeIcon />}
        />
        {editHref && (
          <LinkButton label="Edit" href={editHref} icon={<PencilIcon />} />
        )}
        <LinkButton
          label="History"
          href={historyUrl(file.repository, file.path)}
          icon={<HistoryIcon />}
        />
        <LinkButton
          label="Open blame page"
          href={blameUrl(file.repository, file.path)}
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
