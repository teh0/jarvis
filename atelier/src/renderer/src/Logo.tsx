import * as icones from 'simple-icons'
import { fiche } from '../../partage/stacks'

type Marque = { path: string; hex: string; title: string }

/**
 * Le logo d'une stack. Les chemins viennent de simple-icons (CC0), la couleur
 * est celle de la marque. Une stack inconnue rend une pastille neutre plutôt
 * qu'un trou.
 */
export default function Logo({ stack, taille = 16 }: { stack: string; taille?: number }): React.JSX.Element {
  const f = fiche(stack)
  const marque = f ? ((icones as unknown as Record<string, Marque>)[f.icone] ?? null) : null

  if (!marque)
    return (
      <span
        aria-hidden
        style={{ width: taille, height: taille }}
        className="inline-block shrink-0 rounded-[3px] bg-trait/40"
      />
    )

  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      role="img"
      aria-label={marque.title}
      className="shrink-0"
      /* Next.js est noir pur : sur fond clair on le garde, il est lisible. */
      fill={f!.teinte}
    >
      <path d={marque.path} />
    </svg>
  )
}
