import { useCallback, useMemo, useState } from 'react'
import { useBlame } from '../hooks/useBlame'
import { useTakoStore } from '../store'
import { BlameGutter } from './BlameGutter'

const LINE_HEIGHT = 20
const FADE_DURATION = 150
// Rendering the text twice is noticeable beyond that
const MAX_FADE_LENGTH = 200_000

export const CodePreview = ({
  text,
  html,
}: {
  text: string
  html?: string
}) => {
  const path = useTakoStore((state) => state.previewedFile?.path)
  const isBlameVisible = useTakoStore((state) => state.isBlameVisible)
  const blameQuery = useBlame(path ?? '', { enabled: isBlameVisible && !!path })
  const lineCount = text.trimEnd().split('\n').length
  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount }, (_, index) => index + 1).join('\n'),
    [lineCount],
  )

  return (
    <div className="d-flex flex-column width-full min-width-0">
      {isBlameVisible && blameQuery.isError && (
        <div className="px-3 py-2 f6 color-fg-muted border-bottom">
          Blame isn&apos;t available for this file
        </div>
      )}
      <div
        data-code-preview
        className="overflow-auto text-mono flex-auto py-3"
        style={{ fontSize: 12, lineHeight: `${LINE_HEIGHT}px` }}
      >
        <div
          className="d-flex position-relative"
          style={{ width: 'max-content', minWidth: '100%', whiteSpace: 'pre' }}
        >
          <div
            data-line-highlight
            className="position-absolute width-full"
            style={{
              left: 0,
              height: LINE_HEIGHT,
              opacity: 0,
              backgroundColor: 'var(--bgColor-attention-muted, #fff8c5)',
            }}
          />
          <div
            className="d-flex flex-shrink-0"
            style={{
              position: 'sticky',
              left: 0,
              zIndex: 1,
              background: 'var(--bgColor-default)',
            }}
          >
            {isBlameVisible && blameQuery.data && (
              <BlameGutter
                ranges={blameQuery.data}
                lineCount={lineCount}
                lineHeight={LINE_HEIGHT}
              />
            )}
            <div
              data-line-numbers
              aria-hidden="true"
              className="color-fg-subtle text-right px-3"
              style={{ userSelect: 'none' }}
            >
              {lineNumbers}
            </div>
          </div>
          <Code key={text} text={text} html={html} />
        </div>
      </div>
    </div>
  )
}

const Code = ({ text, html }: { text: string; html?: string }) => {
  const highlightedLines = useMemo(
    () => html && getHighlightedLines(html, text),
    [html, text],
  )
  // Colors that arrive after the text fade in. The plain text fades out above
  // them, fading both would dim the code halfway through
  const [isPlainTextVisible, setPlainTextVisible] = useState(
    !highlightedLines && text.length <= MAX_FADE_LENGTH,
  )
  const fadeOut = useCallback((element: HTMLElement | null) => {
    const animation = element?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_DURATION,
      easing: 'ease-out',
      fill: 'forwards',
    })
    animation?.addEventListener('finish', () => setPlainTextVisible(false))
    return () => animation?.cancel()
  }, [])

  if (!highlightedLines) {
    return (
      <div data-code className="position-relative pr-3">
        {text}
      </div>
    )
  }
  return (
    <div className="position-relative">
      <div
        data-code
        className="highlight pr-3"
        dangerouslySetInnerHTML={{ __html: highlightedLines }}
      />
      {isPlainTextVisible && (
        <div
          ref={fadeOut}
          data-fading-text
          aria-hidden="true"
          className="position-absolute top-0 left-0"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {text}
        </div>
      )}
    </div>
  )
}

export const scrollToLine = (line: number) => {
  const container = document.querySelector('[data-code-preview]')
  const highlight = container?.querySelector<HTMLElement>(
    '[data-line-highlight]',
  )
  if (!container || !highlight) {
    return false
  }

  const top = (line - 1) * LINE_HEIGHT
  container.scrollTo({ top: Math.max(0, top - container.clientHeight / 3) })
  highlight.style.top = `${top}px`
  highlight.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 2_000,
    easing: 'ease-in',
  })
  return true
}

// GitHub drops leading blank lines, which would shift code against the gutters
const getHighlightedLines = (html: string, text: string) => {
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  const code = (body.querySelector('pre') ?? body).innerHTML
  const leadingBlankLines = /^(?:[ \t\r]*\n)+/
  const [blankLines = ''] = text.match(leadingBlankLines) ?? []
  return blankLines + code.replace(leadingBlankLines, '')
}
