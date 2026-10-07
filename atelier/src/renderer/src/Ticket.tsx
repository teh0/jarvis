import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'

/**
 * Le ticket, rendu. C'est la raison d'être de l'interface : la même information
 * qu'un terminal donnerait en markdown brut, mais lisible.
 *
 * Les cases à cocher sont vivantes — les cocher réécrit le fichier. C'est la
 * même mécanique que partout : un seul fichier, deux mains dessus.
 */
export default function Ticket({
  texte,
  ecrire,
}: {
  texte: string
  ecrire: (texte: string) => void
}): React.JSX.Element {
  // La n-ième case du document, dans l'ordre où elle apparaît.
  let rang = -1

  const bascule = (n: number): void => {
    let vu = -1
    ecrire(
      texte.replace(/^(\s*[-*]\s+\[)([ xX])(\])/gm, (tout, avant, etat, apres) => {
        vu += 1
        return vu === n ? `${avant}${etat === ' ' ? 'x' : ' '}${apres}` : tout
      }),
    )
  }

  return (
    <div className="text-[13px] leading-relaxed">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-4 text-[22px] font-semibold leading-snug">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-7 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => <h3 className="mb-1.5 mt-5 font-semibold">{children}</h3>,
          p: ({ children }) => <p className="my-2.5">{children}</p>,
          ul: ({ children, className }) => (
            <ul className={className?.includes('contains-task-list') ? 'my-2.5 flex flex-col gap-2' : 'my-2.5 flex flex-col gap-1.5 pl-1'}>
              {children}
            </ul>
          ),
          ol: ({ children }) => <ol className="my-2.5 flex list-decimal flex-col gap-1.5 pl-5">{children}</ol>,
          li: ({ children, className }) =>
            className?.includes('task-list-item') ? (
              <li className="flex items-start gap-2.5">{children}</li>
            ) : (
              <li className="flex gap-2.5 before:text-muted-foreground before:content-['—']">
                <span className="min-w-0">{children}</span>
              </li>
            ),
          input: ({ checked }) => {
            rang += 1
            const n = rang
            return (
              <Checkbox
                checked={checked === true}
                onCheckedChange={() => bascule(n)}
                className="mt-0.5 shrink-0"
              />
            )
          },
          code: ({ children }) => (
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{children}</code>
          ),
          pre: ({ children }) => (
            <pre className="my-3 overflow-x-auto rounded-lg border bg-muted p-3 font-mono text-xs">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-3 border-l-2 pl-3 text-muted-foreground">{children}</blockquote>
          ),
          a: ({ children, href }) => (
            <a href={href} className="text-primary underline underline-offset-2">
              {children}
            </a>
          ),
          hr: () => <Separator className="my-6" />,
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-lg border">
              <table className="w-full text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b bg-muted px-3 py-2 text-left font-medium">{children}</th>
          ),
          td: ({ children }) => <td className="border-b px-3 py-2 align-top">{children}</td>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
        }}
      >
        {texte}
      </Markdown>
    </div>
  )
}
