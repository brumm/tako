import type { Octokit } from '@octokit/rest'
import invariant from 'tiny-invariant'
import { fetchBlame } from './blame'
import { fetchComparison } from './compare'
import { getExtension } from './file-kind'
import { fetchLatestCommit } from './latest-commit'
import {
  canRenderMarkdown,
  frontmatterToCodeBlock,
  rewriteMarkdownHtml,
  toCodeBlock,
} from './markdown'
import { renderPageMarkdown } from './page-source'
import { fetchRawFile } from './raw-file'
import { fetchRefs } from './refs'
import { fetchRepoPaths } from './repo-paths'
import { createTreeEntriesFetcher, resolveSymlink } from './repo-tree'
import { resolveRepository } from './repository'
import type { Source } from './source'

export const createApiSource = (client: Octokit): Source => ({
  hasFileMetadata: true,
  resolveRepository: (...args) => resolveRepository(client, ...args),
  fetchTreeEntries: createTreeEntriesFetcher(client),
  resolveSymlink: (...args) => resolveSymlink(client, ...args),
  fetchLatestCommit: (...args) => fetchLatestCommit(client, ...args),
  fetchRepoPaths: (...args) => fetchRepoPaths(client, ...args),
  fetchRawFile: (...args) => fetchRawFile(client, ...args),
  fetchBlame: (...args) => fetchBlame(client, ...args),
  fetchComparison: (...args) => fetchComparison(client, ...args),
  fetchRefs: (...args) => fetchRefs(client, ...args),
  renderMarkdown: async (...args) => {
    try {
      return await renderPageMarkdown(...args)
    } catch {
      return await renderMarkdown(client, ...args)
    }
  },
  highlightCode: async (repository, path, text) => {
    const { data } = await client.markdown.render({
      text: toCodeBlock(text, getExtension(path)),
      context: `${repository.owner}/${repository.repo}`,
    })
    return data
  },
})

const renderMarkdown = async (
  client: Octokit,
  ...[repository, path, getText]: Parameters<Source['renderMarkdown']>
) => {
  const text = await getText()
  invariant(text && canRenderMarkdown(text), `Can't render markdown: ${path}`)
  const { data } = await client.markdown.render({
    text: frontmatterToCodeBlock(text),
    mode: 'gfm',
    context: `${repository.owner}/${repository.repo}`,
  })
  return rewriteMarkdownHtml(data, repository, path)
}
