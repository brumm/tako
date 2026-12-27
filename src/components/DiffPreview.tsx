import { useMemo } from 'react'
import { useFileChange } from '../hooks/useComparison'
import type { ChangedFile } from '../lib/compare'
import { DiffBlock, DiffKind, parsePatch } from '../lib/diff'
import { compareUrl } from '../lib/repo-urls'
import { useTakoStore } from '../store'
import type { PreviewFile } from '../types'
import { useTako } from './Tako'

const COLORS: Record<DiffKind, { line?: string; number?: string }> = {
  context: {},
  addition: {
    line: 'var(--diffBlob-additionLine-bgColor, var(--bgColor-success-muted))',
    number: 'var(--diffBlob-additionNum-bgColor, var(--bgColor-success-muted))',
  },
  deletion: {
    line: 'var(--diffBlob-deletionLine-bgColor, var(--bgColor-danger-muted))',
    number: 'var(--diffBlob-deletionNum-bgColor, var(--bgColor-danger-muted))',
  },
  hunk: {
    line: 'var(--diffBlob-hunkLine-bgColor, var(--bgColor-accent-muted))',
    number: 'var(--diffBlob-hunkNum-bgColor-rest, var(--bgColor-accent-muted))',
  },
  note: {},
}

const MARKERS: Partial<Record<DiffKind, string>> = {
  addition: '+',
  deletion: '-',
}

export const DiffPreview = ({ file }: { file: PreviewFile }) => {
  const { change } = useFileChange(file)

  if (!change) {
    return null
  }
  return change.patch ? (
    <Diff patch={change.patch} previousPath={change.previousPath} />
  ) : (
    <MissingPatch change={change} />
  )
}

const Diff = ({
  patch,
  previousPath,
}: {
  patch: string
  previousPath?: string
}) => {
  const blocks = useMemo(() => parsePatch(patch), [patch])
  const lastLine = Math.max(
    ...blocks.flatMap(({ oldLines, newLines }) => [
      oldLines.at(-1) ?? 0,
      newLines.at(-1) ?? 0,
    ]),
  )
  const numberWidth = `calc(${String(lastLine).length}ch + 16px)`

  return (
    <div className="d-flex flex-column width-full min-width-0">
      {previousPath && (
        <div className="px-3 py-2 f6 color-fg-muted border-bottom">
          Renamed from <span className="text-mono">{previousPath}</span>
        </div>
      )}
      <div
        data-diff
        className="overflow-auto text-mono flex-auto"
        style={{ fontSize: 12, lineHeight: '20px' }}
      >
        <div
          style={{ width: 'max-content', minWidth: '100%', whiteSpace: 'pre' }}
        >
          {blocks.map((block, index) => (
            <Block key={index} block={block} numberWidth={numberWidth} />
          ))}
        </div>
      </div>
    </div>
  )
}

// One text node per column keeps patches with thousands of lines fast
const Block = ({
  block: { kind, oldLines, newLines, lines },
  numberWidth,
}: {
  block: DiffBlock
  numberWidth: string
}) => {
  const { line, number } = COLORS[kind]
  const marker = MARKERS[kind]

  return (
    <div
      data-diff-kind={kind}
      className="d-flex"
      style={{ backgroundColor: line }}
    >
      <div
        className="d-flex flex-shrink-0 color-fg-muted text-right"
        style={{
          position: 'sticky',
          left: 0,
          userSelect: 'none',
          // the number colors are translucent in some themes
          background: `linear-gradient(${number ?? 'transparent'}, ${number ?? 'transparent'}), var(--bgColor-default)`,
        }}
      >
        <div className="px-2" style={{ width: numberWidth }}>
          {oldLines.join('\n')}
        </div>
        <div className="px-2" style={{ width: numberWidth }}>
          {newLines.join('\n')}
        </div>
      </div>
      <div
        className="flex-shrink-0 text-center"
        style={{ width: 20, userSelect: 'none' }}
      >
        {marker && lines.map(() => marker).join('\n')}
      </div>
      <div
        className={
          kind === 'hunk' || kind === 'note' ? 'pr-3 color-fg-muted' : 'pr-3'
        }
      >
        {lines.join('\n')}
      </div>
    </div>
  )
}

const MissingPatch = ({ change }: { change: ChangedFile }) => {
  const { pageRepository } = useTako()
  const base = useTakoStore((state) => state.compareBase)

  return (
    <div className="d-flex flex-column gap-2 flex-items-center flex-justify-center width-full p-3 text-center">
      <div>{getMissingPatchReason(change)}</div>
      {base !== null && (
        <a className="btn btn-sm" href={compareUrl(pageRepository, base)}>
          Open comparison on GitHub
        </a>
      )}
    </div>
  )
}

const getMissingPatchReason = ({
  status,
  previousPath,
  additions,
  deletions,
}: ChangedFile) => {
  if (additions + deletions > 0) {
    return 'GitHub leaves out diffs this large'
  }
  return status === 'renamed'
    ? `Renamed without changes from ${previousPath}`
    : 'No text diff, the file is binary, empty or only changed its mode'
}
