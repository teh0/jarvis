import { useEffect, useState } from 'react'
import { cn } from 'cn'

/**
 * Le tableau de bord d'une session, à côté de son terminal.
 *
 * Le terminal dit ce qui se passe ; celui-ci dit où on en est. Il commence par
 * la fenêtre de contexte, parce que c'est elle qui décide du moment où la
 * session se fera résumer — donc du moment où elle oubliera ce qu'elle a lu.
 */

type Contexte = {
  fenetre: number
  socle: number
  conversation: number
  libre: number
  modele: string
  cout: number
}

/** Un nombre de jetons, lisible d'un coup d'œil. */
const gros = (n: number): string =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(2)} M`
    : n >= 1000
      ? `${Math.round(n / 1000)} k`
      : String(n)

/**
 * Un anneau. Pas de bibliothèque de graphiques : des arcs SVG et un périmètre
 * suffisent, et une dépendance de 200 Ko pour trois parts ne se défend pas.
 *
 * Les arcs se posent bout à bout en décalant le départ de chacun — c'est ce que
 * fait `stroke-dashoffset`, et c'est pour ça qu'on part du haut (-90°).
 */
function Anneau({
  parts,
  taille = 104,
  epaisseur = 11,
  centre,
  sous,
}: {
  parts: { quoi: string; n: number; ton: string }[]
  taille?: number
  epaisseur?: number
  centre: string
  sous: string
}): React.JSX.Element {
  const total = parts.reduce((t, p) => t + p.n, 0) || 1
  const r = (taille - epaisseur) / 2
  const tour = 2 * Math.PI * r
  let pose = 0

  return (
    <div className="relative shrink-0" style={{ width: taille, height: taille }}>
      <svg width={taille} height={taille} className="-rotate-90">
        <circle
          cx={taille / 2}
          cy={taille / 2}
          r={r}
          fill="none"
          strokeWidth={epaisseur}
          className="stroke-muted"
        />
        {parts.map((p) => {
          const part = p.n / total
          const arc = part * tour
          const el = (
            <circle
              key={p.quoi}
              cx={taille / 2}
              cy={taille / 2}
              r={r}
              fill="none"
              strokeWidth={epaisseur}
              strokeLinecap="butt"
              className={cn(p.ton, 'transition-[stroke-dasharray] duration-500')}
              strokeDasharray={`${arc} ${tour - arc}`}
              strokeDashoffset={-pose}
            >
              <title>{`${p.quoi} · ${p.n.toLocaleString('fr-FR')} jetons`}</title>
            </circle>
          )
          pose += arc
          return el
        })}
      </svg>
      {/* Le chiffre qui compte va au CENTRE : on lit l'anneau pour une seule
          chose, et on ne devrait pas avoir à chercher laquelle. */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <span className="text-lecture font-medium leading-none">{centre}</span>
        <span className="text-micro text-muted-foreground/70">{sous}</span>
      </div>
    </div>
  )
}

export default function Tableau({ session }: { session: string }): React.JSX.Element {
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
    // Ces chiffres bougent d'un tour à l'autre, pas d'une frappe à l'autre.
    const t = setInterval(lire, 4000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [session])

  const plein = c ? c.socle + c.conversation : 0
  const part = c && c.fenetre > 0 ? plein / c.fenetre : 0
  const parts = c
    ? [
        { quoi: 'Socle', n: c.socle, ton: 'stroke-amber-500', pastille: 'bg-amber-500' },
        { quoi: 'Échange', n: c.conversation, ton: 'stroke-primary', pastille: 'bg-primary' },
        {
          quoi: 'Libre',
          n: c.libre,
          ton: 'stroke-muted-foreground/25',
          pastille: 'bg-muted-foreground/25',
        },
      ]
    : []

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-card">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-ui font-medium">Contexte</span>
          {/* Au-delà des trois quarts, le compactage approche : c'est le seul
              moment où ce panneau doit attirer l'œil. */}
          <span
            className={cn(
              'text-note tabular-nums',
              part > 0.75 ? 'text-amber-500' : 'text-muted-foreground',
            )}
          >
            {c ? `${Math.round(part * 100)} % de ${gros(c.fenetre)}` : '—'}
          </span>
        </div>

        {c === null ? (
          <p className="py-6 text-center text-note text-muted-foreground/60">
            Cette session n&apos;a pas encore de tour à lire.
          </p>
        ) : (
          <div className="flex items-center gap-4">
            <Anneau
              parts={parts}
              centre={gros(plein)}
              sous={`sur ${gros(c.fenetre)}`}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {parts.map((p) => (
                <div key={p.quoi} className="flex min-w-0 items-center gap-2">
                  <span className={cn('size-2 shrink-0 rounded-full', p.pastille)} />
                  <span className="min-w-0 flex-1 truncate text-note">{p.quoi}</span>
                  <span className="shrink-0 text-note tabular-nums text-muted-foreground">
                    {gros(p.n)}
                  </span>
                  <span className="w-9 shrink-0 text-right text-note tabular-nums">
                    {Math.round((p.n / (c.fenetre || 1)) * 100)} %
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ce que l'API aurait facturé. Nos sessions passent par l'abonnement,
            donc personne ne le paie : c'est une mesure de POIDS, la seule qui
            compare honnêtement deux sessions entre elles. */}
        {c !== null && c.cout > 0 && (
          <div className="flex items-baseline justify-between gap-2 border-t pt-3">
            <span className="text-note text-muted-foreground">Si c&apos;était l&apos;API</span>
            <span className="text-note tabular-nums">
              {c.cout.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
