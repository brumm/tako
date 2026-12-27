import { describe, expect, it } from 'vitest'
import {
  frontmatterToCodeBlock,
  rewriteMarkdownHtml,
  toCodeBlock,
} from './markdown'

const rewrite = (html: string) =>
  new DOMParser().parseFromString(
    rewriteMarkdownHtml(
      html,
      { owner: 'brumm', repo: 'tako', ref: 'feat/x' },
      'docs/README.md',
    ),
    'text/html',
  ).body

const getHref = (href: string) =>
  rewrite(`<a href="${href}">x</a>`).querySelector('a')!.getAttribute('href')

describe('rewriteMarkdownHtml', () => {
  it('resolves relative links to blob urls', () => {
    expect(getHref('a.md#top')).toBe('/brumm/tako/blob/feat/x/docs/a.md#top')
    expect(getHref('../b c.md')).toBe('/brumm/tako/blob/feat/x/b%20c.md')
    expect(getHref('/src/a.ts')).toBe('/brumm/tako/blob/feat/x/src/a.ts')
  })

  it('leaves anchors and external links alone', () => {
    for (const url of ['#top', 'https://x.com', '//x.com/a', 'mailto:a@b.c']) {
      expect(getHref(url)).toBe(url)
    }
  })

  it('marks repository links with their path', () => {
    const link = rewrite('<a href="../b%20c.md?plain=1">x</a>')
    expect(link.firstElementChild!.getAttribute('data-repo-path')).toBe(
      'b c.md',
    )
  })

  it('resolves srcset candidates', () => {
    const image = rewrite('<img srcset="a.png 1x, https://x.com/b.png 2x">')
    expect(image.firstElementChild!.getAttribute('srcset')).toBe(
      'https://github.com/brumm/tako/raw/feat/x/docs/a.png 1x, https://x.com/b.png 2x',
    )
  })

  it('adds github style anchors to headings', () => {
    const headings = rewrite("<h1>What's new?</h1><h2>API</h2><h2>API</h2>")
    expect(
      [...headings.children].map((heading) =>
        heading.getAttribute('data-anchor'),
      ),
    ).toEqual(['whats-new', 'api', 'api-1'])
  })
})

it('fences code containing fences', () => {
  expect(toCodeBlock('```js\n```', 'md')).toBe('````md\n```js\n```\n````')
})

it('shows frontmatter as yaml', () => {
  expect(frontmatterToCodeBlock('---\na: 1\n---\n# Hi')).toBe(
    '```yaml\na: 1\n```\n\n# Hi',
  )
  const withoutFrontmatter = '# Hi\n---\na\n---\n'
  expect(frontmatterToCodeBlock(withoutFrontmatter)).toBe(withoutFrontmatter)
})
