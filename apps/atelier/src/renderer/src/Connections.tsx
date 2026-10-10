import { useState } from 'react'
import { Search } from 'lucide-react'
import { isExposed, type Survey, type Server, type GhState } from '../../shared/types'
import GitHubAccount from './GitHubAccount'
import { Etat } from '@/components/langage/etat'
import { TempsRelatif } from '@/components/langage/divers'
import { Cadre, LigneVide, Segments } from '@/components/langage/reglage'

/** Le risque d'une déclaration, dans le vocabulaire des états : icône et mot. */
function Risque({ s }: { s: Server }): React.JSX.Element {
  if (s.secret === 'en-dur') return <Etat etat="erreur" libelle="Secret en clair" />
  if (s.secret === 'argv') return <Etat etat="erreur" libelle="Secret en argument" />
  if (s.secret === 'variable') return <Etat etat="fini" libelle="Variable" />
  return <Etat etat="en_attente" libelle="Sans secret" />
}

const DECLARATION: Record<Server['scope'], string> = {
  project: '.mcp.json',
  locale: '~/.claude.json · local',
  user: '~/.claude.json · utilisateur',
}

const AIDE: Record<Server['secret'], string> = {
  'en-dur': 'écrit en dur dans le fichier',
  argv: 'passé en argument : lisible par ps',
  variable: 'lu dans une variable ${VAR}',
  aucun: '',
}

type Filtre = 'tous' | 'risque' | 'sains'

/**
 * L'inventaire des serveurs MCP et des secrets en clair, en tableau dense :
 * serveur, projet, déclaration, risque. Des filtres en haut, pas de titre :
 * la barre latérale dit déjà où l'on est. Voir docs/design/langage.md,
 * « Tableau de données ».
 */
export default function Connections({
  inv,
  gh,
  rechargerGh,
}: {
  inv: Survey
  gh: GhState | null
  rechargerGh: () => void
}): React.JSX.Element {
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [texte, setTexte] = useState('')

  const lignes = inv.projects.flatMap((p) => p.servers.map((s) => ({ projet: p.name, s })))
  const nbRisque = lignes.filter((l) => isExposed(l.s)).length
  const q = texte.trim().toLowerCase()
  const visibles = lignes
    .filter((l) => (filtre === 'risque' ? isExposed(l.s) : filtre === 'sains' ? !isExposed(l.s) : true))
    .filter((l) => !q || l.s.name.toLowerCase().includes(q) || l.projet.toLowerCase().includes(q))
    // Ce qui est à corriger d'abord, puis par projet.
    .sort((a, b) => Number(isExposed(b.s)) - Number(isExposed(a.s)) || a.projet.localeCompare(b.projet))

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 flex h-11 items-center gap-3 border-b bg-background px-4">
        <Segments
          etiquette="Filtrer par risque"
          valeur={filtre}
          options={[
            { id: 'tous', nom: `Tous ${lignes.length}` },
            { id: 'risque', nom: `À corriger ${nbRisque}` },
            { id: 'sains', nom: `Sains ${lignes.length - nbRisque}` },
          ]}
          surChoix={setFiltre}
        />
        <label className="flex h-6 w-56 items-center gap-1.5 rounded-md border px-2 text-note text-muted-foreground focus-within:ring-2 focus-within:ring-ring/50">
          <Search className="size-3 shrink-0" />
          <input
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            placeholder="Serveur ou projet"
            aria-label="Filtrer par serveur ou projet"
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <span className="flex-1" />
        <span className="flex items-center gap-1 text-note text-muted-foreground">
          Relevé <TempsRelatif date={inv.surveyedAt} />
        </span>
      </div>

      <div className="px-4 py-4">
        <Cadre>
          <div
            role="row"
            className="grid h-8 grid-cols-[minmax(140px,1.2fr)_minmax(120px,1fr)_minmax(160px,1.2fr)_minmax(150px,1fr)] items-center gap-3 bg-muted px-3 text-note font-medium text-muted-foreground"
          >
            <span>Serveur</span>
            <span>Projet</span>
            <span>Déclaration</span>
            <span>Risque</span>
          </div>
          {visibles.length === 0 && (
            <LigneVide>{lignes.length === 0 ? 'Aucun serveur MCP déclaré.' : 'Aucun serveur pour ce filtre.'}</LigneVide>
          )}
          {visibles.map(({ projet, s }) => (
            <div
              key={`${projet}:${s.name}:${s.scope}`}
              role="row"
              title={AIDE[s.secret] || undefined}
              className="grid h-8 grid-cols-[minmax(140px,1.2fr)_minmax(120px,1fr)_minmax(160px,1.2fr)_minmax(150px,1fr)] items-center gap-3 px-3 hover:bg-accent/50"
            >
              <span className="truncate font-mono text-note">{s.name}</span>
              <span className="truncate text-ui">{projet}</span>
              <span className="truncate font-mono text-note text-muted-foreground">
                {DECLARATION[s.scope]}
                {s.committed && ' · commité'}
              </span>
              <span>
                <Risque s={s} />
              </span>
            </div>
          ))}
        </Cadre>

        <h2 className="mb-2 mt-6 text-ui font-semibold">GitHub</h2>
        <GitHubAccount gh={gh} recharger={rechargerGh} />
      </div>
    </div>
  )
}
