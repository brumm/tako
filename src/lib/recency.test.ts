import { describe, expect, it } from 'vitest'
import { getRecency, getRecencyColor } from './recency'

const now = new Date('2026-06-01T00:00:00Z').getTime()

describe('getRecency', () => {
  it('fades from now to a year ago', () => {
    expect(getRecency('2026-06-01T00:00:00Z', now)).toBe(1)
    expect(getRecency('2027-01-01T00:00:00Z', now)).toBe(1)
    expect(getRecency('2020-01-01T00:00:00Z', now)).toBe(0)

    const week = getRecency('2026-05-25T00:00:00Z', now)
    const month = getRecency('2026-05-01T00:00:00Z', now)
    expect(week).toBeGreaterThan(month)
    expect(month).toBeGreaterThan(0)
  })

  it('has no color when cold', () => {
    expect(getRecencyColor('2026-06-01T00:00:00Z', now)).toContain('20%')
    expect(getRecencyColor('2020-01-01T00:00:00Z', now)).toBeUndefined()
  })
})
