import { expect, it } from 'vitest'
import { formatBytes } from './format-bytes'

it.each([
  [0, '0 B'],
  [1023, '1023 B'],
  [1024, '1 KB'],
  [1229, '1.2 KB'],
  [20934, '20 KB'],
  [1024 * 1024 - 1, '1 MB'],
  [3121747, '3 MB'],
])('formats %d as %s', (bytes, expected) => {
  expect(formatBytes(bytes)).toBe(expected)
})
