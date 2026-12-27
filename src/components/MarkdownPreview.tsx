import type { MouseEvent } from 'react'
import { useOpenPath } from '../hooks/useOpenPath'
import type { PreviewFile } from '../types'

export const MarkdownPreview = ({
  file,
  html,
}: {
  file: PreviewFile
  html: string
}) => {
  const openPath = useOpenPath()

  const handleClick = async (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as Element).closest('a')
    const isModifiedClick =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
    if (!link || isModifiedClick) {
      return
    }

    const href = link.getAttribute('href') ?? ''
    if (href.startsWith('#')) {
      const heading = findHeading(event.currentTarget, href.slice(1))
      if (heading) {
        event.preventDefault()
        heading.scrollIntoView()
      }
      return
    }

    const path = link.dataset.repoPath
    if (path) {
      event.preventDefault()
      if (!(await openPath(path, getVirtualPrefix(file)))) {
        window.location.assign(link.href)
      }
    }
  }

  return (
    <div
      dangerouslySetInnerHTML={{ __html: html }}
      className="overflow-auto markdown-body p-3 width-full"
      onClick={handleClick}
    />
  )
}

const findHeading = (container: Element, fragment: string) => {
  const anchor = decodeFragment(fragment).toLowerCase()
  return [...container.querySelectorAll('[data-anchor]')].find(
    (heading) => heading.getAttribute('data-anchor') === anchor,
  )
}

const decodeFragment = (fragment: string) => {
  try {
    return decodeURIComponent(fragment)
  } catch {
    return fragment
  }
}

const getVirtualPrefix = ({ path, virtualPath }: PreviewFile) =>
  virtualPath.endsWith(`/${path}`) ? virtualPath.slice(0, -path.length) : ''
