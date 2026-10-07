import { useEffect, useRef, useState } from 'react'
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
  versionAgent = 0,
}: {
  texte: string
  ecrire: (texte: string) => void
  /** incrémenté à chaque écriture de l'agent — c'est ce qui déclenche l'animation */
  versionAgent?: number
}): React.JSX.Element {
  // La n-ième case du document, dans l'ordre où elle apparaît.
  let rang = -1

  // Les lignes que l'agent vient d'écrire, par numéro. Vidé après l'animation :
  // une ligne neuve ne l'est qu'une fois.
  const precedent = useRef(texte)
  const [neuves, setNeuves] = useState<Set<number>>(new Set())
  const [derniere, setDerniere] = useState(0)

  useEffect(() => {
    const avant = precedent.current
    precedent.current = texte
    // Version 0 : premier rendu, rien n'est « neuf ».
    if (versionAgent === 0) return

    const connues = new Set(avant.split('\n').map((l) => l.trim()))
    const n = new Set<number>()
    texte.split('\n').forEach((l, i) => {
      if (l.trim() && !connues.has(l.trim())) n.add(i + 1)
    })
    if (n.size === 0) return

    setNeuves(n)
    setDerniere(Math.max(...n))
    const t = setTimeout(() => {
      setNeuves(new Set())
      setDerniere(0)
    }, 1500)
    return () => clearTimeout(t)
  }, [versionAgent, texte])

  /** Un élément est neuf si l'une de ses lignes source l'est. */
  const neuf = (node: unknown): boolean => {
    const p = (node as { position?: { start?: { line?: number }; end?: { line?: number } } })?.position
    if (!p?.start?.line || neuves.size === 0) return false
    for (let l = p.start.line; l <= (p.end?.line ?? p.start.line); l += 1)
      if (neuves.has(l)) return true
    return false
  }

  /** La dernière ligne écrite porte le curseur : c'est elle qui dit « ça tape ». */
  const porteCurseur = (node: unknown): boolean => {
    const p = (node as { position?: { end?: { line?: number } } })?.position
    return derniere > 0 && p?.end?.line === derniere
  }

  const cl = (node: unknown, base: string): string =>
    `${base}${neuf(node) ? ' ecrit-maintenant' : ''}${porteCurseur(node) ? ' curseur-agent' : ''}`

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
          h1: ({ children, node }) => (
            <h1 className={cl(node, 'mb-4 text-[22px] font-semibold leading-snug')}>{children}</h1>
          ),
          h2: ({ children, node }) => (
            <h2
              className={cl(
                node,
                'mb-2 mt-7 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground first:mt-0',
              )}
            >
              {children}
            </h2>
          ),
          h3: ({ children, node }) => (
            <h3 className={cl(node, 'mb-1.5 mt-5 font-semibold')}>{children}</h3>
          ),
          p: ({ children, node }) => <p className={cl(node, 'my-2.5')}>{children}</p>,
          ul: ({ children, className }) => (
            <ul className={className?.includes('contains-task-list') ? 'my-2.5 flex flex-col gap-2' : 'my-2.5 flex flex-col gap-1.5 pl-1'}>
              {children}
            </ul>
          ),
          ol: ({ children }) => <ol className="my-2.5 flex list-decimal flex-col gap-1.5 pl-5">{children}</ol>,
          li: ({ children, className, node }) =>
            className?.includes('task-list-item') ? (
              <li className={cl(node, 'flex items-start gap-2.5')}>{children}</li>
            ) : (
              <li
                className={cl(
                  node,
                  "flex gap-2.5 before:text-muted-foreground before:content-['—']",
                )}
              >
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
