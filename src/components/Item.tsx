import clsx from 'clsx'
import { JSX, ReactNode, createElement, memo, useEffect, useState } from 'react'

import { useCursor } from '../hooks/useCursor'
import { useDirChainQuery } from '../hooks/useDirChainQuery'
import { prefetchPreview } from '../hooks/usePreview'
import {
  repoContentsQueryConfig,
  useRepoContentsQuery,
} from '../hooks/useRepoContentsQuery'
import { useSymlinkQuery } from '../hooks/useSymlinkQuery'
import { treeCommitInfoQueryConfig } from '../hooks/useTreeCommitInfo'
import type { ChangedFile, ChangeSummary } from '../lib/compare'
import { getRecencyColor } from '../lib/recency'
import type { Settings } from '../lib/settings'
import type { SymlinkTarget } from '../lib/repo-tree'
import type { CommitInfo } from '../lib/tree-commit-info'
import { truncateStyle } from '../lib/truncate-style'
import { queryClient } from '../queryClient'
import { useTakoStore } from '../store'
import { ChangeCell } from './ChangeCell'
import { Contents } from './Contents'
import { FileMetadataCell } from './FileMetadataCell'
import {
  ChevronDownIcon,
  ChevronRightIcon,
  DirectoryClosedIcon,
  DirectoryOpenIcon,
  FileIcon,
  LoadingSpinnerIcon,
  SubmoduleIcon,
  SymlinkDirIcon,
  SymlinkFileIcon,
  WarningIcon,
} from './icons'
import { LatestItemCommitTableCell } from './LatestItemCommitTableCell'
import { useTako } from './Tako'

type TreeItemProps = {
  level: number
  name: string
  virtualPath: string
  target: SymlinkTarget
  variant?: 'symlink' | 'submodule'
  commit?: CommitInfo
  change?: ChangedFile | ChangeSummary
  isRemoved?: boolean
  settings: Settings
}

// Rows are many and render slowly, so they only do when they changed
export const TreeItem = memo(function TreeItem({
  level,
  name,
  virtualPath,
  target,
  variant,
  commit,
  change,
  isRemoved = false,
  settings,
}: TreeItemProps) {
  const tako = useTako()
  const onPreviewFile = useTakoStore((state) => state.onPreviewFile)
  const previewFile =
    target.kind === 'file'
      ? {
          path: target.path,
          sha: target.sha,
          size: target.size,
          repository: tako.repository,
          virtualPath,
        }
      : null
  const { isCursor: isHovering, cursorProps } = useCursor(
    target.path,
    virtualPath,
    () => {
      if (previewFile) {
        prefetchPreview(
          tako,
          previewFile,
          () =>
            useTakoStore.getState().hoveredFile?.virtualPath === virtualPath,
        )
      } else {
        queryClient.prefetchQuery(repoContentsQueryConfig(tako, target.path))
        queryClient.prefetchQuery(treeCommitInfoQueryConfig(tako, target.path))
      }
    },
  )
  const isPreviewedFile = useTakoStore(
    (state) =>
      target.kind === 'file' &&
      state.previewedFile?.virtualPath === virtualPath,
  )
  const isExpanded = useTakoStore((state) =>
    state.expandedPaths.has(virtualPath),
  )
  const setExpanded = useTakoStore((state) => state.setExpanded)
  const isDir = target.kind === 'dir'
  const isGenerated = target.kind === 'file' && target.isGenerated
  const isComparing = useTakoStore((state) => state.compareBase !== null)
  const isHeatmapEnabled = settings.heatmap && !isComparing

  const collapseEnabled = settings.collapseDirs && isDir && !variant
  const contentsQuery = useRepoContentsQuery(target.path, {
    enabled: isDir && isExpanded,
  })
  const chainQuery = useDirChainQuery(target.path, {
    enabled: collapseEnabled && isExpanded,
  })
  const isLoading = useDeferredLoading(
    isExpanded &&
      (collapseEnabled ? chainQuery.isLoading : contentsQuery.isLoading),
  )
  const chain = collapseEnabled ? chainQuery.data : undefined
  const contentsPath = chain?.leafPath ?? target.path
  const displayName = chain?.chain.length
    ? [name, ...chain.chain].join('/')
    : name

  return (
    <>
      <Row
        level={level}
        virtualPath={virtualPath}
        active={isHovering || isPreviewedFile}
        tint={
          isHeatmapEnabled && commit ? getRecencyColor(commit.date) : undefined
        }
        aria-expanded={isDir ? isExpanded : undefined}
        aria-selected={isDir ? undefined : isPreviewedFile}
        {...cursorProps}
        onClick={() => {
          if (isDir) {
            setExpanded(virtualPath, !isExpanded)
          } else {
            onPreviewFile(isPreviewedFile ? null : previewFile)
          }
        }}
      >
        <div
          role="gridcell"
          className="mr-1 flex-shrink-0 d-flex flex-items-center"
          style={{ width: 16 }}
        >
          {isDir && (isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />)}
        </div>
        <div
          role="gridcell"
          className="mr-3 flex-shrink-0 d-flex flex-items-center"
          style={{ width: 16 }}
        >
          {isLoading ? (
            <LoadingSpinnerIcon />
          ) : (
            <ItemIcon
              kind={target.kind}
              variant={variant}
              isExpanded={isExpanded}
            />
          )}
        </div>
        <div
          role="rowheader"
          className="flex-auto min-width-0 col-md-2 mr-3"
          style={truncateStyle}
        >
          <Link
            path={contentsPath}
            type={isDir ? 'tree' : 'blob'}
            className={clsx('cursor-pointer', {
              'Link--primary':
                !isPreviewedFile && !isGenerated && variant !== 'submodule',
              'Link--secondary': !isPreviewedFile && isGenerated,
            })}
            style={{ textDecoration: isRemoved ? 'line-through' : undefined }}
            title={[
              variant === 'symlink' ? `${name} → ${target.path}` : displayName,
              isGenerated && '(generated)',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {displayName}
          </Link>
        </div>

        {isComparing && <ChangeCell change={change} />}
        <LatestItemCommitTableCell commit={commit} />
        <FileMetadataCell {...(target.kind === 'file' && target)} />
      </Row>

      {isExpanded && (
        <Contents
          path={contentsPath}
          level={level + 1}
          virtualPath={[virtualPath, ...(chain?.chain ?? [])].join('/')}
        />
      )}
    </>
  )
})

export const SymlinkItem = memo(function SymlinkItem({
  level,
  name,
  path,
  virtualPath,
  commit,
  change,
  settings,
}: {
  level: number
  name: string
  path: string
  virtualPath: string
  commit?: CommitInfo
  change?: TreeItemProps['change']
  settings: Settings
}) {
  const isComparing = useTakoStore((state) => state.compareBase !== null)
  const symlinkQuery = useSymlinkQuery(path)
  const { isCursor, cursorProps } = useCursor(path, virtualPath)

  if (symlinkQuery.data) {
    return (
      <TreeItem
        level={level}
        name={name}
        virtualPath={virtualPath}
        target={symlinkQuery.data}
        variant="symlink"
        commit={commit}
        change={change}
        settings={settings}
      />
    )
  }

  const isBroken = symlinkQuery.isError
  return (
    <Row
      level={level}
      virtualPath={virtualPath}
      active={isCursor}
      {...cursorProps}
    >
      <div
        role="gridcell"
        className="mr-1 flex-shrink-0 d-flex flex-items-center"
        style={{ width: 16 }}
      />
      <div
        role="gridcell"
        className="mr-3 flex-shrink-0 d-flex flex-items-center"
        style={{ width: 16 }}
      >
        {isBroken ? <WarningIcon /> : <LoadingSpinnerIcon />}
      </div>
      <div
        role="rowheader"
        className={clsx('flex-auto min-width-0 col-md-2 mr-3', {
          'color-fg-danger': isBroken,
        })}
        style={truncateStyle}
      >
        {isBroken ? `${name} (broken symlink)` : name}
      </div>
      {isComparing && <ChangeCell change={change} />}
    </Row>
  )
})

const ItemIcon = ({
  kind,
  variant,
  isExpanded,
}: {
  kind: SymlinkTarget['kind']
  variant?: TreeItemProps['variant']
  isExpanded: boolean
}) => {
  if (variant === 'submodule') {
    return <SubmoduleIcon />
  }
  if (kind === 'file') {
    return variant === 'symlink' ? <SymlinkFileIcon /> : <FileIcon />
  }
  if (variant === 'symlink') {
    return <SymlinkDirIcon />
  }
  return isExpanded ? <DirectoryOpenIcon /> : <DirectoryClosedIcon />
}

const Row = ({
  level,
  virtualPath,
  active: isActive,
  tint,
  children,
  ...props
}: {
  level: number
  virtualPath: string
  active: boolean
  tint?: string
  children: ReactNode
} & JSX.IntrinsicElements['div']) => {
  return (
    <div
      role="row"
      aria-level={level}
      data-virtual-path={virtualPath}
      className={clsx(
        'Box-row Box-row--focus-gray py-2 d-flex flex-items-center position-relative',
        {
          'navigation-focus': isActive,
        },
      )}
      style={{
        paddingLeft: `calc(${level} * var(--primer-stack-padding-normal, 16px))`,
        backgroundColor: isActive ? undefined : tint,
        outlineOffset: -2,
      }}
      {...props}
    >
      {children}
    </div>
  )
}

const Link = ({
  path,
  type,
  ...props
}: {
  type: 'blob' | 'tree'
  path: string
} & JSX.IntrinsicElements['a']) => {
  const tako = useTako()
  const href = `/${tako.repository.owner}/${tako.repository.repo}/${type}/${tako.repository.ref}/${path}`
  const onClick = (event: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => {
    const shouldStopPropagation =
      event.nativeEvent.metaKey || event.nativeEvent.ctrlKey
    if (shouldStopPropagation) {
      event.stopPropagation()
    } else {
      event.preventDefault()
    }
  }
  return createElement('a', { ...props, href, onClick, tabIndex: -1 })
}

const useDeferredLoading = (isLoading: boolean, delay = 500) => {
  const [deferredIsLoading, setDeferredIsLoading] = useState(false)

  useEffect(() => {
    if (!isLoading) {
      return setDeferredIsLoading(false)
    }

    const timeoutId = setTimeout(() => setDeferredIsLoading(true), delay)
    return () => clearTimeout(timeoutId)
  }, [isLoading, delay])

  return deferredIsLoading
}
