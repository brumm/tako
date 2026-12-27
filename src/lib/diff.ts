import type { ChangedFile } from './compare'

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

// Splits the output of git diff into files
export const parseGitDiff = (diff: string) =>
  diff
    .split(/^diff --git /m)
    .slice(1)
    .map((section): ChangedFile => {
      const patchStart = section.search(/^@@ /m)
      const header = patchStart === -1 ? section : section.slice(0, patchStart)
      const patch = patchStart === -1 ? undefined : section.slice(patchStart)
      const getPath = (prefix: string) => {
        const value = header.match(new RegExp(`^${prefix}(.+?)\\t?$`, 'm'))?.[1]
        return value && unquote(value)
      }

      const previousPath = getPath('rename from ')
      const oldPath = getPath('--- ')
      const newPath = getPath('\\+\\+\\+ ')
      const path =
        getPath('rename to ') ??
        [newPath, oldPath]
          .find((path) => path && path !== '/dev/null')
          ?.slice(2) ??
        getUnchangedPath(header)
      const isRemoved = /^deleted file mode/m.test(header)
      const isAdded = /^(?:new file mode|copy to )/m.test(header)

      return {
        path,
        previousPath,
        status: isRemoved
          ? 'removed'
          : isAdded
            ? 'added'
            : previousPath
              ? 'renamed'
              : 'modified',
        additions: patch?.match(/^\+/gm)?.length ?? 0,
        deletions: patch?.match(/^-/gm)?.length ?? 0,
        patch,
      }
    })

// Binary files and mode changes only name the path in "a/{path} b/{path}"
const getUnchangedPath = (header: string) => {
  const [line] = header.split('\n')
  const half = line.slice((line.length + 1) / 2)
  return unquote(half).slice(2)
}

// Git quotes paths with special characters and escapes their bytes in octal
const unquote = (path: string) => {
  if (!path.startsWith('"')) {
    return path
  }
  const escapes: Record<string, string> = { n: '\n', t: '\t', r: '\r' }
  const bytes = path
    .slice(1, -1)
    .replace(/\\([0-7]{3}|.)/g, (_, escape: string) =>
      escape.length === 3
        ? String.fromCharCode(parseInt(escape, 8))
        : (escapes[escape] ?? escape),
    )
  return new TextDecoder().decode(
    Uint8Array.from(bytes, (char) => char.charCodeAt(0)),
  )
}
