const DAY = 1_000 * 60 * 60 * 24
const COLD_AFTER_DAYS = 365
const MAX_TINT_PERCENT = 20

// 1 for just now, 0 for a year or older, logarithmic so that recent
// differences stand out
export const getRecency = (date: string, now = Date.now()) => {
  const days = Math.max(0, (now - new Date(date).getTime()) / DAY)
  return Math.max(0, 1 - Math.log1p(days) / Math.log1p(COLD_AFTER_DAYS))
}

export const getRecencyColor = (date: string, now?: number) => {
  const percent = Math.round(getRecency(date, now) * MAX_TINT_PERCENT)
  return percent > 0
    ? `color-mix(in srgb, var(--bgColor-attention-emphasis, #bf8700) ${percent}%, transparent)`
    : undefined
}
