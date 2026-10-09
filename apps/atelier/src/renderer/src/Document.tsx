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
const enMarkdown = (e: Editor): string =>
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
  texte,
  surChangement,
  surFocus,
  placeholder,
  lecture,
}: {
  texte: string
  /** Appelé quand TU écris, jamais quand l'agent pose un nouveau texte. */
  surChangement: (markdown: string) => void
  surFocus?: (actif: boolean) => void
  placeholder?: string
  /** Vrai pendant que l'agent écrit : on n'interrompt pas sa frappe. */
  lecture?: boolean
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
    content: texte,
    editable: !lecture,
    // Sans ça, React 19 avertit d'un rendu pendant un rendu.
    immediatelyRender: false,
    onUpdate: ({ editor: e }) => surChangement(enMarkdown(e)),
    onFocus: () => surFocus?.(true),
    onBlur: () => surFocus?.(false),
  })

  /* Le texte a changé AILLEURS — l'agent vient d'écrire. On le repose, mais
     jamais pendant que le curseur est dedans : une phrase en cours de frappe
     disparaîtrait sous les doigts. */
  useEffect(() => {
    if (!editor || editor.isFocused) return
    if (enMarkdown(editor) === texte) return
    editor.commands.setContent(texte, { emitUpdate: false })
  }, [editor, texte])

  useEffect(() => {
    editor?.setEditable(!lecture)
  }, [editor, lecture])

  return (
    <EditorContent
      editor={editor}
      /* La même mise en page que la lecture : on n'a pas l'impression de changer
         d'endroit en cliquant dedans. Tout part de la taille de lecture, en
         ratios — voir l'échelle typographique. */
      className="prose dark:prose-invert text-lecture max-w-none break-words
        [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[12rem]
        [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]
        [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left
        [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-muted-foreground/40
        [&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none
        [&_.ProseMirror_p.is-editor-empty:first-child::before]:h-0
        prose-p:text-foreground prose-li:text-foreground
        prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-foreground
        prose-h1:text-[1.55em] prose-h1:leading-tight prose-h1:mb-5
        prose-h2:text-[1.3em] prose-h2:mt-10 prose-h2:mb-3 prose-h2:leading-snug
        prose-h3:text-[1.08em] prose-h3:mt-7 prose-h3:mb-1.5
        prose-p:leading-[1.65] prose-p:my-4
        prose-li:my-1 prose-li:leading-[1.6] prose-li:marker:text-muted-foreground/60
        prose-ul:my-4 prose-ol:my-4
        prose-strong:font-semibold
        prose-blockquote:border-l-2 prose-blockquote:not-italic prose-blockquote:text-muted-foreground
        prose-code:font-mono prose-code:text-[0.86em] prose-code:font-normal
        prose-code:before:content-none prose-code:after:content-none
        prose-code:rounded prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5
        prose-pre:bg-muted prose-pre:text-foreground prose-pre:border prose-pre:text-[0.84em]
        prose-a:text-primary prose-a:no-underline hover:prose-a:underline
        prose-img:rounded-lg prose-img:border
        prose-hr:my-8
        prose-table:text-[0.92em] prose-th:text-left
        [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pl-0
        [&_ul[data-type=taskList]_li]:flex [&_ul[data-type=taskList]_li]:items-start
        [&_ul[data-type=taskList]_li]:gap-2.5
        [&_ul[data-type=taskList]_li_p]:my-0"
    />
  )
}
