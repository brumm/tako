import { ReactNode } from 'react'
import { usePreviewMode } from '../hooks/useComparison'
import { usePreview } from '../hooks/usePreview'
import { useRawFile } from '../hooks/useRawFile'
import { blameUrl, editUrl, historyUrl, rawUrl } from '../lib/repo-urls'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { ButtonGroup, groupItemProps } from './ButtonGroup'
import { CopyButton } from './CopyButton'
import { HistoryIcon, LinkExternalIcon, PencilIcon, XIcon } from './icons'
import { OutlineButton } from './OutlineButton'
import { PreviewModeToggle } from './PreviewModeToggle'
import { PreviewTitle } from './PreviewTitle'
import { Tooltip } from './Tooltip'

// Lines up with the first row of the tree
const ROW_HEIGHT = 37

export const PreviewHeader = ({ file }: { file: PreviewFile }) => {
  const onPreviewFile = useTakoStore((state) => state.onPreviewFile)
  const previewMode = usePreviewMode(file)
  const isDiff = previewMode === 'diff'
  const preview = usePreview(file, previewMode)
  const { data: text } = useRawFile({ file }, { enabled: false })
  const editHref = editUrl(file.repository, file.path)

  return (
    <div
      className="d-flex flex-items-center gap-2 px-3 border-bottom flex-shrink-0"
      style={{ minHeight: ROW_HEIGHT }}
    >
      <PreviewTitle file={file} />
      <PreviewModeToggle file={file} previewKind={preview.kind} />
      <span className="flex-auto" />
      <ButtonGroup>
        <IconLink
          label="History"
          href={historyUrl(file.repository, file.path)}
          icon={<HistoryIcon />}
        />
        <IconLink
          label="Open blame page"
          href={blameUrl(file.repository, file.path)}
          icon={<LinkExternalIcon />}
        />
      </ButtonGroup>
      <ButtonGroup>
        <a href={rawUrl(file.repository, file.path)} {...groupItemProps}>
          <span className="color-fg-default">Raw</span>
        </a>
        {text && (
          <CopyButton label="Copy contents" text={text} {...groupItemProps} />
        )}
      </ButtonGroup>
      {editHref && (
        <ButtonGroup>
          <IconLink label="Edit" href={editHref} icon={<PencilIcon />} />
        </ButtonGroup>
      )}
      {!isDiff && ['code', 'markdown'].includes(preview.kind) && (
        <OutlineButton path={file.path} />
      )}
      <span className="border-left" style={{ height: 20 }} />
      <Tooltip label="Close preview">
        <button
          type="button"
          className="btn-octicon ml-0"
          aria-label="Close preview"
          onClick={() => onPreviewFile(null)}
        >
          <XIcon />
        </button>
      </Tooltip>
    </div>
  )
}

const IconLink = ({
  label,
  href,
  icon,
}: {
  label: string
  href: string
  icon: ReactNode
}) => (
  <Tooltip label={label}>
    <a aria-label={label} href={href} {...groupItemProps}>
      {icon}
    </a>
  </Tooltip>
)
