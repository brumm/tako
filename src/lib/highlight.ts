import hljs from 'highlight.js/lib/common'
import clojure from 'highlight.js/lib/languages/clojure'
import cmake from 'highlight.js/lib/languages/cmake'
import dart from 'highlight.js/lib/languages/dart'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import elixir from 'highlight.js/lib/languages/elixir'
import erlang from 'highlight.js/lib/languages/erlang'
import groovy from 'highlight.js/lib/languages/groovy'
import haskell from 'highlight.js/lib/languages/haskell'
import julia from 'highlight.js/lib/languages/julia'
import nix from 'highlight.js/lib/languages/nix'
import ocaml from 'highlight.js/lib/languages/ocaml'
import powershell from 'highlight.js/lib/languages/powershell'
import protobuf from 'highlight.js/lib/languages/protobuf'
import scala from 'highlight.js/lib/languages/scala'

const EXTRA_LANGUAGES = {
  clojure,
  cmake,
  dart,
  dockerfile,
  elixir,
  erlang,
  groovy,
  haskell,
  julia,
  nix,
  ocaml,
  powershell,
  protobuf,
  scala,
}
for (const [name, language] of Object.entries(EXTRA_LANGUAGES)) {
  hljs.registerLanguage(name, language)
}
hljs.registerAliases(['vue', 'svelte', 'astro'], { languageName: 'xml' })
hljs.registerAliases(['mts', 'cts'], { languageName: 'typescript' })
hljs.registerAliases(['jsonl', 'webmanifest'], { languageName: 'json' })
hljs.registerAliases(['proto'], { languageName: 'protobuf' })
hljs.registerAliases(['tf', 'editorconfig', 'gitconfig'], {
  languageName: 'ini',
})

// highlight.js scopes to the prettylights classes GitHub's themes style
const CLASS_NAMES: Record<string, string> = {
  addition: 'pl-mi1',
  attr: 'pl-c1',
  attribute: 'pl-c1',
  built_in: 'pl-c1',
  bullet: 'pl-ml',
  char: 'pl-cce',
  code: 'pl-c1',
  comment: 'pl-c',
  deletion: 'pl-md',
  doctag: 'pl-k',
  emphasis: 'pl-mi',
  keyword: 'pl-k',
  link: 'pl-corl',
  literal: 'pl-c1',
  meta: 'pl-k',
  name: 'pl-ent',
  number: 'pl-c1',
  operator: 'pl-k',
  property: 'pl-c1',
  quote: 'pl-ent',
  regexp: 'pl-sr',
  section: 'pl-mh',
  'selector-attr': 'pl-e',
  'selector-class': 'pl-e',
  'selector-id': 'pl-e',
  'selector-pseudo': 'pl-e',
  'selector-tag': 'pl-ent',
  string: 'pl-s',
  strong: 'pl-mb',
  subst: 'pl-s1',
  symbol: 'pl-c1',
  'template-tag': 'pl-k',
  'template-variable': 'pl-smi',
  title: 'pl-en',
  type: 'pl-smi',
  variable: 'pl-smi',
}

// Same shape as GitHub's own highlighter, which drops leading blank lines
export const highlight = (text: string, language: string) => {
  if (!hljs.getLanguage(language)) {
    return null
  }
  const { value } = hljs.highlight(text.replace(/^(?:[ \t\r]*\n)+/, ''), {
    language,
    ignoreIllegals: true,
  })
  const html = value.replace(/class="([^"]*)"/g, (_, names: string) => {
    const [scope] = names.split(' ')
    return `class="${CLASS_NAMES[scope.replace(/^hljs-/, '')] ?? ''}"`
  })
  return `<div class="highlight"><pre>${html}</pre></div>`
}
