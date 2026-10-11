import { Box, Bug } from 'lucide-react'
import { cn } from 'cn'
import { model, type TicketType } from '../../../../shared/templates'

/**
 * Le type d'un ticket : une icône neutre et un mot, les mêmes partout — liste,
 * tableau, en-tête, création, ⌘K. « Feature » et « Bug », les noms des gabarits
 * (`shared/templates.ts`) : un seul vocabulaire, sans abréviation. Pas de
 * couleur — la couleur est réservée aux états, et un bug n'est pas une erreur
 * de l'outil. Voir docs/design/langage.md, « Type d'un ticket ».
 */
export function TypeIcon({ type, className }: { type: TicketType; className?: string }): React.JSX.Element {
  const I = type === 'bug' ? Bug : Box
  return <I className={cn('size-3.5 shrink-0 text-trait', className)} aria-hidden />
}

export function TicketTypeLabel({ type, className }: { type: TicketType; className?: string }): React.JSX.Element {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 text-note text-muted-foreground', className)}>
      <TypeIcon type={type} />
      {model(type).name}
    </span>
  )
}
