import { CSSProperties, ReactNode } from 'react'

// GitHub's own group classes only exist on some of its pages. The background
// shows through the gaps as dividers
export const ButtonGroup = ({ children }: { children: ReactNode }) => (
  <div
    className="d-inline-flex flex-shrink-0 overflow-hidden"
    style={{
      gap: 1,
      height: 28,
      border: '1px solid var(--button-default-borderColor-rest)',
      borderRadius: 'var(--borderRadius-medium)',
      background: 'var(--button-default-borderColor-rest)',
    }}
  >
    {children}
  </div>
)

// for the buttons and links inside
export const groupItemProps: { className: string; style: CSSProperties } = {
  className:
    'btn btn-sm border-0 rounded-0 d-flex flex-items-center color-fg-muted',
  style: { height: '100%', padding: '0 6px', boxShadow: 'none' },
}
