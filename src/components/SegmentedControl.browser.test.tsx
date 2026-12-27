import { render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { SegmentedControl } from './SegmentedControl'

const Example = () => {
  const [value, setValue] = useState('a')
  return (
    <SegmentedControl
      label="Example"
      segments={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
      value={value}
      onChange={setValue}
    />
  )
}

it('looks the same however a segment got selected', async () => {
  render(<Example />)
  const getStyles = () =>
    screen.getAllByRole('button').map((button) => {
      const { borderColor, background, fontWeight } = getComputedStyle(button)
      return { borderColor, background, fontWeight }
    })
  const initialStyles = getStyles()

  for (const name of ['b', 'c', 'a']) {
    await userEvent.click(screen.getByRole('button', { name }))
  }
  expect(getStyles()).toEqual(initialStyles)
})
