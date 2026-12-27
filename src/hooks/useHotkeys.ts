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
      isOffLimits(event.composedPath()[0])
    ) {
      return
    }
    if (Object.hasOwn(handlers, event.key)) {
      handlers[event.key](event)
      if (event.defaultPrevented) {
        event.stopPropagation()
      }
    }
  })

  useEffect(() => {
    if (!enabled) {
      return
    }
    const listener = (event: KeyboardEvent) => handleKeyDown(event)
    // GitHub swallows single letter keys on the document, so get in first
    window.addEventListener('keydown', listener, { capture: true })
    return () =>
      window.removeEventListener('keydown', listener, { capture: true })
  }, [enabled])
}

const isOffLimits = (target?: EventTarget) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.matches('input, textarea, select') ||
    target.closest('dialog, [role=dialog], [popover]') !== null)
