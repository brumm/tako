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
import { pageSource } from './lib/page-source'
import { getRepository } from './lib/repository'
import type { Source } from './lib/source'
import { queryClient } from './queryClient'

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
      return await renderTako(createApiSource(octokit))
    }

    try {
      await renderTako(pageSource, { invalidToken: isInvalidToken })
    } catch {
      await renderTokenPrompt({ invalidToken: isInvalidToken })
    }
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

const renderTako = async (source: Source, { invalidToken = false } = {}) => {
  const { repository, path } = await getRepository(source)

  await Promise.all([
    queryClient.fetchQuery(
      repoContentsQueryConfig({ source, repository }, path),
    ),
    queryClient.prefetchQuery(
      mostRecentRepoCommitQueryConfig({ source, repository }),
    ),
  ])

  await mountTako(
    <TakoProvider source={source} repository={repository}>
      {invalidToken && <TokenPrompt invalidToken />}
      <Tako path={path} />
    </TakoProvider>,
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
