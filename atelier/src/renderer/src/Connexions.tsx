import { enClair, type Releve, type ProjetConnexions, type Serveur, type EtatGh } from '../../partage/types'
import CompteGitHub from './CompteGitHub'

const MOTIF: Record<Serveur['secret'], string> = {
  'en-dur': 'en dur dans le fichier',
  argv: 'en argument — visible par ps',
  variable: '${VAR}',
  aucun: '',
}

function Puce({ s }: { s: Serveur }): React.JSX.Element {
  const souci = enClair(s)
  const bon = s.secret === 'variable'
  const classe = souci
    ? 'bg-alerte-fond text-alerte-texte border-alerte-bord'
    : bon
      ? 'bg-succes-fond text-succes-texte border-succes/30'
      : 'bg-creux text-second border-bordure'
  return (
    <span
      title={MOTIF[s.secret] || s.portee}
      className={`inline-flex items-center gap-1.5 rounded-chip border px-2.5 py-1.5 font-mono text-[11px] leading-none ${classe}`}
    >
      {souci && (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="shrink-0">
          <path d="M12 8v5M12 17h.01" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      )}
      {s.nom}
    </span>
  )
}

function Chiffre({ n, quoi, alerte }: { n: number; quoi: string; alerte?: boolean }): React.JSX.Element {
  return (
    <div className={`flex-1 rounded-carte border bg-surface px-4 py-3.5 ${alerte ? 'border-alerte-bord' : 'border-bordure'}`}>
      <div className={`text-[32px] font-medium leading-none tabular-nums ${alerte ? 'text-alerte-texte' : 'text-encre'}`}>{n}</div>
      <div className="mt-1.5 text-xs leading-snug text-discret">{quoi}</div>
    </div>
  )
}

function Ligne({ p }: { p: ProjetConnexions }): React.JSX.Element {
  const souci = p.serveurs.some(enClair)
  const portee = [...new Set(p.serveurs.map((s) => s.portee))].join(' + ')
  const commite = p.serveurs.some((s) => s.commite === true)
  return (
    <div className={`flex flex-wrap items-start justify-between gap-4 border-b border-creux px-4.5 py-3.5 ${souci ? 'bg-[#fffcf5]' : ''}`}>
      <div className="w-[220px] shrink-0">
        <div className="mb-0.5 flex items-center gap-2">
          <span className={`size-2 shrink-0 rounded-full ${souci ? 'bg-alerte' : 'bg-succes'}`} />
          <span className="truncate text-sm font-semibold">{p.nom}</span>
        </div>
        <code className="font-mono text-[11px] text-discret">
          {portee}
          {commite && ' · commité'}
        </code>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {p.serveurs.map((s) => (
          <Puce key={s.nom + s.portee} s={s} />
        ))}
      </div>
    </div>
  )
}

export default function Connexions({
  inv,
  gh,
  rechargerGh,
}: {
  inv: Releve
  gh: EtatGh | null
  rechargerGh: () => void
}): React.JSX.Element {
  const tous = inv.projets.flatMap((p) => p.serveurs)
  const distincts = new Set(tous.map((s) => s.nom)).size
  const nbEnClair = tous.filter(enClair).length
  const aCorriger = inv.projets.flatMap((p) =>
    p.serveurs.filter(enClair).map((s) => ({ projet: p.nom, s })),
  )

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">Les connexions</h1>
      <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-discret">
        Quels serveurs MCP sont actifs, sur quel projet, et d'où vient leur identifiant. Lu dans les{' '}
        <code className="font-mono text-[13px]">.mcp.json</code> des dépôts et dans la configuration de la machine.
      </p>

      <h2 className="mb-3 mt-7 text-[22px] font-medium leading-tight">Le compte GitHub</h2>
      <CompteGitHub gh={gh} recharger={rechargerGh} />

      <h2 className="mb-3 mt-8 text-[22px] font-medium leading-tight">Les serveurs MCP</h2>
      <div className="flex flex-wrap gap-3">
        <Chiffre n={inv.projets.length} quoi="projets avec au moins un serveur" />
        <Chiffre n={distincts} quoi="serveurs distincts" />
        <Chiffre n={nbEnClair} quoi="identifiants en clair" alerte={nbEnClair > 0} />
      </div>

      <div className="mt-6 overflow-hidden rounded-carte border border-bordure bg-surface shadow-carte">
        {inv.projets.map((p) => (
          <Ligne key={p.chemin} p={p} />
        ))}
      </div>

      {aCorriger.length > 0 && (
        <>
          <h2 className="mb-1.5 mt-8 text-[22px] font-medium leading-tight">À corriger</h2>
          <p className="mb-3.5 max-w-[72ch] text-sm leading-relaxed text-discret">
            Un identifiant écrit en clair, ou passé en argument de ligne de commande, est lisible par tout process de
            la machine avec <code className="font-mono text-[13px]">ps</code>.
          </p>
          <div className="overflow-hidden rounded-carte border border-alerte-bord bg-surface">
            {aCorriger.map(({ projet, s }) => (
              <div key={projet + s.nom} className="flex flex-wrap items-center gap-2.5 border-b border-creux px-4.5 py-3">
                <span className="size-[7px] shrink-0 rounded-full bg-alerte" />
                <span className="text-sm font-medium">{projet}</span>
                <code className="font-mono text-xs text-discret">{s.nom}</code>
                <span className="rounded-chip border border-alerte-bord bg-alerte-fond px-2 py-1 text-[11px] font-medium leading-none text-alerte-texte">
                  {MOTIF[s.secret]}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="mt-6 font-mono text-[11px] text-discret">
        relevé le {new Date(inv.releveLe).toLocaleString('fr-FR')}
      </p>
    </div>
  )
}
