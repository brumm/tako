import { expect, it } from 'vitest'
import { highlight } from './highlight'

const toText = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html').querySelector('pre')!
    .textContent

it('uses the classes of GitHub themes', () => {
  const html = highlight('const a = "b" // c', 'ts')!
  expect(html).toContain('<span class="pl-k">const</span>')
  expect(html).toContain('<span class="pl-s">&quot;b&quot;</span>')
  expect(html).toContain('<span class="pl-c">// c</span>')
  expect(html).not.toContain('hljs')
})

it('drops leading blank lines but keeps the rest of the text', () => {
  const html = highlight('\n  \n<a href="x">&amp;</a>\n\n<b/>\n', 'html')!
  expect(toText(html)).toBe('<a href="x">&amp;</a>\n\n<b/>\n')
})

it('knows files by extension or name', () => {
  for (const language of ['Dockerfile', 'Makefile', 'mts', 'vue', 'py']) {
    expect(highlight('a', language)).not.toBeNull()
  }
  expect(highlight('a', 'LICENSE')).toBeNull()
})
