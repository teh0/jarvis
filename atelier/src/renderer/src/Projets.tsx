import type { Projet, Perimetre } from '../../partage/types'

function Etat({ p }: { p: Projet }): React.JSX.Element {
  const { branche, sale, derriere, devant } = p.git
  const bouts = [
    devant ? `${devant} devant` : null,
    derriere ? `${derriere} derrière` : null,
    sale ? `${sale} modifié${sale > 1 ? 's' : ''}` : null,
  ].filter(Boolean)
  return (
    <span className="flex flex-wrap gap-1.5">
      <span className="rounded-chip border border-bordure bg-creux px-2 py-1 font-mono text-[11px] leading-none text-second">
        {branche}
      </span>
      {bouts.map((b) => (
        <span
          key={b}
          className="rounded-chip border border-alerte-bord bg-alerte-fond px-2 py-1 font-mono text-[11px] leading-none text-alerte-texte"
        >
          {b}
        </span>
      ))}
    </span>
  )
}

function Ligne({ s }: { s: Perimetre }): React.JSX.Element {
  return (
    <div className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 ${s.bibliotheque ? 'opacity-60' : ''}`}>
      <code className="rounded-chip bg-creux px-2 py-0.5 font-mono text-[13px] text-encre">{s.chemin}</code>
      <span className="text-[13px] text-discret">{s.stack}</span>
      <code className="font-mono text-xs text-discret">{s.skill}</code>
      <span className="font-mono text-[11px] text-trait">d'après {s.preuve}</span>
      {s.bibliotheque && (
        <span className="rounded-chip border border-bordure px-2 py-0.5 text-[11px] leading-none text-discret">
          bibliothèque — un ticket la touche, il ne la vise pas
        </span>
      )}
    </div>
  )
}

export default function Projets({ projets }: { projets: Projet[] }): React.JSX.Element {
  const perimetres = projets.reduce((n, p) => n + p.perimetres.length, 0)
  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">Les projets</h1>
      <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-discret">
        {projets.length} dépôts avec un remote GitHub, {perimetres} périmètres. Les périmètres sont lus sur le
        disque, pas saisis : chaque verdict nomme le fichier qui l'a produit.
      </p>

      <div className="mt-6 flex flex-col gap-3.5">
        {projets.map((p) => (
          <article key={p.chemin} className="rounded-carte border border-bordure bg-surface px-6 py-5 shadow-carte">
            <div className="flex flex-wrap items-center justify-between gap-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <h2 className="text-[17px] font-semibold">{p.nom}</h2>
                {p.monorepo && (
                  <span className="rounded-chip border border-primaire-bord bg-primaire-fond px-2 py-0.5 text-[11px] font-medium leading-none text-primaire">
                    monorepo
                  </span>
                )}
              </div>
              <Etat p={p} />
            </div>

            <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2.5">
              <div className="min-w-0">
                <dt className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Dépôt</dt>
                <dd className="font-mono text-[13px] text-second">{p.slug}</dd>
              </div>
              <div className="min-w-0">
                <dt className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Local</dt>
                <dd className="break-all font-mono text-[13px] text-second">{p.chemin.replace(/^\/Users\/[^/]+/, '~')}</dd>
              </div>
            </dl>

            {p.perimetres.length > 0 && (
              <div className="mt-5 border-t border-creux pt-4">
                <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
                  Périmètres
                </div>
                <div className="flex flex-col gap-2.5">
                  {p.perimetres.map((s) => (
                    <Ligne key={s.chemin} s={s} />
                  ))}
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
