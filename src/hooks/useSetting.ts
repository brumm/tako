import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import browser from 'webextension-polyfill'
import { DEFAULT_SETTINGS, getSetting, Settings } from '../lib/settings'

export const seedSettings = (
  queryClient: QueryClient,
  settings: Record<string, unknown>,
) => {
  for (const [key, defaultValue] of Object.entries(DEFAULT_SETTINGS)) {
    queryClient.setQueryData(['setting', key], settings[key] ?? defaultValue)
  }
}

export const useSetting = <Key extends keyof Settings>(key: Key) => {
  const queryClient = useQueryClient()

  const { data = DEFAULT_SETTINGS[key] } = useQuery({
    queryKey: ['setting', key],
    queryFn: () => getSetting(key),
  })

  useEffect(() => {
    const handleStorageChange = (
      changes: Record<string, browser.Storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'sync' && changes[key]) {
        queryClient.invalidateQueries({ queryKey: ['setting', key] })
      }
    }
    browser.storage.onChanged.addListener(handleStorageChange)
    return () => {
      browser.storage.onChanged.removeListener(handleStorageChange)
    }
  }, [queryClient, key])

  return data
}
