import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { jetons } from '../../shared/format'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * La fenêtre de contexte d'une session, en chiffres d'abord.
 *
 * C'est elle qui décide du moment où la session se fera résumer — donc du
 * moment où elle oubliera ce qu'elle a lu. Elle tenait un quart d'écran avec un
 * anneau ; un chiffre et une barre fine disent la même chose dans la barre des
 * onglets (Zed, Copilot : « 97 k / 200 k »), et le détail vient au clic.
 */

export type Contexte = {
  fenetre: number
  socle: number
  conversation: number
  libre: number
  modele: string
  cout: number
}

/** La fenêtre d'une session, relue toutes les quatre secondes : elle bouge d'un tour à l'autre. */
export function useContexte(session: string): Contexte | null {
  const [c, setC] = useState<Contexte | null>(null)
  useEffect(() => {
    if (!session) {
      setC(null)
      return
    }
    let vif = true
    const lire = (): void => {
      void window.atelier.contexte(session).then((r) => {
        if (vif) setC(r)
      })
    }
    lire()
    const t = setInterval(lire, 4000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [session])
  return c
}

export type Consommation = NonNullable<Awaited<ReturnType<Window['atelier']['consommation']>>>

/**
 * Ce qu'une session a consommé en tout, sous-agents compris — à ne pas
 * confondre avec ce que sa fenêtre contient en ce moment. Relu toutes les dix
 * secondes : c'est un cumul, il ne se lit pas à la seconde.
 */
export function useConsommation(session: string): Consommation | null {
  const [c, setC] = useState<Consommation | null>(null)
  useEffect(() => {
    if (!session) {
      setC(null)
      return
    }
    let vif = true
    const lire = (): void => {
      void window.atelier.consommation(session).then((r) => {
        if (vif) setC(r)
      })
    }
    lire()
    const t = setInterval(lire, 10_000)
    return () => {
      vif = false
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
export function JaugeContexte({ c }: { c: Contexte | null }): React.JSX.Element | null {
  if (!c || c.fenetre <= 0) return null
  const plein = c.socle + c.conversation
  const part = plein / c.fenetre
  const pc = Math.round(part * 100)
  const proche = part > 0.75
  const lignes = [
    { quoi: 'Socle', n: c.socle, aide: 'rôle, outils, mémoire : chargé à chaque tour' },
    { quoi: 'Échange', n: c.conversation, aide: 'ce qui s’est dit depuis le début' },
    { quoi: 'Libre', n: c.libre, aide: 'avant le résumé automatique' },
  ]
  return (
    <Popover>
      <PopoverTrigger
        className="flex h-7 shrink-0 flex-col justify-center gap-[3px] whitespace-nowrap rounded-md px-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
        title={`Fenêtre de contexte : ${pc} % rempli — détail`}
      >
        <span
          className={cn(
            'font-mono text-note leading-none tabular-nums',
            proche ? 'text-etat-attention-texte' : 'text-muted-foreground',
          )}
        >
          {/* Dans une barre étroite (requête de conteneur), « 49 % » seul. */}
          <span className="@max-[820px]:hidden">
            contexte {jetons(plein)} / {jetons(c.fenetre)}
          </span>
          <span className="hidden @max-[820px]:inline">{pc} %</span>
        </span>
        <span className="block h-[2px] w-full overflow-hidden rounded-full bg-muted-foreground/15">
          <span
            className={cn('block h-full rounded-full', proche ? 'bg-etat-attention' : 'bg-muted-foreground/60')}
            style={{ width: `${Math.min(100, pc)}%` }}
          />
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="flex items-baseline justify-between border-b px-3 py-2">
          <span className="text-ui font-medium">Contexte</span>
          <span className="font-mono text-note text-muted-foreground">{c.modele}</span>
        </div>
        <dl className="flex flex-col px-3 py-1.5">
          {lignes.map((l) => (
            <div key={l.quoi} className="flex h-7 items-center gap-2" title={l.aide}>
              <dt className="flex-1 text-note text-muted-foreground">{l.quoi}</dt>
              <dd className="font-mono text-note tabular-nums">{jetons(l.n)}</dd>
              <dd className="w-10 text-right font-mono text-note tabular-nums text-muted-foreground">
                {Math.round((l.n / c.fenetre) * 100)} %
              </dd>
            </div>
          ))}
        </dl>
        {/* Nos sessions passent par l'abonnement : personne ne paie ce coût.
            C'est une mesure de POIDS, la seule qui compare deux sessions. */}
        {c.cout > 0 && (
          <div className="flex h-8 items-center justify-between border-t px-3">
            <span className="text-note text-muted-foreground">Si c&apos;était l&apos;API</span>
            <span className="font-mono text-note tabular-nums">{dollars(c.cout)}</span>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
