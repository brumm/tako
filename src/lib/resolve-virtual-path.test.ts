import { Octokit } from '@octokit/rest'
import { createApiSource } from './api-source'
import { describe, expect, it } from 'vitest'
import { mockRepoObjects } from '../test/mocks/github'
import { resolveVirtualPath } from './resolve-virtual-path'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }
const resolve = (virtualPath: string, rootPath?: string) =>
  resolveVirtualPath(
    { source: createApiSource(new Octokit()), repository },
    virtualPath,
    rootPath,
  )

const entry = (path: string, type: string, mode: number) => ({
  name: path.split('/').pop(),
  path,
  type,
  mode,
  oid: `${path}-oid`,
  submodule:
    type === 'commit' ? { gitUrl: 'git@github.com:other/sub.git' } : null,
})

mockRepoObjects.virtual = {
  __typename: 'Tree',
  oid: 'virtual-oid',
  entries: [
    entry('virtual/sub', 'commit', 57344),
    entry('virtual/link', 'blob', 40960),
  ],
}
mockRepoObjects['virtual/link'] = {
  __typename: 'Blob',
  oid: 'l',
  text: '../src',
}

describe('resolveVirtualPath', () => {
  it('finds files', async () => {
    expect(await resolve('README.md')).toMatchObject({
      path: 'README.md',
      virtualPath: 'README.md',
      repository,
    })
    expect(await resolve('src/index.ts', 'src')).toMatchObject({
      path: 'src/index.ts',
    })
  })

  it('follows symlinks and submodules', async () => {
    expect(await resolve('virtual/link/index.ts', 'virtual')).toMatchObject({
      path: 'src/index.ts',
      virtualPath: 'virtual/link/index.ts',
      repository,
    })
    expect(await resolve('virtual/sub/src/index.ts', 'virtual')).toMatchObject({
      path: 'src/index.ts',
      virtualPath: 'virtual/sub/src/index.ts',
      repository: { owner: 'other', repo: 'sub', ref: 'virtual/sub-oid' },
    })
  })

  it('returns null for directories and missing files', async () => {
    expect(await resolve('src')).toBeNull()
    expect(await resolve('nope.md')).toBeNull()
    expect(await resolve('README.md/nope')).toBeNull()
  })
})
