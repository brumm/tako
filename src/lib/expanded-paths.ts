import browser from 'webextension-polyfill'
import { useTakoStore } from '../store'
import type { RepositoryInfo } from '../types'

// Every remembered directory is a request on the next visit
const MAX_PATHS = 50
const MAX_REPOSITORIES = 50

type RememberedPaths = Array<[repository: string, paths: string[]]>

const getKey = ({ owner, repo, ref }: RepositoryInfo) =>
  `${owner}/${repo}/${ref}`

const loadAll = async () => {
  const { expandedPaths } = await browser.storage.local.get('expandedPaths')
  return (expandedPaths ?? []) as RememberedPaths
}

export const loadExpandedPaths = async (repository: RepositoryInfo) => {
  const key = getKey(repository)
  const remembered = await loadAll()
  return remembered.find(([other]) => other === key)?.[1] ?? []
}

const saveExpandedPaths = async (
  repository: RepositoryInfo,
  paths: string[],
) => {
  const key = getKey(repository)
  const others = (await loadAll()).filter(([other]) => other !== key)
  const remembered: RememberedPaths = paths.length
    ? [[key, paths.slice(-MAX_PATHS)], ...others]
    : others
  await browser.storage.local.set({
    expandedPaths: remembered.slice(0, MAX_REPOSITORIES),
  })
}

export const rememberExpandedPaths = (repository: RepositoryInfo) => {
  let pendingSave = Promise.resolve()

  return useTakoStore.subscribe(({ expandedPaths }, previousState) => {
    if (expandedPaths !== previousState.expandedPaths) {
      pendingSave = pendingSave
        .then(() => saveExpandedPaths(repository, [...expandedPaths]))
        .catch(() => {})
    }
  })
}
