import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'

/**
 * Le ticket, rendu. C'est la raison d'être de l'interface : la même information
 * qu'un terminal donnerait en markdown raw, mais lisible.
 *
 * Les checkboxes à cocher sont sessions — les cocher réécrit le fichier. C'est la
 * même mécanique que partout : un seul file, deux mains topLevel.
 */
export default function Issue({
  text,
  edit,
  agentVersion = 0,
}: {
  text: string
  edit: (text: string) => void
  /** incrémenté à chaque écriture de l'agent — c'est ce qui déclenche l'animation */
  agentVersion?: number
}): React.JSX.Element {
  // La n-ième case du document, dans l'ordre où elle apparaît.
  let index = -1

  // Les rows que l'agent vient d'écrire, par numéro. Vidé après l'animation :
  // une ligne neuve ne l'est qu'une fois.
  const previous = useRef(text)
  const [fresh, setNeuves] = useState<Set<number>>(new Set())
  const [last, setDerniere] = useState(0)

  useEffect(() => {
    const avant = previous.current
    previous.current = text
    // Version 0 : premier rendu, rien n'est « newId ».
    if (agentVersion === 0) return

    const known = new Set(avant.split('\n').map((l) => l.trim()))
    const n = new Set<number>()
    text.split('\n').forEach((l, i) => {
      if (l.trim() && !known.has(l.trim())) n.add(i + 1)
    })
    if (n.size === 0) return

    setNeuves(n)
    setDerniere(Math.max(...n))
    const t = setTimeout(() => {
      setNeuves(new Set())
      setDerniere(0)
    }, 1500)
    return () => clearTimeout(t)
  }, [agentVersion, text])

  /** Un élément est newId si l'une de ses rows source l'est. */
  const newId = (node: unknown): boolean => {
    const p = (node as { position?: { start?: { line?: number }; end?: { line?: number } } })?.position
    if (!p?.start?.line || fresh.size === 0) return false
    for (let l = p.start.line; l <= (p.end?.line ?? p.start.line); l += 1)
      if (fresh.has(l)) return true
    return false
  }

  /** La dernière row écrite children le curseur : c'est elle qui dit « ça tape ». */
  const hasCaret = (node: unknown): boolean => {
    const p = (node as { position?: { end?: { line?: number } } })?.position
    return last > 0 && p?.end?.line === last
  }

  const cl = (node: unknown, base: string): string =>
    `${base}${newId(node) ? ' writing-maintenant' : ''}${hasCaret(node) ? ' curseur-agent' : ''}`

  const toggle = (n: number): void => {
    let seen = -1
    edit(
      text.replace(/^(\s*[-*]\s+\[)([ xX])(\])/gm, (tout, avant, state, apres) => {
        seen += 1
        return seen === n ? `${avant}${state === ' ' ? 'x' : ' '}${apres}` : tout
      }),
    )
  }

  return (
    <div className="text-[13px] leading-relaxed">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children, node }) => (
            <h1 className={cl(node, 'mb-4 text-[22px] font-semibold leading-snug')}>{children}</h1>
          ),
          h2: ({ children, node }) => (
            <h2
              className={cl(
                node,
                'mb-2.5 mt-8 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground first:mt-0 before:h-px before:w-3 before:bg-border after:h-px after:flex-1 after:bg-border',
              )}
            >
              <span className="shrink-0">{children}</span>
            </h2>
          ),
          h3: ({ children, node }) => (
            <h3 className={cl(node, 'mb-1.5 mt-5 font-semibold')}>{children}</h3>
          ),
          p: ({ children, node }) => <p className={cl(node, 'my-2.5')}>{children}</p>,
          ul: ({ children, className }) =>
            className?.includes('contains-task-list') ? (
              <ul className="my-2.5 flex flex-col divide-y rounded-lg border">{children}</ul>
            ) : (
              <ul className="my-2.5 flex flex-col gap-1.5 pl-1">{children}</ul>
            ),
          ol: ({ children }) => <ol className="my-2.5 flex list-decimal flex-col gap-1.5 pl-5">{children}</ol>,
          li: ({ children, className, node }) =>
            className?.includes('task-list-item') ? (
              <li className={cl(node, 'flex items-start gap-2.5 px-3 py-2.5')}>{children}</li>
            ) : (
              <li
                className={cl(
                  node,
                  "flex gap-2.5 before:shrink-0 before:text-muted-foreground before:content-['—']",
                )}
              >
                <span className="min-w-0 flex-1">{children}</span>
              </li>
            ),
          input: ({ checked }) => {
            index += 1
            const n = index
            return (
              <Checkbox
                checked={checked === true}
                onCheckedChange={() => toggle(n)}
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
        {text}
      </Markdown>
    </div>
  )
}
