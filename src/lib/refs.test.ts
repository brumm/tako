import { Octokit } from '@octokit/rest'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchRefs, getBaseCandidates } from './refs'

const repository = { owner: 'brumm', repo: 'tako', ref: 'main' }

describe('refs', () => {
  it('suggests the last release on the default branch', async () => {
    const refs = await fetchRefs(new Octokit(), repository)
    expect(getBaseCandidates(refs, 'main')).toEqual([
      'v1.0.0',
      'feature/x',
      'v2.0.0-beta.1',
    ])
  })

  it('suggests the default branch everywhere else', async () => {
    const refs = await fetchRefs(new Octokit(), repository)
    expect(getBaseCandidates(refs, 'feature/x')[0]).toBe('main')
  })

  it('falls back to the api', async () => {
    const url = 'https://api.github.com/repos/brumm/tako'
    server.use(
      http.get('https://github.com/brumm/tako/refs', () =>
        HttpResponse.html('<html></html>'),
      ),
      http.get(url, () => HttpResponse.json({ default_branch: 'dev' })),
      http.get(`${url}/branches`, () => HttpResponse.json([{ name: 'dev' }])),
      http.get(`${url}/tags`, () => HttpResponse.json([{ name: 'v1' }])),
    )
    expect(await fetchRefs(new Octokit(), repository)).toEqual({
      defaultBranch: 'dev',
      branches: ['dev'],
      tags: ['v1'],
    })
  })
})
