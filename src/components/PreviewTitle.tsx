import { Fragment, MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { previewTitle } from '../lib/github-page'
import { treeUrl } from '../lib/repo-urls'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { CopyButton } from './CopyButton'

export const PreviewTitle = ({ file }: { file: PreviewFile }) => {
  const onPreviewFile = useTakoStore((state) => state.onPreviewFile)
  const { repository } = file
  // the page of the default branch has no ref
  const repoUrl = `/${repository.owner}/${repository.repo}`
  const directories = file.path.split('/')
  const name = directories.pop()

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const isNewTab =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    if (!isNewTab && isCurrentPage(event.currentTarget)) {
      event.preventDefault()
      onPreviewFile(null)
    }
  }

  return createPortal(
    <nav
      aria-label="File path"
      style={{ fontSize: 16, lineHeight: '28px', overflowWrap: 'anywhere' }}
    >
      <a
        href={location.pathname === repoUrl ? repoUrl : treeUrl(repository)}
        className="text-bold"
        onClick={handleClick}
      >
        {repository.repo}
      </a>
      <Separator />
      {directories.map((directory, index) => (
        <Fragment key={index}>
          <a
            href={treeUrl(
              repository,
              directories.slice(0, index + 1).join('/'),
            )}
            onClick={handleClick}
          >
            {directory}
          </a>
          <Separator />
        </Fragment>
      ))}
      <span className="text-bold">{name}</span>
      <CopyButton
        label="Copy path"
        text={file.path}
        className="btn-octicon d-inline-flex"
        style={{ verticalAlign: '-2px' }}
      />
    </nav>,
    previewTitle,
  )
}

const Separator = () => <span className="px-2 color-fg-muted">/</span>

const isCurrentPage = ({ pathname }: HTMLAnchorElement) =>
  decodeURIComponent(pathname) === decodeURIComponent(location.pathname)
