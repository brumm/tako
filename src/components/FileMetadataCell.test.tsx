import { Octokit } from '@octokit/rest'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { createApiSource } from '../lib/api-source'
import { pageSource } from '../lib/page-source'
import { FileMetadataCell } from './FileMetadataCell'
import { TakoProvider } from './Tako'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

it('only takes up space when the source has metadata', () => {
  const { rerender } = render(
    <TakoProvider source={pageSource} repository={repository}>
      <FileMetadataCell />
    </TakoProvider>,
  )
  expect(screen.queryByRole('gridcell')).not.toBeInTheDocument()

  rerender(
    <TakoProvider
      source={createApiSource(new Octokit())}
      repository={repository}
    >
      <FileMetadataCell />
    </TakoProvider>,
  )
  expect(screen.getByRole('gridcell')).toBeInTheDocument()
})
