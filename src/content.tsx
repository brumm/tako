import { isRepoTree as detectRepoTree } from 'github-url-detection'

import { Octokit } from '@octokit/rest'
import browser from 'webextension-polyfill'
import { Tako, TakoProvider } from './components/Tako'
import { TokenPrompt } from './components/TokenPrompt'
import { mostRecentRepoCommitQueryConfig } from './hooks/useMostRecentRepoCommitQuery'
import { repoContentsQueryConfig } from './hooks/useRepoContentsQuery'
import {
  isTakoMounted,
  mountTako,
  mountTokenPrompt,
  unmountTako,
} from './lib/github-page'
import { createApiSource } from './lib/api-source'
import { loadExpandedPaths, rememberExpandedPaths } from './lib/expanded-paths'
import { openFile } from './lib/open-file'
import { pageSource } from './lib/page-source'
import {
  getCompareBase,
  getPreviewPath,
  syncPreviewUrl,
} from './lib/preview-url'
import { getRepository } from './lib/repository'
import {
  resolveRemovedFile,
  resolveVirtualPath,
} from './lib/resolve-virtual-path'
import type { Source } from './lib/source'
import { queryClient } from './queryClient'
import { useTakoStore } from './store'

let startingTako = false
const startTako = async () => {
  document.removeEventListener('visibilitychange', startTako)

  if (document.hidden) {
    document.addEventListener('visibilitychange', startTako, { once: true })
    return
  }

  if (startingTako) {
    return
  }
  startingTako = true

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

    const { takoEnabled } = await browser.storage.sync.get('takoEnabled')
    if (takoEnabled === false) {
      return
    }

    const { token } = await browser.storage.sync.get('token')
    const octokit = token ? new Octokit({ auth: token }) : null
    const isInvalidToken = octokit !== null && (await isUnauthorized(octokit))

    if (octokit && !isInvalidToken) {
      return await renderTako(await loadTako(createApiSource(octokit)))
    }

    const tako = await loadTako(pageSource).catch(() => null)
    return tako
      ? await renderTako(tako, { invalidToken: isInvalidToken })
      : await renderTokenPrompt({ invalidToken: isInvalidToken })
  } finally {
    startingTako = false
  }
}

const isUnauthorized = async (octokit: Octokit) => {
  try {
    await octokit.users.getAuthenticated()
    return false
  } catch (error) {
    return error.status === 401
  }
}

const loadTako = async (source: Source) => {
  const { repository, path } = await getRepository(source)
  const resolvePreview = async (virtualPath: string) => {
    const tako = { source, repository }
    const compareBase = getCompareBase()
    const removedFile =
      compareBase === null
        ? null
        : await resolveRemovedFile(tako, virtualPath, compareBase).catch(
            () => null,
          )
    return removedFile ?? resolveVirtualPath(tako, virtualPath, path)
  }
  const previewPath = getPreviewPath()

  const [expandedPaths, previewedFile] = await Promise.all([
    loadExpandedPaths(repository),
    previewPath ? resolvePreview(previewPath).catch(() => null) : null,
    queryClient.fetchQuery(
      repoContentsQueryConfig({ source, repository }, path),
    ),
    queryClient.prefetchQuery(
      mostRecentRepoCommitQueryConfig({ source, repository }),
    ),
  ])

  return {
    source,
    repository,
    path,
    expandedPaths,
    previewedFile,
    resolvePreview,
  }
}

const renderTako = async (
  {
    source,
    repository,
    path,
    expandedPaths,
    previewedFile,
    resolvePreview,
  }: Awaited<ReturnType<typeof loadTako>>,
  { invalidToken = false } = {},
) => {
  await mountTako(
    <TakoProvider source={source} repository={repository}>
      {invalidToken && <TokenPrompt invalidToken />}
      <Tako path={path} />
    </TakoProvider>,
    () => {
      useTakoStore.setState({
        expandedPaths: new Set(expandedPaths),
        compareBase: getCompareBase(),
      })
      const stopRemembering = rememberExpandedPaths(repository)
      const stopSyncing = syncPreviewUrl(resolvePreview)
      if (previewedFile) {
        openFile(previewedFile)
      }
      return () => {
        stopRemembering()
        stopSyncing()
      }
    },
  )

  browser.runtime.sendMessage({
    action: 'updateActionState',
    enabled: true,
  })
}

const renderTokenPrompt = async ({ invalidToken = false } = {}) => {
  await mountTokenPrompt(<TokenPrompt invalidToken={invalidToken} />)

  browser.runtime.sendMessage({
    action: 'updateActionState',
    enabled: true,
  })
}

document.addEventListener('DOMContentLoaded', startTako)
document.addEventListener('turbo:render', startTako)

startTako()

browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const { action } = message as { action: string }
  switch (action) {
    case 'checkRunning': {
      sendResponse(isTakoMounted())
      break
    }
    case 'start': {
      startTako()
      sendResponse(true)
      break
    }
    case 'stop': {
      unmountTako()
      sendResponse(true)
      break
    }
  }
  return true
})
