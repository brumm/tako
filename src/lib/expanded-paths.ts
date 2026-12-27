import browser from 'webextension-polyfill'
import { repoContentsQueryConfig } from '../hooks/useRepoContentsQuery'
import type { RepositorySource } from '../components/Tako'
import { queryClient } from '../queryClient'
import { useTakoStore } from '../store'
import type { RepositoryInfo } from '../types'
import { seedContents } from './contents-cache'
import type { TreeEntry } from './repo-tree'

// Every remembered directory is a request on the next visit
const MAX_PATHS = 50
const MAX_REPOSITORIES = 50
const MAX_ENTRIES = 1_000
const SAVE_CONTENTS_DELAY = 1_000

type RememberedPaths = Array<[repository: string, paths: string[]]>
type RememberedContents = {
  repository: string
  directories: Record<string, TreeEntry[]>
}
type Location = Pick<RepositoryInfo, 'owner' | 'repo'>

const getKey = ({ owner, repo, ref }: RepositoryInfo) =>
  `${owner}/${repo}/${ref}`

// Kept apart as they are large, and reading them holds up mounting
const getContentsKey = ({ owner, repo }: Location) =>
  `contents:${owner}/${repo}`

const loadPaths = async () => {
  const { expandedPaths } = await browser.storage.local.get('expandedPaths')
  return (expandedPaths ?? []) as RememberedPaths
}

export const loadRemembered = async (location: Location) => {
  const contentsKey = getContentsKey(location)
  const items = await browser.storage.local.get(['expandedPaths', contentsKey])
  return {
    paths: (items.expandedPaths ?? []) as RememberedPaths,
    contents: items[contentsKey] as RememberedContents | undefined,
  }
}

export type Remembered = Awaited<ReturnType<typeof loadRemembered>>

export const getExpandedPaths = (
  { paths }: Pick<Remembered, 'paths'>,
  repository: RepositoryInfo,
) => {
  const key = getKey(repository)
  return paths.find(([other]) => other === key)?.[1] ?? []
}

// Shows remembered directories as they were on the last visit, and updates all
// of them at once instead of level by level
export const restoreContents = (
  tako: RepositorySource,
  remembered: Remembered,
  rootPath: string,
) => {
  const paths = getExpandedPaths(remembered, tako.repository)
  const { contents } = remembered
  const directories =
    contents?.repository === getKey(tako.repository) ? contents.directories : {}

  const rootEntries =
    queryClient.getQueryData(
      repoContentsQueryConfig(tako, rootPath).queryKey,
    ) ?? []
  const visiblePaths = new Set(
    rootEntries.flatMap(({ kind, path }) => (kind === 'dir' ? path : [])),
  )
  for (const path of paths.toSorted((a, b) => a.length - b.length)) {
    if (!visiblePaths.has(path)) {
      continue
    }
    const entries = directories[path]
    if (entries) {
      seedContents(tako, path, entries)
    }
    for (const other of paths) {
      if (other.slice(0, other.lastIndexOf('/')) === path) {
        visiblePaths.add(other)
      }
    }
    queryClient.prefetchQuery(repoContentsQueryConfig(tako, path))
  }
}

const collectContents = (repository: RepositoryInfo, paths: string[]) => {
  const directories: RememberedContents['directories'] = {}
  let count = 0
  for (const path of paths) {
    const entries = queryClient.getQueryData<TreeEntry[]>([
      'contents',
      repository,
      path,
    ])
    count += entries?.length ?? 0
    if (entries && count <= MAX_ENTRIES) {
      // The file may have changed by the next visit, it's then found by its path
      directories[path] = entries.map((entry) =>
        entry.kind === 'file' ? { ...entry, sha: undefined } : entry,
      )
    }
  }
  return directories
}

const saveExpandedPaths = async (
  repository: RepositoryInfo,
  expandedPaths: string[],
) => {
  const key = getKey(repository)
  const paths = expandedPaths.slice(-MAX_PATHS)
  const others = (await loadPaths()).filter(([other]) => other !== key)
  const remembered: RememberedPaths = paths.length
    ? [[key, paths], ...others]
    : others
  const forgotten = remembered.splice(MAX_REPOSITORIES)

  await browser.storage.local.set({
    expandedPaths: remembered,
    [getContentsKey(repository)]: {
      repository: key,
      directories: collectContents(repository, paths),
    } satisfies RememberedContents,
  })
  await browser.storage.local.remove(
    forgotten.map(([other]) => {
      const [owner, repo] = other.split('/')
      return getContentsKey({ owner, repo })
    }),
  )
}

export const rememberExpandedPaths = (repository: RepositoryInfo) => {
  let pendingSave = Promise.resolve()
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  const save = () => {
    const { expandedPaths } = useTakoStore.getState()
    pendingSave = pendingSave
      .then(() => saveExpandedPaths(repository, [...expandedPaths]))
      .catch(() => {})
  }

  const unsubscribe = useTakoStore.subscribe((state, previousState) => {
    if (state.expandedPaths !== previousState.expandedPaths) {
      save()
    }
  })
  const stopWatchingContents = queryClient
    .getQueryCache()
    .subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.action.type === 'success' &&
        !event.action.manual &&
        event.query.queryKey[0] === 'contents' &&
        useTakoStore
          .getState()
          .expandedPaths.has(event.query.queryKey[2] as string)
      ) {
        clearTimeout(timeoutId)
        timeoutId = setTimeout(save, SAVE_CONTENTS_DELAY)
      }
    })

  return () => {
    clearTimeout(timeoutId)
    stopWatchingContents()
    unsubscribe()
  }
}
