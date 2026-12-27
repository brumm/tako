import { useMemo } from 'react'
import { useComparison } from '../hooks/useComparison'
import { useRepoContentsQuery } from '../hooks/useRepoContentsQuery'
import { useSetting } from '../hooks/useSetting'
import { useTreeCommitInfo } from '../hooks/useTreeCommitInfo'
import { sortTreeEntries } from '../lib/repo-tree'
import { useTakoStore } from '../store'
import { SymlinkItem, TreeItem } from './Item'
import { TakoProvider, useTako } from './Tako'

const SUBMODULE_ROOT = { kind: 'dir', path: '' } as const

type Props = {
  path?: string
  level?: number
  virtualPath?: string
}

export const Contents = ({ path = '', level = 1, virtualPath = '' }: Props) => {
  const { repository, pageRepository } = useTako()
  const hasPreviewedFile = useTakoStore((state) => state.previewedFile !== null)
  const isOnlyChangesVisible = useTakoStore(
    (state) => state.isOnlyChangesVisible,
  )

  const collapseDirs = useSetting('collapseDirs')
  const heatmap = useSetting('heatmap')
  const settings = useMemo(
    () => ({ collapseDirs, heatmap }),
    [collapseDirs, heatmap],
  )

  // Removed directories only exist in the comparison, submodules never do
  const comparisonQuery = useComparison()
  const isRemoved = repository === comparisonQuery.data?.baseRepository
  const comparison =
    isRemoved || repository === pageRepository
      ? comparisonQuery.data
      : undefined

  const query = useRepoContentsQuery(path, { enabled: !isRemoved })
  const commitInfoQuery = useTreeCommitInfo(path, {
    enabled: !hasPreviewedFile && !isRemoved,
  })
  const entries = isRemoved ? [] : query.data

  if (query.isError && !entries) {
    return (
      <div className="Box-row py-2 color-fg-muted">
        Couldn&apos;t load this directory
      </div>
    )
  }
  if (!entries) {
    return null
  }

  const names = new Set(entries.map(({ name }) => name))
  const removedEntries = (comparison?.removedEntries.get(path) ?? []).filter(
    ({ name }) => !names.has(name),
  )
  const getChange = (path: string) =>
    comparison?.files.get(path) ?? comparison?.directories.get(path)

  return (
    <>
      {sortTreeEntries([...entries, ...removedEntries])
        .filter(
          (entry) =>
            !isOnlyChangesVisible || !comparison || getChange(entry.path),
        )
        .map((entry) => {
          const itemVirtualPath = virtualPath
            ? `${virtualPath}/${entry.name}`
            : entry.name
          const commit = commitInfoQuery.data?.[entry.name]
          const change = getChange(entry.path)

          switch (entry.kind) {
            case 'dir':
            case 'file': {
              const isRemovedEntry = removedEntries.includes(entry)
              const item = (
                <TreeItem
                  key={itemVirtualPath}
                  level={level}
                  name={entry.name}
                  virtualPath={itemVirtualPath}
                  target={entry}
                  commit={commit}
                  change={change}
                  settings={settings}
                  isRemoved={isRemovedEntry}
                />
              )
              return isRemovedEntry ? (
                <TakoProvider
                  key={itemVirtualPath}
                  repository={comparison!.baseRepository}
                >
                  {item}
                </TakoProvider>
              ) : (
                item
              )
            }

            case 'submodule': {
              return (
                <TakoProvider
                  key={itemVirtualPath}
                  repository={entry.repository}
                >
                  <TreeItem
                    level={level}
                    name={`${entry.name} @ ${entry.repository.ref.slice(0, 7)}`}
                    virtualPath={itemVirtualPath}
                    target={SUBMODULE_ROOT}
                    variant="submodule"
                    commit={commit}
                    change={change}
                    settings={settings}
                  />
                </TakoProvider>
              )
            }

            case 'symlink': {
              return (
                <SymlinkItem
                  key={itemVirtualPath}
                  level={level}
                  name={entry.name}
                  path={entry.path}
                  virtualPath={itemVirtualPath}
                  commit={commit}
                  change={change}
                  settings={settings}
                />
              )
            }
          }
        })}
    </>
  )
}
