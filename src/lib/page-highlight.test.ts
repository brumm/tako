import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { server } from '../test/setup'
import { fetchPageHighlight } from './page-highlight'

const repository = { owner: 'brumm', repo: 'tako', ref: 'feat/x' }

const respond = (body: string, status = 200) =>
  server.use(
    http.get('https://github.com/brumm/tako/blob/feat/x/a%20b/c.ts', () =>
      HttpResponse.text(body, { status }),
    ),
  )
const styledBlob = (
  rawLines: unknown,
  stylingDirectives: unknown,
  colorizedLines: unknown = null,
) =>
  respond(
    `<html><script type="application/json" data-target="react-app.embeddedData">${JSON.stringify(
      {
        payload: {
          'codeViewBlobLayoutRoute.StyledBlob': {
            rawLines,
            stylingDirectives,
            colorizedLines,
          },
        },
      },
    )}</script></html>`,
  )
const highlight = () => fetchPageHighlight(repository, 'a b/c.ts')

it('applies nested ranges and escapes the text', async () => {
  styledBlob(
    ['', 'a "<b>" & c', 'plain'],
    [
      [],
      [
        [2, 7, 'pl-s'],
        [2, 3, 'pl-pds'],
        [6, 7, 'pl-pds'],
        [10, 11, 'pl-k'],
      ],
      null,
    ],
  )
  expect(await highlight()).toEqual({
    text: '\na "<b>" & c\nplain',
    html:
      '<pre>\na <span class="pl-s"><span class="pl-pds">&quot;</span>&lt;b>' +
      '<span class="pl-pds">&quot;</span></span> &amp; ' +
      '<span class="pl-k">c</span>\nplain</pre>',
  })
})

it('takes lines that are html already', async () => {
  styledBlob(['a < 1', ''], null, ['<span class="pl-s1">a</span> &lt; 1', ''])
  expect(await highlight()).toEqual({
    text: 'a < 1',
    html: '<pre><span class="pl-s1">a</span> &lt; 1\n</pre>',
  })

  styledBlob(['a', 'b'], null, ['a'])
  expect(await highlight()).toBeNull()
})

it('keeps offsets behind emoji and closes ranges at the end of a line', async () => {
  styledBlob(
    ['👩 x'],
    [
      [
        [0, 9, 'pl-s'],
        [3, 4, 'pl-k'],
      ],
    ],
  )
  expect((await highlight())?.html).toBe(
    '<pre><span class="pl-s">👩 <span class="pl-k">x</span></span></pre>',
  )
})

it('resolves to null for files GitHub does not show', async () => {
  styledBlob(null, null)
  expect(await highlight()).toBeNull()
})

it('rejects when the page is missing or has changed', async () => {
  respond('<html></html>')
  await expect(highlight()).rejects.toThrow('No data')
  respond('', 429)
  await expect(highlight()).rejects.toMatchObject({ status: 429 })
})
