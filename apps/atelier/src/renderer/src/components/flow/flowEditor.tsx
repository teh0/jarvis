// A flow's Mermaid source, editable (CodeMirror 6): its lines numbered, its syntax coloured, the lines of the node
// looked at marked, the line Mermaid can't read underlined.
import { useEffect, useRef } from 'react'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'
import { Annotation, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state'
import { Decoration, drawSelection, EditorView, keymap, lineNumbers, type DecorationSet } from '@codemirror/view'
import { mermaidSyntax } from './mermaidLanguage'

type Marks = { lines: number[]; error?: number }
const setMarks = StateEffect.define<Marks>()
/** A change that came from outside the editor: not handed back as the person's. */
const outside = Annotation.define<boolean>()
const lineOf = (cls: string): Decoration => Decoration.line({ class: cls })
const MARKED = lineOf('cm-flow-marked')
const FAULTY = lineOf('cm-flow-error')

/** The marked lines as decorations, kept in place while the person types around them. */
const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, tr) {
    let next = set.map(tr.changes)
    for (const e of tr.effects) {
      if (!e.is(setMarks)) continue
      const b = new RangeSetBuilder<Decoration>()
      const doc = tr.state.doc
      const all = [...e.value.lines.map((n) => [n, MARKED] as const), ...(e.value.error ? [[e.value.error, FAULTY] as const] : [])]
        .filter(([n]) => n >= 1 && n <= doc.lines)
        .sort((a, c) => a[0] - c[0])
      for (const [n, deco] of all) b.add(doc.line(n).from, doc.line(n).from, deco)
      next = b.finish()
    }
    return next
  },
  provide: (f) => EditorView.decorations.from(f),
})

/** The editor in the window's roles: the mono face, the panel's ground, the selection's colour. */
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: 'var(--text-xs)', backgroundColor: 'transparent', color: 'var(--text-default)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.65', overscrollBehavior: 'contain' },
  '.cm-content': { padding: '10px 0 40px', caretColor: 'var(--text-strong)' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--text-faint)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '40px' },
  // A long line wraps under itself, indented: its continuation never reads as a line of its own.
  '.cm-line': { padding: '0 14px 0 calc(2px + 2ch)', textIndent: '-2ch' },
  '.cm-cursor': { borderLeftColor: 'var(--text-strong)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--selection-bg)' },
  '.cm-flow-marked': { backgroundColor: 'var(--interactive-selected)' },
  '.cm-flow-error': { textDecoration: 'underline wavy var(--danger)', textUnderlineOffset: '4px' },
})

/**
 * `text` is the source; a change from outside (the disk) replaces it, the person's own come back by `onChange`.
 * `marked`: the lines of the node looked at; `reveal` brings its line in view and the cursor to it, once per `n`.
 * `onCursor`: where the cursor stands, line from 1 and column.
 */
export function FlowEditor({
  text,
  onChange,
  onCursor,
  marked,
  error,
  reveal,
}: {
  text: string
  onChange: (text: string) => void
  onCursor: (line: number, column: number) => void
  marked: number[]
  error?: number
  reveal: { line: number; n: number } | null
}): React.JSX.Element {
  const host = useRef<HTMLDivElement | null>(null)
  const view = useRef<EditorView | null>(null)
  const calls = useRef({ onChange, onCursor })
  calls.current = { onChange, onCursor }

  useEffect(() => {
    if (!host.current) return
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          indentUnit.of('  '),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          mermaidSyntax,
          marks,
          theme,
          EditorView.lineWrapping,
          EditorView.updateListener.of((u) => {
            if (u.docChanged && u.transactions.some((tr) => tr.docChanged && !tr.annotation(outside)))
              calls.current.onChange(u.state.doc.toString())
            if (u.selectionSet && u.view.hasFocus) {
              const head = u.state.selection.main.head
              const line = u.state.doc.lineAt(head)
              calls.current.onCursor(line.number, head - line.from)
            }
          }),
        ],
      }),
    })
    view.current = v
    return () => {
      v.destroy()
      view.current = null
    }
    // The editor is made once; its text follows below.
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // A text from elsewhere (the disk, a session's write): taken whole, the cursor kept where it can be.
  useEffect(() => {
    const v = view.current
    if (!v || v.state.doc.toString() === text) return
    const head = Math.min(v.state.selection.main.head, text.length)
    v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text }, selection: { anchor: head }, annotations: outside.of(true) })
  }, [text])

  useEffect(() => {
    view.current?.dispatch({ effects: setMarks.of({ lines: marked, error }) })
  }, [marked, error])

  useEffect(() => {
    const v = view.current
    if (!v || !reveal || reveal.line < 1 || reveal.line > v.state.doc.lines) return
    const at = v.state.doc.line(reveal.line).from
    v.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'center' }) })
  }, [reveal])

  return <div ref={host} className="min-h-0 flex-1 overflow-hidden [&_.cm-editor]:h-full" />
}
