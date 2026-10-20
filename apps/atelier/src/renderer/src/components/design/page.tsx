import { cn } from 'cn'

/**
 * A page's container, the same everywhere outside the work surfaces (board, discussion, ticket):
 * the page's margins, then its content centred at 960 px — Livraisons, Projets, Budget, Réglages.
 * `wide` for a data table that needs the room (the MCP inventory), centred too.
 */
export function PageContainer({ children, wide = false }: { children: React.ReactNode; wide?: boolean }): React.JSX.Element {
  return (
    <div className="w-full px-8 pt-[max(1.5rem,var(--bar-clear,0px))] pb-6">
      <div className={cn('mx-auto w-full', wide ? 'max-w-[1280px]' : 'max-w-[960px]')}>{children}</div>
    </div>
  )
}
