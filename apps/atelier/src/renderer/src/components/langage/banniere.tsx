import { StateIcon } from './etat'

/**
 * Une bannière « t'attend » : une ligne ambre sobre, pleine largeur, sous
 * l'en-tête d'une page, avec UNE action. Elle reste visible où qu'on soit dans
 * la page — onglet, défilement —, parce qu'un agent qui pose une question est
 * bloqué tant qu'on n'a pas répondu. Pas d'animation : l'ambre suffit, et il
 * ne sert qu'à ça (docs/design/langage.md, « Bannière »).
 */
export function Banner({
  title: title,
  detail,
  action,
}: {
  title: string
  detail?: string
  action: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      role="status"
      className="flex h-10 shrink-0 items-center gap-2.5 border-b border-etat-attention/30 bg-etat-attention-fond px-4"
    >
      <StateIcon state="t_attend" />
      <span className="shrink-0 text-ui font-medium text-etat-attention-texte">{title}</span>
      {detail && <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">{detail}</span>}
      {!detail && <span className="flex-1" />}
      {action}
    </div>
  )
}
