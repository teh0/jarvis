import * as icones from 'simple-icons'
import { stackInfo } from '../../shared/stacks'

type Brand = { path: string; hex: string; title: string }

/** Une marque trop dark disparaît sur fond foncé — Next.js est noir pur. */
function tooDark(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16)
  const [r, v, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.2126 * r + 0.7152 * v + 0.0722 * b < 60
}

/**
 * Le logo d'une stack. Les paths viennent de simple-icons (CC0), la couleur
 * est celle de la marque. Une stack inconnue rend une pastille neutre plutôt
 * qu'un trou. Ce n'est pas un composant d'interface : c'est le rendu d'une
 * donnée, et shadcn n'a rien pour ça.
 */
export default function StackLogo({ stack, size = 16 }: { stack: string; size?: number }): React.JSX.Element {
  const f = stackInfo(stack)
  const brand = f ? ((icones as unknown as Record<string, Brand>)[f.icon] ?? null) : null

  if (!brand)
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="inline-block shrink-0 rounded-[3px] bg-muted-foreground/40"
      />
    )

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={brand.title}
      style={{ '--marque': f!.tint } as React.CSSProperties}
      className={`shrink-0 fill-[var(--marque)] ${tooDark(f!.tint) ? 'dark:fill-foreground' : ''}`}
    >
      <path d={brand.path} />
    </svg>
  )
}
