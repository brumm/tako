const UNITS = ['B', 'KB', 'MB', 'GB']

export const formatBytes = (bytes: number) => {
  let value = bytes
  let unit = 0
  while (Math.round(value) >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit++
  }
  const digits = unit > 0 && value < 10 ? 1 : 0
  return `${Number(value.toFixed(digits))} ${UNITS[unit]}`
}
