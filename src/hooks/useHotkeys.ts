import { useEffect, useEffectEvent } from 'react'

export const useHotkeys = (
  handlers: Record<string, (event: KeyboardEvent) => void>,
  { enabled = true } = {},
) => {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      isEditable(event.composedPath()[0])
    ) {
      return
    }
    if (Object.hasOwn(handlers, event.key)) {
      handlers[event.key](event)
    }
  })

  useEffect(() => {
    if (!enabled) {
      return
    }
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [enabled])
}

const isEditable = (target?: EventTarget) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea, select'))
