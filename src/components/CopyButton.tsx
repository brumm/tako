import { JSX, useState } from 'react'
import { CheckIcon, CopyIcon } from './icons'
import { Tooltip } from './Tooltip'

export const CopyButton = ({
  label,
  text,
  ...props
}: { label: string; text: string } & JSX.IntrinsicElements['button']) => {
  const [isCopied, setIsCopied] = useState(false)
  const currentLabel = isCopied ? 'Copied!' : label

  return (
    <Tooltip label={currentLabel}>
      <button
        type="button"
        {...props}
        aria-label={currentLabel}
        onClick={async () => {
          await navigator.clipboard.writeText(text)
          setIsCopied(true)
          setTimeout(() => setIsCopied(false), 1_500)
        }}
      >
        {isCopied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </Tooltip>
  )
}
