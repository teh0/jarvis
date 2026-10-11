import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TaskList from '@tiptap/extension-task-list'
import { TaskItem } from '@tiptap/extension-task-item'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import { Markdown } from 'tiptap-markdown'
import type { Editor } from '@tiptap/react'

/** `tiptap-markdown` adds its storage without declaring it: we type it here. */
const toMarkdown = (e: Editor): string =>
  (e.storage as unknown as { markdown: { getMarkdown: () => string } }).markdown.getMarkdown()

/**
 * The ticket and the plan, written by two hands.
 *
 * The agent writes through the MCP server, which enforces a shape; you write
 * straight into it, with no pencil to find and no button to confirm. A ticket is
 * a document, not a form you submit.
 *
 * The document stays MARKDOWN end to end: that's what the agent reads and
 * writes, and what we store in the database. Tiptap is just a way to edit
 * it — we convert on the way in, and back on the way out.
 *
 * Stack taken from appwin-v2, minus what doesn't belong here: no Yjs, which
 * is for several people editing the same document at the same time, whereas
 * here there are two of us and never at the same moment — the agent writes, or you do.
 */
export default function Document({
  text,
  onChange,
  onFocusChange,
  placeholder,
  readOnly,
}: {
  text: string
  /** Called when YOU type, never when the agent sets new text. */
  onChange: (markdown: string) => void
  onFocusChange?: (focused: boolean) => void
  placeholder?: string
  /** True while the agent writes: we don't interrupt its typing. */
  readOnly?: boolean
}): React.JSX.Element {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Link.configure({ openOnClick: false }),
      // The ticket's screenshots go through our protocol: Tiptap doesn't sanitize
      // URLs, unlike the Markdown renderer it replaces.
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
      Markdown.configure({ html: false, transformPastedText: true, linkify: false }),
    ],
    content: text,
    editable: !readOnly,
    // Without this, React 19 warns about a render during a render.
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => onChange(toMarkdown(e)),
    onFocus: () => onFocusChange?.(true),
    onBlur: () => onFocusChange?.(false),
  })

  /* The text changed ELSEWHERE — the agent just wrote. We set it again, but
     never while the cursor is inside: a sentence being typed would vanish
     under your fingers. */
  useEffect(() => {
    if (!editor || editor.isFocused) return
    if (toMarkdown(editor) === text) return
    editor.commands.setContent(text, { emitUpdate: false })
  }, [editor, text])

  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [editor, readOnly])

  return (
    <EditorContent
      editor={editor}
      /* The same layout as reading mode: clicking in doesn't feel like going
         somewhere else. The typography lives in `.doc` (index.css): dense
         documentation, not poster headings. */
      className="doc"
    />
  )
}
