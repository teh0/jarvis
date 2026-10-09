import { useEffect, useMemo, useRef, useState } from 'react'
import Markdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Checkbox } from '@/components/ui/checkbox'

/**
 * Le ticket, rendu. La mise en page vient de `@tailwindcss/typography` — les
 * classes `prose` — plutôt que de surcharges écrites à la main : le rythme, les
 * marges, les listes et les tableaux sont déjà justes, et se règlent par
 * variantes.
 *
 * Ne restent ici que deux choses que le plugin ne peut pas faire : l'animation
 * d'écriture, qui a besoin de la position source de chaque nœud, et les cases à
 * cocher, qui deviennent un vrai composant. L'agent est seul à écrire : l'écran
 * le regarde faire.
 */
export default function Issue({
  text,
  agentVersion = 0,
}: {
  text: string
  /** incrémenté à chaque écriture de l'agent — c'est ce qui déclenche l'animation */
  agentVersion?: number
}): React.JSX.Element {
  // Les lignes que l'agent vient d'écrire, par numéro. Vidé après l'animation :
  // une ligne neuve ne l'est qu'une fois.
  const previous = useRef(text)
  const [fresh, setFresh] = useState<Set<number>>(new Set())
  const [last, setLast] = useState(0)

  useEffect(() => {
    const before = previous.current
    previous.current = text
    // Version 0 : premier rendu, rien n'est « neuf ».
    if (agentVersion === 0) return

    const known = new Set(before.split('\n').map((l) => l.trim()))
    const n = new Set<number>()
    text.split('\n').forEach((l, i) => {
      if (l.trim() && !known.has(l.trim())) n.add(i + 1)
    })
    if (n.size === 0) return

    setFresh(n)
    setLast(Math.max(...n))
    const t = setTimeout(() => {
      setFresh(new Set())
      setLast(0)
    }, 2200)
    return () => clearTimeout(t)
  }, [agentVersion, text])

  /**
   * L'agent écrit le fichier d'un seul coup : toutes les lignes neuves arrivent
   * au même instant. On les décale pour que le ticket se déroule au lieu de
   * surgir — chaque ligne part un cran après la précédente.
   */
  const rank = useMemo(() => {
    const m = new Map<number, number>()
    ;[...fresh].sort((a, b) => a - b).forEach((l, i) => m.set(l, i))
    return m
  }, [fresh])

  type Pos = { position?: { start?: { line?: number }; end?: { line?: number } } }

  const isFresh = (node: unknown): boolean => {
    const p = (node as Pos)?.position
    if (!p?.start?.line || fresh.size === 0) return false
    for (let l = p.start.line; l <= (p.end?.line ?? p.start.line); l += 1)
      if (fresh.has(l)) return true
    return false
  }

  /** La dernière ligne écrite porte le curseur : c'est elle qui dit « ça tape ». */
  const hasCaret = (node: unknown): boolean =>
    last > 0 && (node as Pos)?.position?.end?.line === last

  const delayOf = (node: unknown): React.CSSProperties | undefined => {
    const p = (node as Pos)?.position
    if (!p?.start?.line) return undefined
    let first: number | undefined
    for (let l = p.start.line; l <= (p.end?.line ?? p.start.line); l += 1) {
      const r = rank.get(l)
      if (r !== undefined && (first === undefined || r < first)) first = r
    }
    // Plafonné : une grosse écriture ne doit pas se dérouler pendant dix secondes.
    return first === undefined ? undefined : { animationDelay: `${Math.min(first, 26) * 55}ms` }
  }

  /** Les props d'animation d'un élément : sa classe et son décalage. */
  const w = (node: unknown): { className?: string; style?: React.CSSProperties } => {
    const c = `${isFresh(node) ? 'ecrit-maintenant ' : ''}${hasCaret(node) ? 'curseur-agent' : ''}`.trim()
    return { className: c || undefined, style: delayOf(node) }
  }

  return (
    <div
      /* Tout part de `text-lecture` : les titres et le code sont donnés en
         ratios de la taille de lecture, pas en pixels. Un ratio n'est pas une
         décision de plus — c'est une proportion, et elle suit si on change la
         taille du texte à un seul endroit. */
      className="prose dark:prose-invert text-lecture text-foreground max-w-none break-words
        prose-p:text-foreground prose-li:text-foreground
        /* Un titre se distingue par TROIS choses à la fois, et une seule ne
           suffit jamais : la taille, la graisse, et l'air au-dessus. À 1,1 em en
           demi-gras, « Pièces jointes » se lisait comme une phrase en gras au
           milieu du texte. */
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
        prose-table:text-[0.92em] prose-th:text-left"
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        /* `react-markdown` LAVE les adresses : il ne laisse passer que http,
           https, mailto et tel, et remplace tout le reste par du vide. C'est une
           bonne protection contre un `javascript:` venu d'ailleurs ; ici le
           Markdown vient de nos propres agents, et nos images passent par notre
           protocole. On rouvre donc la porte pour lui, et pour lui seul. */
        urlTransform={(url) =>
          url.startsWith('atelier://') ? url : defaultUrlTransform(url)
        }
        components={{
          h1: ({ children, node }) => <h1 {...w(node)}>{children}</h1>,
          h2: ({ children, node }) => <h2 {...w(node)}>{children}</h2>,
          h3: ({ children, node }) => <h3 {...w(node)}>{children}</h3>,
          p: ({ children, node }) => <p {...w(node)}>{children}</p>,
          blockquote: ({ children, node }) => <blockquote {...w(node)}>{children}</blockquote>,
          // Les critères forment une liste de contrôle, pas une liste à puces.
          ul: ({ children, className }) =>
            className?.includes('contains-task-list') ? (
              <ul className="not-prose my-4 flex list-none flex-col divide-y rounded-lg border p-0">
                {children}
              </ul>
            ) : (
              <ul>{children}</ul>
            ),
          li: ({ children, className, node }) => {
            const a = w(node)
            return className?.includes('task-list-item') ? (
              <li
                {...a}
                className={`${a.className ?? ''} flex items-start gap-2.5 px-3 py-2.5 text-ui leading-relaxed`}
              >
                {children}
              </li>
            ) : (
              <li {...a}>{children}</li>
            )
          },
          // Les cases se lisent, elles ne se cochent pas ici : c'est l'agent qui
          // écrit le ticket, et c'est la phase de build qui les cochera.
          input: ({ checked }) => (
            <Checkbox
              checked={checked === true}
              disabled
              className="mt-0.5 shrink-0 opacity-100 disabled:cursor-default"
            />
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  )
}
