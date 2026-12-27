export type DiffKind = 'context' | 'addition' | 'deletion' | 'hunk' | 'note'

// Consecutive lines of the same kind
export type DiffBlock = {
  kind: DiffKind
  oldLines: number[]
  newLines: number[]
  lines: string[]
}

const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/

const KINDS: Record<string, DiffKind | undefined> = {
  '+': 'addition',
  '-': 'deletion',
  '\\': 'note',
}

export const parsePatch = (patch: string) => {
  const blocks: DiffBlock[] = []
  let oldLine = 0
  let newLine = 0

  for (const line of patch.replace(/\n$/, '').split('\n')) {
    const header = line.match(HUNK_HEADER)
    const kind = header ? 'hunk' : (KINDS[line[0]] ?? 'context')

    let block = blocks.at(-1)
    if (block?.kind !== kind || header) {
      block = { kind, oldLines: [], newLines: [], lines: [] }
      blocks.push(block)
    }

    if (header) {
      oldLine = Number(header[1])
      newLine = Number(header[2])
      block.lines.push(line)
      continue
    }
    if (kind === 'context' || kind === 'deletion') {
      block.oldLines.push(oldLine++)
    }
    if (kind === 'context' || kind === 'addition') {
      block.newLines.push(newLine++)
    }
    block.lines.push(line.slice(1))
  }

  return blocks
}
