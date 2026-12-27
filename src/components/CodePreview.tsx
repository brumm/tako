export const CodePreview = ({
  text,
  html,
}: {
  text: string
  html?: string
}) => {
  const lineCount = text.trimEnd().split('\n').length

  return (
    <div className="d-flex p-3 gap-3 overflow-auto width-full">
      <pre className="color-fg-subtle text-right">
        {Array.from({ length: lineCount }, (_, index) => (
          <div key={index} data-line={index + 1}>
            {index + 1}
          </div>
        ))}
      </pre>
      {html ? (
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre>{text}</pre>
      )}
    </div>
  )
}
