// Looks like the one in GitHub's "Go to file"
export const KeybindingHint = ({ children }: { children: string }) => (
  <kbd
    aria-hidden="true"
    className="d-inline-flex flex-items-center flex-justify-center color-fg-muted text-normal"
    style={{
      minWidth: 20,
      height: 20,
      padding: 4,
      border: '1px solid var(--borderColor-default)',
      borderRadius: 'var(--borderRadius-medium)',
      background: 'none',
      boxShadow: 'none',
      fontFamily: 'inherit',
      fontSize: 12,
      lineHeight: '10px',
    }}
  >
    {children}
  </kbd>
)
