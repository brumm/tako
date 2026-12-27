import { QueryClientProvider, useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import browser from 'webextension-polyfill'
import takoIcon from './assets/icon-32.png'
import { useSetting } from './hooks/useSetting'
import { setSetting, Settings } from './lib/settings'
import { validateToken } from './lib/validate-token'
import { queryClient } from './queryClient'

const reloadActiveTab = async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  if (tab?.id) {
    await browser.tabs.reload(tab.id)
  }
}

const LoadingSpinner = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="spinner"
  >
    <circle cx="8" cy="8" r="6" opacity="0.25" />
    <path d="M8 2 A6 6 0 0 1 14 8" />
  </svg>
)

const TokenSection = () => {
  const [editingToken, setEditingToken] = useState(false)
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)

  const validateMutation = useMutation({ mutationFn: validateToken })

  const loadTokenMutation = useMutation({
    mutationFn: async () => {
      const result = await browser.storage.sync.get('token')
      return result.token as string | undefined
    },
    onSuccess: (token) => {
      if (token) {
        validateMutation.mutate(token)
      }
    },
  })

  const saveTokenMutation = useMutation({
    mutationFn: async (newToken: string) => {
      await browser.storage.sync.set({ token: newToken })
      return newToken
    },
    onSuccess: async (newToken) => {
      loadTokenMutation.mutate()
      setEditingToken(false)
      await reloadActiveTab()
    },
  })

  const removeTokenMutation = useMutation({
    mutationFn: () => browser.storage.sync.remove('token'),
    onSuccess: async () => {
      loadTokenMutation.mutate()
      setConfirmingRemoval(false)
      await reloadActiveTab()
    },
  })

  useEffect(() => {
    loadTokenMutation.mutate()
  }, [])

  const handleSubmitToken = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const newToken = formData.get('token') as string
    const trimmedToken = newToken.trim()

    if (trimmedToken) {
      saveTokenMutation.mutate(trimmedToken)
    }
  }

  const maskToken = (token: string) => {
    if (token.length <= 8) return token
    return `${token.slice(0, 4)}...${token.slice(-4)}`
  }

  if (loadTokenMutation.isPending) {
    return null
  }

  const token = loadTokenMutation.data
  const isTokenValid = validateMutation.data

  return (
    <div className="token-section">
      <div className="token-header">GitHub Token</div>
      {editingToken ? (
        <form onSubmit={handleSubmitToken} className="token-edit">
          <input
            type="text"
            name="token"
            defaultValue={token}
            placeholder="Enter new token"
            className="token-input"
            autoFocus
          />
          <div className="token-actions">
            <button type="submit" className="btn-save">
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingToken(false)}
              className="btn-cancel"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : confirmingRemoval ? (
        <div className="token-edit">
          <span className="toggle-label">
            Remove token? Public repositories keep working.
          </span>
          <div className="token-actions">
            <button
              type="button"
              onClick={() => removeTokenMutation.mutate()}
              className="btn-remove"
            >
              Remove token
            </button>
            <button
              type="button"
              onClick={() => setConfirmingRemoval(false)}
              className="btn-cancel"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : !token ? (
        <div className="token-display">
          <span className="toggle-label">
            Optional, for private repositories
          </span>
          <button onClick={() => setEditingToken(true)} className="btn-change">
            Add
          </button>
        </div>
      ) : (
        <div className="token-display">
          <div className="token-info">
            <code className="token-value">{maskToken(token)}</code>
            <span className="token-status">
              {validateMutation.isPending ? (
                <LoadingSpinner />
              ) : isTokenValid === undefined ? null : isTokenValid ? (
                <CheckIcon />
              ) : (
                <XIcon />
              )}
            </span>
          </div>
          <button onClick={() => setEditingToken(true)} className="btn-change">
            Change
          </button>
          <button
            onClick={() => setConfirmingRemoval(true)}
            className="btn-cancel"
          >
            Remove
          </button>
        </div>
      )}
    </div>
  )
}

const SettingToggle = ({
  setting,
  label,
}: {
  setting: keyof Settings
  label: string
}) => {
  const isEnabled = useSetting(setting)
  return (
    <label className="toggle-container">
      <span className="toggle-label">{label}</span>
      <div className="toggle">
        <input
          type="checkbox"
          checked={isEnabled}
          onChange={() => setSetting(setting, !isEnabled)}
        />
        <span className="slider"></span>
      </div>
    </label>
  )
}

const Popup = () => {
  const [enabled, setEnabled] = useState<boolean | null>(null)

  const checkRunningMutation = useMutation({
    mutationFn: async () => {
      try {
        const [tab] = await browser.tabs.query({
          active: true,
          currentWindow: true,
        })
        if (!tab.id) return false

        type PopupAction = {
          action: string
        }

        const results = await browser.tabs.sendMessage<PopupAction, boolean>(
          tab.id,
          { action: 'checkRunning' },
        )
        return results || false
      } catch (error) {
        return false
      }
    },
    onSuccess: (isRunning) => {
      setEnabled(isRunning)
    },
  })

  useEffect(() => {
    checkRunningMutation.mutate()
  }, [])

  const handleToggle = async () => {
    const newEnabled = !enabled
    setEnabled(newEnabled)

    const [tab] = await browser.tabs.query({
      active: true,
      currentWindow: true,
    })
    if (!tab.id) return

    if (newEnabled) {
      await browser.storage.sync.set({ takoEnabled: true })
      await browser.tabs.sendMessage(tab.id, { action: 'start' })
    } else {
      await browser.storage.sync.set({ takoEnabled: false })
      await browser.tabs.sendMessage(tab.id, { action: 'stop' })
    }
  }

  const isChecking = checkRunningMutation.isPending

  return (
    <div className="container">
      <div className="header">
        <img src={takoIcon} alt="Tako" />
        <span>Tako Settings</span>
      </div>
      <label className="toggle-container">
        <span className="toggle-label">
          {isChecking ? 'Checking...' : enabled ? 'Enabled' : 'Disabled'}
        </span>
        <div className="toggle">
          <input
            id="tako-toggle"
            type="checkbox"
            checked={enabled || false}
            onChange={handleToggle}
            disabled={isChecking}
          />
          <span className="slider"></span>
        </div>
      </label>
      <SettingToggle
        setting="collapseDirs"
        label="Collapse nested directories"
      />
      <SettingToggle setting="heatmap" label="Tint recently changed files" />
      <TokenSection />
    </div>
  )
}

const CheckIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M13 4L6 11L3 8" />
  </svg>
)

const XIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 4L4 12M4 4l8 8" />
  </svg>
)

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <QueryClientProvider client={queryClient}>
      <Popup />
    </QueryClientProvider>,
  )
}
