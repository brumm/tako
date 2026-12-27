import browser from 'webextension-polyfill'

export const DEFAULT_SETTINGS = {
  collapseDirs: false,
  heatmap: false,
}

export type Settings = typeof DEFAULT_SETTINGS

export const getSetting = async <Key extends keyof Settings>(key: Key) => {
  const result = await browser.storage.sync.get(key)
  return (result[key] ?? DEFAULT_SETTINGS[key]) as Settings[Key]
}

export const setSetting = <Key extends keyof Settings>(
  key: Key,
  value: Settings[Key],
) => browser.storage.sync.set({ [key]: value })
