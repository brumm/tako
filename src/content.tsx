import { isRepoTree as detectRepoTree } from 'github-url-detection'

import { Octokit } from '@octokit/rest'
import browser from 'webextension-polyfill'
import { RepositorySource, Tako, TakoProvider } from './components/Tako'
import { TokenPrompt } from './components/TokenPrompt'
import { mostRecentRepoCommitQueryConfig } from './hooks/useMostRecentRepoCommitQuery'
import { repoContentsQueryConfig } from './hooks/useRepoContentsQuery'
import { repoPathsQueryConfig } from './hooks/useRepoPathsQuery'
import { seedSettings } from './hooks/useSetting'
import {
  isTakoMounted,
  mountTako,
  mountTokenPrompt,
  onFileTree,
  rerenderTako,
  unmountOutdatedTako,
  unmountTako,
  waitForPageTree,
} from './lib/github-page'
import { createApiSource } from './lib/api-source'
import { seedContents } from './lib/contents-cache'
import {
  getExpandedPaths,
  loadRemembered,
  Remembered,
  rememberExpandedPaths,
  restoreContents,
} from './lib/expanded-paths'
import { pageSource } from './lib/page-source'
import type { PageTree } from './lib/page-tree'
import { getCompareBase, syncPreviewUrl } from './lib/preview-url'
import { getListedEntries } from './lib/repo-paths'
import { getRepository, parseLocation } from './lib/repository'
import {
  resolveRemovedFile,
  resolveVirtualPath,
} from './lib/resolve-virtual-path'
import { DEFAULT_SETTINGS } from './lib/settings'
import type { Source } from './lib/source'
import { queryClient } from './queryClient'
import { useTakoStore } from './store'
import type { RepositoryInfo } from './types'

const preload = () => {
  const location = parseLocation()
  return {
    location,
    preferences: loadPreferences(),
    remembered: location ? loadRemembered(location) : null,
  }
}

const getPreloaded = () => {
  const location = parseLocation()
  if (
    location?.owner !== preloaded.location?.owner ||
    location?.repo !== preloaded.location?.repo
  ) {
    preloadAgain()
  }
  return preloaded
}

let startingTako = false
const startTako = async () => {
  if (document.hidden) {
    document.addEventListener('visibilitychange', () => startTako(), {
      once: true,
    })
    return
  }

  if (startingTako) {
    return
  }
  startingTako = true
  const { pathname } = location

  try {
    const isRepoTree = detectRepoTree()

    browser.runtime.sendMessage({
      action: 'updateActionState',
      enabled: isRepoTree,
    })

    if (isRepoTree === false) {
      return
    }

    if (isTakoMounted()) {
      return
    }

    const { preferences, remembered: loadingRemembered } = getPreloaded()
    const { takoEnabled, token } = await preferences
    if (takoEnabled === false) {
      return
    }

    const source = token
      ? createApiSource(new Octokit({ auth: token as string }))
      : pageSource

    // Everything else has to be there already, so that Tako can mount before
    // GitHub's tree is painted
    const remembered = await loadingRemembered
    if (!remembered) {
      return
    }
    const pageTree = await waitForPageTree(parseLocation)
    if (pageTree) {
      return await renderPageTree(source, pageTree, remembered)
    }

    // The page has no tree that can be read, so everything has to be fetched
    let error: { status?: number } | null = null
    const tako =
      (await fetchTako(source).catch((reason) => {
        error = reason
        return null
      })) ?? (token ? await fetchTako(pageSource).catch(() => null) : null)
    const invalidToken = isUnauthorized(error)
    if (tako) {
      return await renderTako(tako, remembered, { invalidToken })
    }
    if (!token || invalidToken) {
      await renderTokenPrompt({ invalidToken })
    }
  } finally {
    startingTako = false
    unmountOutdatedTako()
    if (location.pathname !== pathname) {
      startTako()
    }
  }
}

type TakoOptions = {
  source: Source
  repository: RepositoryInfo
  path: string
  commitCount?: string
}

const isUnauthorized = (error: { status?: number } | null) =>
  error?.status === 401

const loadPreferences = async () => {
  const preferences = await browser.storage.sync.get([
    'takoEnabled',
    'token',
    ...Object.keys(DEFAULT_SETTINGS),
  ])
  seedSettings(queryClient, preferences)
  return preferences
}

// Shows what GitHub has already rendered right away. The source fills in what
// the page doesn't know
const renderPageTree = async (
  source: Source,
  { repository, path, entries, isComplete, commitCount }: PageTree,
  remembered: Remembered,
) => {
  const query = repoContentsQueryConfig({ source, repository }, path)
  if (isComplete && !source.hasFileMetadata) {
    queryClient.setQueryData(query.queryKey, entries)
  } else {
    seedContents({ source, repository }, path, entries)
  }

  const options = { source, repository, path, commitCount }
  const contents = queryClient.fetchQuery({ ...query, retry: false })
  contents.catch(() => {})
  const mounting = renderTako(options, remembered)

  if (source !== pageSource) {
    contents.catch(async (error) => {
      await mounting
      if (isTakoMounted()) {
        // The token is invalid or has no access to this repository
        rerenderTako(
          createTako(
            { ...options, source: pageSource },
            { invalidToken: isUnauthorized(error) },
          ),
        )
        queryClient.invalidateQueries()
      }
    })
  }
  await mounting
}

const fetchTako = async (source: Source): Promise<TakoOptions> => {
  const { repository, path } = await getRepository(source)
  await queryClient.fetchQuery(
    repoContentsQueryConfig({ source, repository }, path),
  )
  return { source, repository, path }
}

const createTako = (
  { source, repository, path, commitCount }: TakoOptions,
  { invalidToken = false } = {},
) => (
  <TakoProvider source={source} repository={repository}>
    {invalidToken && <TokenPrompt invalidToken />}
    <Tako path={path} commitCount={commitCount} />
  </TakoProvider>
)

const renderTako = async (
  options: TakoOptions,
  remembered: Remembered,
  { invalidToken = false } = {},
) => {
  const { source, repository, path } = options
  const tako = { source, repository }

  const resolvePreview = async (virtualPath: string) => {
    const compareBase = getCompareBase()
    const removedFile =
      compareBase === null
        ? null
        : await resolveRemovedFile(tako, virtualPath, compareBase).catch(
            () => null,
          )
    return removedFile ?? resolveVirtualPath(tako, virtualPath, path)
  }

  // Paths through symlinks and submodules lead elsewhere, but few do
  const guessPreview = (virtualPath: string) => {
    const rootEntries = queryClient.getQueryData(
      repoContentsQueryConfig(tako, path).queryKey,
    )
    const isInRoot = rootEntries?.some(
      (entry) =>
        (entry.kind === 'file' && entry.path === virtualPath) ||
        (entry.kind === 'dir' && virtualPath.startsWith(`${entry.path}/`)),
    )
    return isInRoot && getCompareBase() === null
      ? { path: virtualPath, repository, virtualPath }
      : null
  }

  queryClient.prefetchQuery(mostRecentRepoCommitQueryConfig(tako))
  restoreContents(tako, remembered, path)

  await mountTako(createTako(options, { invalidToken }), () => {
    useTakoStore.setState({
      expandedPaths: new Set(getExpandedPaths(remembered, repository)),
      compareBase: getCompareBase(),
    })
    const stopRemembering = rememberExpandedPaths(repository)
    const stopSyncing = syncPreviewUrl(resolvePreview, guessPreview)
    return () => {
      stopRemembering()
      stopSyncing()
    }
  })

  warmUp(tako)

  browser.runtime.sendMessage({
    action: 'updateActionState',
    enabled: true,
  })
}

// Loads what the next interactions need. Knowing every file in the repository
// makes directories open without waiting, and the finder too
const warmUp = async (tako: RepositorySource) => {
  if (isSavingData()) {
    return
  }
  const commit = await queryClient
    .fetchQuery(mostRecentRepoCommitQueryConfig(tako))
    .catch(() => null)

  requestIdleCallback(async () => {
    if (commit) {
      const list = await queryClient
        .fetchQuery(repoPathsQueryConfig(tako, commit.sha))
        .catch(() => null)
      requestIdleCallback(() => list && getListedEntries(list.paths, ''))
    }
  })
}

const isSavingData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection
    ?.saveData === true

const renderTokenPrompt = async ({ invalidToken = false } = {}) => {
  await mountTokenPrompt(<TokenPrompt invalidToken={invalidToken} />)

  browser.runtime.sendMessage({
    action: 'updateActionState',
    enabled: true,
  })
}

// Storage is read before the tree arrives, waiting for it later would let
// GitHub's show up
let preloaded = preload()
const preloadAgain = () => {
  preloaded = preload()
}

document.addEventListener('DOMContentLoaded', () => startTako())
document.addEventListener('turbo:render', () => startTako())
// GitHub's own router, between pages of the same repository
document.addEventListener('soft-nav:react-done', () => startTako())

onFileTree(() => startTako())

document.addEventListener('soft-nav:start', preloadAgain)
document.addEventListener('turbo:click', preloadAgain)
window.addEventListener('popstate', preloadAgain)

startTako()

browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const { action } = message as { action: string }
  switch (action) {
    case 'checkRunning': {
      sendResponse(isTakoMounted())
      break
    }
    case 'start': {
      preloadAgain()
      startTako()
      sendResponse(true)
      break
    }
    case 'stop': {
      preloadAgain()
      unmountTako()
      sendResponse(true)
      break
    }
  }
  return true
})
