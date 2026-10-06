import type { Projet, Perimetre, LienGitHub, EtatGh } from '../../partage/types'
import Logo from './Logo'
import Chemin from './Chemin'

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

function Lien({ l }: { l: LienGitHub | undefined }): React.JSX.Element {
  if (!l) return <span className="font-mono text-[13px] text-trait">vérification…</span>

  if (!l.accessible)
    return (
      <span
        title={l.motif ?? ''}
        className="inline-flex items-center gap-1.5 rounded-chip border border-alerte-bord bg-alerte-fond px-2 py-1 text-[11px] font-medium leading-none text-alerte-texte"
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="shrink-0">
          <path d="M12 8v5M12 17h.01" /><circle cx="12" cy="12" r="9" />
        </svg>
        injoignable
      </span>
    )

  const soucis = [
    l.archive ? 'archivé' : null,
    l.issuesActives === false ? 'issues désactivées' : null,
  ].filter(Boolean) as string[]

  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] text-discret tabular-nums">
        {l.issuesOuvertes} issue{(l.issuesOuvertes ?? 0) > 1 ? 's' : ''}
        {l.prOuvertes ? ` · ${l.prOuvertes} PR` : ''}
      </span>
      {l.prive && (
        <span className="rounded-chip border border-bordure bg-creux px-2 py-0.5 text-[11px] leading-none text-discret">
          privé
        </span>
      )}
      {soucis.map((m) => (
        <span key={m} className="rounded-chip border border-alerte-bord bg-alerte-fond px-2 py-0.5 text-[11px] font-medium leading-none text-alerte-texte">
          {m}
        </span>
      ))}
    </span>
  )
}

function Ligne({ s, depot }: { s: Perimetre; depot: string }): React.JSX.Element {
  return (
    <div className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 ${s.bibliotheque ? 'opacity-60' : ''}`}>
      <Chemin chemin={depot + (s.chemin === '.' ? '' : '/' + s.chemin.replace(/\/$/, ''))} libelle={s.chemin} />
      <span className="flex items-center gap-2 text-[13px] text-second">
        <Logo stack={s.stack} />
        {s.stack}
      </span>
      {s.skill !== '—' &&
        (s.skillInstalle ? (
          <code className="font-mono text-xs text-discret">{s.skill}</code>
        ) : (
          <span
            title="Ce skill n'est posé nulle part sur cette machine : un agent ne pourra pas le charger."
            className="inline-flex items-center gap-1.5 rounded-chip border border-alerte-bord bg-alerte-fond px-2 py-0.5 font-mono text-[11px] leading-none text-alerte-texte"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="shrink-0">
              <path d="M12 8v5M12 17h.01" />
              <circle cx="12" cy="12" r="9" />
            </svg>
            {s.skill} manquant
          </span>
        ))}
      <span className="font-mono text-[11px] text-trait">d'après {s.preuve}</span>
      {s.bibliotheque && (
        <span className="rounded-chip border border-bordure px-2 py-0.5 text-[11px] leading-none text-discret">
          bibliothèque — un ticket la touche, il ne la vise pas
        </span>
      )}
    </div>
  )
}

export default function Projets({
  projets,
  ouvrirAjout,
  retirer,
  liens,
  gh,
}: {
  projets: Projet[]
  ouvrirAjout: () => void
  retirer: (chemin: string) => void
  liens: Map<string, LienGitHub>
  gh: EtatGh | null
}): React.JSX.Element {
  const perimetres = projets.reduce((n, p) => n + p.perimetres.length, 0)

  if (projets.length === 0)
    return (
      <div className="mx-auto flex h-full max-w-[560px] flex-col justify-center px-8">
        <h1 className="text-[30px] font-medium leading-tight">Aucun projet pour l'instant</h1>
        <p className="mt-3.5 max-w-[54ch] text-[15px] leading-relaxed text-discret">
          Un projet, c'est un dépôt GitHub et son dossier sur cette machine. Les tickets viendront des issues du
          dépôt, le travail se fera dans le dossier.
        </p>
        <button
          type="button"
          onClick={ouvrirAjout}
          className="mt-7 inline-flex min-h-11 w-fit items-center gap-2 rounded-bouton bg-primaire px-5 text-[15px] font-semibold text-white shadow-haute"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Ajouter mon premier projet
        </button>
      </div>
    )

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-medium leading-tight">Les projets</h1>
          <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-discret">
            {projets.length} projet{projets.length > 1 ? 's' : ''}, {perimetres} périmètre
            {perimetres > 1 ? 's' : ''}. Les périmètres sont lus sur le disque, pas saisis : chaque verdict nomme le
            fichier qui l'a produit.
          </p>
        </div>
        <button
          type="button"
          onClick={ouvrirAjout}
          className="inline-flex min-h-11 items-center gap-2 rounded-bouton bg-primaire px-4 text-sm font-semibold text-white shadow-haute"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Ajouter un projet
        </button>
      </div>

      {gh && (!gh.installe || !gh.connecte) && (
        <div className="mt-5 flex items-start gap-2.5 rounded-carte border border-alerte-bord bg-alerte-fond px-4 py-3">
          <span className="mt-1.5 size-[7px] shrink-0 rounded-full bg-alerte" />
          <p className="text-[13px] leading-relaxed text-alerte-texte">
            {!gh.installe
              ? "GitHub CLI n'est pas installé. Sans lui, aucun ticket ne peut être lu : installe-le avec « brew install gh »."
              : "GitHub CLI n'est pas connecté. Lance « gh auth login » : sans accès, les dépôts privés restent injoignables."}
          </p>
        </div>
      )}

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
              <div className="flex items-center gap-3">
                <Etat p={p} />
                <button
                  type="button"
                  onClick={() => retirer(p.chemin)}
                  title="Retirer de l'atelier — le dépôt n'est pas touché"
                  className="min-h-8 rounded-bouton border border-bordure px-2.5 text-xs text-discret hover:bg-creux hover:text-second"
                >
                  Retirer
                </button>
              </div>
            </div>

            <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-2.5">
              <div className="min-w-0">
                <dt className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Dépôt</dt>
                <dd className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[13px] text-second">{p.slug}</span>
                  <Lien l={liens.get(p.slug)} />
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">Local</dt>
                <dd><Chemin chemin={p.chemin} /></dd>
              </div>
            </dl>

            {p.perimetres.length > 0 && (
              <div className="mt-5 border-t border-creux pt-4">
                <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.07em] text-discret">
                  Périmètres
                </div>
                <div className="flex flex-col gap-2.5">
                  {p.perimetres.map((s) => (
                    <Ligne key={s.chemin} s={s} depot={p.chemin} />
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
