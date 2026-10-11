import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { formatTokens } from '../../shared/format'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * La fenêtre de contexte d'une session, en chiffres d'abord.
 *
 * C'est elle qui décide du moment où la session se fera résumer — donc du
 * moment où elle oubliera ce qu'elle a lu. Elle tenait un quart d'écran avec un
 * anneau ; un chiffre et une barre fine disent la même chose dans la barre des
 * onglets (Zed, Copilot : « 97 k / 200 k »), et le détail vient au clic.
 */

export type ContextWindow = {
  windowSize: number
  baseline: number
  conversation: number
  free: number
  model: string
  cost: number
}

/** La fenêtre d'une session, relue toutes les quatre secondes : elle bouge d'un tour à l'autre. */
export function useContextWindow(session: string): ContextWindow | null {
  const [c, setC] = useState<ContextWindow | null>(null)
  useEffect(() => {
    if (!session) {
      setC(null)
      return
    }
    let alive = true
    const read = (): void => {
      void window.atelier.context(session).then((r) => {
        if (alive) setC(r)
      })
    }
    read()
    const t = setInterval(read, 4000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [session])
  return c
}

export type SessionUsage = NonNullable<Awaited<ReturnType<Window['atelier']['usage']>>>

/**
 * Ce qu'une session a consommé en tout, sous-agents compris — à ne pas
 * confondre avec ce que sa fenêtre contient en ce moment. Relu toutes les dix
 * secondes : c'est un cumul, il ne se lit pas à la seconde.
 */
export function useSessionUsage(session: string): SessionUsage | null {
  const [c, setC] = useState<SessionUsage | null>(null)
  useEffect(() => {
    if (!session) {
      setC(null)
      return
    }
    let alive = true
    const read = (): void => {
      void window.atelier.usage(session).then((r) => {
        if (alive) setC(r)
      })
    }
    read()
    const t = setInterval(read, 10_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [session])
  return c
}

/** Ce que l'API aurait facturé : « 1,74 $ ». */
export const dollars = (n: number): string =>
  `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`

/**
 * `contexte 97 k / 200 k` et une barre de 2 px (« 49 % » dans une barre étroite). Au-delà des trois quarts, le
 * compactage approche : le chiffre passe à l'ambre, c'est le seul moment où la
 * jauge doit attirer l'œil.
 */
export function ContextGauge({ c }: { c: ContextWindow | null }): React.JSX.Element | null {
  if (!c || c.windowSize <= 0) return null
  const used = c.baseline + c.conversation
  const ratio = used / c.windowSize
  const percent = Math.round(ratio * 100)
  const nearFull = ratio > 0.75
  const rows = [
    { label: 'Socle', n: c.baseline, hint: 'rôle, outils, mémoire : chargé à chaque tour' },
    { quoi: 'Échange', n: c.conversation, aide: 'ce qui s’est dit depuis le début' },
    { quoi: 'Libre', n: c.free, aide: 'avant le résumé automatique' },
  ]
  return (
    <Popover>
      <PopoverTrigger
        className="flex h-7 shrink-0 flex-col justify-center gap-[3px] whitespace-nowrap rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
        title={`Fenêtre de contexte : ${percent} % rempli — détail`}
      >
        <span
          className={cn(
            'font-mono text-note leading-none tabular-nums',
            nearFull ? 'text-etat-attention-texte' : 'text-muted-foreground',
          )}
        >
          {/* Dans une barre étroite (requête de conteneur), « 49 % » seul. */}
          <span className="@max-[820px]:hidden">
            contexte {formatTokens(used)} / {formatTokens(c.windowSize)}
          </span>
          <span className="hidden @max-[820px]:inline">{percent} %</span>
        </span>
        <span className="block h-[2px] w-full overflow-hidden rounded-full bg-muted-foreground/15">
          <span
            className={cn('block h-full rounded-full', nearFull ? 'bg-etat-attention' : 'bg-muted-foreground/60')}
            style={{ width: `${Math.min(100, percent)}%` }}
          />
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="flex items-baseline justify-between border-b px-3 py-2">
          <span className="text-ui font-medium">Contexte</span>
          <span className="font-mono text-note text-muted-foreground">{c.model}</span>
        </div>
        <dl className="flex flex-col px-3 py-1.5">
          {rows.map((l) => (
            <div key={l.label} className="flex h-7 items-center gap-2" title={l.hint}>
              <dt className="flex-1 text-note text-muted-foreground">{l.label}</dt>
              <dd className="font-mono text-note tabular-nums">{formatTokens(l.n)}</dd>
              <dd className="w-10 text-right font-mono text-note tabular-nums text-muted-foreground">
                {Math.round((l.n / c.windowSize) * 100)} %
              </dd>
            </div>
          ))}
        </dl>
        {/* Nos sessions passent par l'abonnement : personne ne paie ce coût.
            C'est une mesure de POIDS, la seule qui compare deux sessions. */}
        {c.cost > 0 && (
          <div className="flex h-8 items-center justify-between border-t px-3">
            <span className="text-note text-muted-foreground">Si c&apos;était l&apos;API</span>
            <span className="font-mono text-note tabular-nums">{dollars(c.cost)}</span>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
