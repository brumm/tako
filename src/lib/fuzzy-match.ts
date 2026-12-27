export type FuzzyCandidate = {
  path: string
  lowerCasePath: string
  bonuses: Float32Array | null
}

export type FuzzyMatch = {
  path: string
  score: number
  positions: number[]
}

const SCORE_CONSECUTIVE = 1
const SCORE_SEGMENT_START = 0.9
const SCORE_WORD_START = 0.8
const SCORE_CAMEL_CASE = 0.7
const SCORE_EXTENSION_START = 0.6
const SCORE_BASENAME = 0.3
const PENALTY_OUTER_GAP = 0.005
const PENALTY_INNER_GAP = 0.01

export const createCandidates = (paths: string[]): FuzzyCandidate[] =>
  paths.map((path) => {
    const lowerCasePath = path.toLowerCase()
    return {
      path,
      // a few characters change length when lower cased, shifting positions
      lowerCasePath:
        lowerCasePath.length === path.length ? lowerCasePath : path,
      bonuses: null,
    }
  })

export const fuzzyMatch = (
  candidates: FuzzyCandidate[],
  query: string,
  limit: number,
): { matches: FuzzyMatch[]; total: number } => {
  const needle = query.replace(/\s+/g, '').toLowerCase()
  if (!needle) {
    return {
      matches: candidates
        .slice(0, limit)
        .map(({ path }) => ({ path, score: 0, positions: [] })),
      total: candidates.length,
    }
  }

  const scored: Array<{ candidate: FuzzyCandidate; score: number }> = []
  for (const candidate of candidates) {
    if (isSubsequence(needle, candidate.lowerCasePath)) {
      scored.push({ candidate, score: fillScores(needle, candidate) })
    }
  }
  scored.sort(
    (a, b) =>
      b.score - a.score || a.candidate.path.length - b.candidate.path.length,
  )

  return {
    matches: scored.slice(0, limit).map(({ candidate, score }) => ({
      path: candidate.path,
      score,
      positions: getPositions(needle, candidate),
    })),
    total: scored.length,
  }
}

const isSubsequence = (needle: string, haystack: string) => {
  let index = -1
  for (let n = 0; n < needle.length; n++) {
    index = haystack.indexOf(needle[n], index + 1)
    if (index === -1) {
      return false
    }
  }
  return true
}

const getBonuses = (candidate: FuzzyCandidate) => {
  if (candidate.bonuses) {
    return candidate.bonuses
  }
  const { path } = candidate
  const basenameStart = path.lastIndexOf('/') + 1
  const bonuses = new Float32Array(path.length)
  for (let index = 0; index < path.length; index++) {
    bonuses[index] =
      getBoundaryBonus(path[index - 1], path[index]) +
      (index >= basenameStart ? SCORE_BASENAME : 0)
  }
  candidate.bonuses = bonuses
  return bonuses
}

const getBoundaryBonus = (previous: string | undefined, current: string) => {
  if (previous === undefined || previous === '/') {
    return SCORE_SEGMENT_START
  }
  if (previous === '-' || previous === '_' || previous === ' ') {
    return SCORE_WORD_START
  }
  if (previous === '.') {
    return SCORE_EXTENSION_START
  }
  const isCamelCase =
    previous >= 'a' && previous <= 'z' && current >= 'A' && current <= 'Z'
  return isCamelCase ? SCORE_CAMEL_CASE : 0
}

// Dynamic programming after fzy (https://github.com/jhawthorn/fzy). Rows are
// needle characters, columns are path characters, buffers are shared between
// calls. `ending` holds the best score with this very character matched,
// `best` the best score up to here
let ending = new Float64Array(0)
let best = new Float64Array(0)

const fillScores = (needle: string, candidate: FuzzyCandidate) => {
  const { lowerCasePath } = candidate
  const bonuses = getBonuses(candidate)
  const width = lowerCasePath.length
  const basenameStart = lowerCasePath.lastIndexOf('/') + 1
  const size = needle.length * width
  if (ending.length < size) {
    ending = new Float64Array(size)
    best = new Float64Array(size)
  }

  for (let n = 0; n < needle.length; n++) {
    const code = needle.charCodeAt(n)
    const row = n * width
    const gap = n === needle.length - 1 ? PENALTY_OUTER_GAP : PENALTY_INNER_GAP
    let running = -Infinity

    for (let index = 0; index < width; index++) {
      let score = -Infinity
      if (lowerCasePath.charCodeAt(index) === code) {
        if (n === 0) {
          score = bonuses[index] - index * PENALTY_OUTER_GAP
        } else if (index > 0) {
          const diagonal = row - width + index - 1
          const basename = index >= basenameStart ? SCORE_BASENAME : 0
          score = Math.max(
            best[diagonal] + bonuses[index],
            ending[diagonal] + SCORE_CONSECUTIVE + basename,
          )
        }
      }
      running = Math.max(score, running - gap)
      ending[row + index] = score
      best[row + index] = running
    }
  }

  return best[size - 1]
}

const getPositions = (needle: string, candidate: FuzzyCandidate) => {
  fillScores(needle, candidate)
  const bonuses = getBonuses(candidate)
  const width = candidate.lowerCasePath.length
  const positions: number[] = []
  let mustMatch = false

  for (let n = needle.length - 1, index = width - 1; n >= 0; n--, index--) {
    const row = n * width
    while (
      ending[row + index] === -Infinity ||
      (!mustMatch && ending[row + index] !== best[row + index])
    ) {
      index--
    }
    positions.push(index)
    // the previous character has to be adjacent if this one scored for a run
    mustMatch =
      n > 0 &&
      ending[row + index] !== best[row - width + index - 1] + bonuses[index]
  }

  return positions.reverse()
}
