// Mermaid's flowchart syntax for CodeMirror: a small stream tokenizer, and its colours in the window's roles.
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

type State = { closers: string[]; label: boolean; comment: boolean; body: boolean }

const KEYWORD = /^(?:flowchart|graph|subgraph|end|classDef|class|style|linkStyle|click|direction|LR|RL|TB|TD|BT)\b/
const LINK = /^(?:[<xo]?(?:-{2,}|={2,}|-\.+-|~{3,})[>xo]?)/
const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}' }

/** Comments and the context block, keywords, node ids, the words in shapes and on links, the links themselves. */
const mermaid = StreamLanguage.define<State>({
  name: 'mermaid',
  startState: () => ({ closers: [], label: false, comment: false, body: false }),
  token(stream, state) {
    // Inside a shape: its words, up to its closing bracket; a quoted text whole.
    if (state.closers.length > 0) {
      if (stream.eat('"')) {
        stream.skipTo('"') ? stream.next() : stream.skipToEnd()
        return 'string'
      }
      const c = stream.next()
      if (c && c === state.closers[state.closers.length - 1]) {
        state.closers.pop()
        return 'bracket'
      }
      if (c && c in OPEN) state.closers.push(OPEN[c])
      return 'string'
    }
    if (state.label) {
      if (stream.skipTo('|')) stream.next()
      else stream.skipToEnd()
      state.label = false
      return 'labelName'
    }
    if (stream.sol()) state.comment = false
    if (stream.sol() && !state.body && stream.match(/^\s*%%\s?[a-zA-Z][\w-]*\s*:/)) {
      // The context's key; its value reads as the comment it is.
      state.comment = true
      return 'meta'
    }
    if (stream.eatSpace()) return null
    if (state.comment) {
      stream.skipToEnd()
      state.comment = false
      return 'comment'
    }
    if (stream.match('%%')) {
      stream.skipToEnd()
      return 'comment'
    }
    if (stream.match(KEYWORD)) {
      // The diagram begins: a `%% key:` below is a plain comment, not the context.
      state.body = true
      return 'keyword'
    }
    if (stream.match(/^:::[\w-]+/)) return 'className'
    if (stream.match(LINK)) {
      if (stream.peek() === '|') {
        stream.next()
        state.label = true
      }
      return 'operator'
    }
    if (stream.match(/^[\p{L}\p{N}_]+(?:-(?![-.>=])[\p{L}\p{N}_]+)*/u)) {
      const next = stream.peek()
      if (next && next in OPEN) {
        state.closers.push(OPEN[stream.next()!])
        while (stream.peek() && stream.peek()! in OPEN) state.closers.push(OPEN[stream.next()!])
      }
      return 'variableName'
    }
    if (stream.eat('"')) {
      stream.skipTo('"') ? stream.next() : stream.skipToEnd()
      return 'string'
    }
    stream.next()
    return 'punctuation'
  },
  languageData: { commentTokens: { line: '%%' } },
})

/** Sober on purpose: the ids in the default ink, the shapes' words strong, keywords in the accent, the rest receding. */
const style = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--accent-text)' },
  { tag: tags.meta, color: 'var(--accent-text)' },
  { tag: tags.comment, color: 'var(--text-faint)' },
  { tag: tags.string, color: 'var(--text-strong)' },
  { tag: tags.bracket, color: 'var(--text-muted)' },
  { tag: tags.labelName, color: 'var(--text-subtle)', fontStyle: 'italic' },
  { tag: tags.operator, color: 'var(--text-muted)' },
  { tag: tags.className, color: 'var(--text-muted)' },
  { tag: tags.variableName, color: 'var(--text-default)' },
  { tag: tags.punctuation, color: 'var(--text-muted)' },
])

export const mermaidSyntax = [mermaid, syntaxHighlighting(style)]
