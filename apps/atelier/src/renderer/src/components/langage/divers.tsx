import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from 'cn'
import { dateComplete, tempsRelatif } from '../../../../shared/format'

/**
 * Les petites briques du langage : un identifiant, un temps, un raccourci.
 * Voir docs/design/langage.md, « Formats » et « Raccourcis ».
 */

/** Un identifiant de machine — « BAS-12 », un hash, une branche — en mono. */
export function Ident({
  children,
  className,
  title,
}: {
  children: React.ReactNode
  className?: string
  title?: string
}): React.JSX.Element | null {
  if (children === '' || children === null || children === undefined) return null
  return (
    <span
      className={cn('shrink-0 whitespace-nowrap font-mono text-note text-muted-foreground', className)}
      title={title}
    >
      {children}
    </span>
  )
}

/**
 * Une horloge partagée par tous les temps relatifs de l'écran : un seul
 * minuteur, une mise à jour par demi-minute — le format ne descend pas sous la
 * minute.
 */
let abonnes = new Set<(n: number) => void>()
let minuteur: ReturnType<typeof setInterval> | null = null
function useMaintenant(): number {
  const [n, setN] = useState(() => Date.now())
  useEffect(() => {
    abonnes.add(setN)
    if (!minuteur) minuteur = setInterval(() => abonnes.forEach((f) => f(Date.now())), 30_000)
    return () => {
      abonnes.delete(setN)
      if (abonnes.size === 0 && minuteur) {
        clearInterval(minuteur)
        minuteur = null
        abonnes = new Set()
      }
    }
  }, [])
  return n
}

/** « 4 min », avec la date complète en info-bulle (Primer RelativeTime). */
export function TempsRelatif({
  date,
  className,
}: {
  date: string
  className?: string
}): React.JSX.Element {
  const maintenant = useMaintenant()
  return (
    <time
      dateTime={date}
      title={dateComplete(date)}
      className={cn('shrink-0 whitespace-nowrap text-note text-muted-foreground', className)}
    >
      {tempsRelatif(date, maintenant)}
    </time>
  )
}

/**
 * Un raccourci clavier, touche par touche : `<Raccourci touches="⌘K" />`.
 * Les touches de modification (⌘ ⌥ ⇧ ⌃) se séparent d'elles-mêmes.
 */
export function Raccourci({
  touches,
  className,
}: {
  touches: string
  className?: string
}): React.JSX.Element {
  const liste = touches.match(/[⌘⌥⇧⌃↵]|[^⌘⌥⇧⌃↵]+/g) ?? []
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-0.5', className)} aria-label={touches}>
      {liste.map((t, i) => (
        <kbd
          key={i}
          className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-current/15 bg-current/[0.06] px-1 font-sans text-micro leading-none opacity-80"
        >
          {t}
        </kbd>
      ))}
    </span>
  )
}

/**
 * Un identifiant qu'on copie d'un clic — une branche, un hash, un chemin. Le
 * texte reste en mono ; l'icône de copie n'apparaît qu'au survol, et « Copié »
 * remplace le texte une seconde pour dire que c'est fait.
 */
export function Copiable({
  texte,
  children,
  className,
  title,
}: {
  texte: string
  children?: React.ReactNode
  className?: string
  title?: string
}): React.JSX.Element {
  const [fait, setFait] = useState(false)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        window.atelier.copyToClipboard(texte)
        setFait(true)
        setTimeout(() => setFait(false), 1000)
      }}
      title={title ?? `Copier ${texte}`}
      className={cn(
        'group/copie inline-flex min-w-0 items-center gap-1 rounded px-1 font-mono text-note text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
        className,
      )}
    >
      <span className="min-w-0 truncate">{fait ? 'Copié' : (children ?? texte)}</span>
      {fait ? (
        <Check className="size-3 shrink-0" aria-hidden />
      ) : (
        <Copy className="size-3 shrink-0 opacity-0 group-hover/copie:opacity-100" aria-hidden />
      )}
    </button>
  )
}
