import Markdown, { type Components } from 'react-markdown'
import { codeComponents } from './code'
import { richComponents, richRehype, richRemark } from './rich'
import remarkGfm from 'remark-gfm'
import { cn } from 'cn'

/**
 * Text the AI wrote, read as it meant it: its Markdown — code in mono, lists,
 * bold — at the reading size (`text-reading`).
 */
export function Prose({
  text,
  className,
  components,
  wrapped = false,
}: {
  text: string
  className?: string
  components?: Components
  /** a text wrapped by hand at a fixed width (a skill): its line breaks join, as Markdown says */
  wrapped?: boolean
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'prose prose-sm max-w-none text-reading text-foreground prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-headings:mt-5 prose-headings:mb-1.5 prose-headings:text-body prose-headings:font-semibold prose-headings:text-[var(--strong-foreground)] prose-strong:text-[var(--strong-foreground)] prose-code:rounded-none prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-small prose-code:font-normal prose-code:before:content-none prose-code:after:content-none dark:prose-invert [&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
        className,
      )}
    >
      <Markdown remarkPlugins={[remarkGfm, ...richRemark]} rehypePlugins={richRehype} components={{ ...codeComponents, ...richComponents, ...tables, ...components }}>{wrapped ? text : withBreaks(text)}</Markdown>
    </div>
  )
}

/** A line break the AI typed stays one, as in its text; lists and paragraphs keep theirs. */
const withBreaks = (text: string): string => text.replace(/([^\n])\n(?!\n|\s*(?:[-*+]|\d+\.)\s)/g, '$1  \n')

/**
 * A wide table keeps readable columns: each cell wraps at a measure, and in a narrow column (a side
 * view) the table scrolls sideways rather than squeezing its words one per line.
 */
const tables: Components = {
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="my-0 w-max min-w-full">{children}</table>
    </div>
  ),
  th: ({ children, style }) => (
    <th style={style}>
      <div className="max-w-[32ch]">{children}</div>
    </th>
  ),
  td: ({ children, style }) => (
    <td style={style}>
      <div className="max-w-[32ch]">{children}</div>
    </td>
  ),
}
