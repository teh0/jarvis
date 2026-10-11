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

/** `tiptap-markdown` pose son entrepôt sans le déclarer : on le nomme ici. */
const toMarkdown = (e: Editor): string =>
  (e.storage as unknown as { markdown: { getMarkdown: () => string } }).markdown.getMarkdown()

/**
 * Le ticket et le plan, écrits à quatre mains.
 *
 * L'agent écrit par le serveur MCP, qui lui impose une forme ; toi tu écris
 * directement dedans, sans crayon à trouver ni bouton à valider. Un ticket est
 * un document, pas un formulaire qu'on soumet.
 *
 * Le document reste du MARKDOWN de bout en bout : c'est ce que l'agent lit et
 * écrit, et c'est ce qu'on range en base. Tiptap n'est qu'une façon de le
 * manipuler — on traduit à l'entrée, on retraduit à la sortie.
 *
 * Pile reprise d'appwin-v2, sans ce qui n'a pas lieu d'être ici : pas de Yjs,
 * qui sert à écrire à plusieurs sur le même document en même temps, alors qu'ici
 * on est deux et jamais au même instant — l'agent écrit, ou toi.
 */
export default function Document({
  text: text,
  onChange: onChange,
  onFocusChange: onFocusChange,
  placeholder,
  readOnly: readOnly,
}: {
  text: string
  /** Appelé quand TU écris, jamais quand l'agent pose un nouveau texte. */
  onChange: (markdown: string) => void
  onFocusChange?: (focused: boolean) => void
  placeholder?: string
  /** Vrai pendant que l'agent écrit : on n'interrompt pas sa frappe. */
  readOnly?: boolean
}): React.JSX.Element {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Link.configure({ openOnClick: false }),
      // Les captures du ticket passent par notre protocole : Tiptap ne lave pas
      // les adresses, contrairement au rendu Markdown qu'il remplace.
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
      Markdown.configure({ html: false, transformPastedText: true, linkify: false }),
    ],
    content: text,
    editable: !readOnly,
    // Sans ça, React 19 avertit d'un rendu pendant un rendu.
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => onChange(toMarkdown(e)),
    onFocus: () => onFocusChange?.(true),
    onBlur: () => onFocusChange?.(false),
  })

  /* Le texte a changé AILLEURS — l'agent vient d'écrire. On le repose, mais
     jamais pendant que le curseur est dedans : une phrase en cours de frappe
     disparaîtrait sous les doigts. */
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
      /* La même mise en page que la lecture : on n'a pas l'impression de changer
         d'endroit en cliquant dedans. La typographie vit dans « .doc »
         (index.css) : une documentation dense, pas des titres d'affiche. */
      className="doc"
    />
  )
}
