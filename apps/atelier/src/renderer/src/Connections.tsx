import { useState } from 'react'
import { Search } from 'lucide-react'
import { isExposed, type Survey, type Server } from '../../shared/types'
import { StateLabel } from '@/components/langage/etat'
import { RelativeTime } from '@/components/langage/divers'
import { RowGroup, EmptyRow, Segments } from '@/components/langage/reglage'

/** Le risque d'une déclaration, dans le vocabulaire des états : icône et mot. */
function ServerRisk({ s }: { s: Server }): React.JSX.Element {
  if (s.secret === 'en-dur') return <StateLabel state="erreur" label="Secret en clair" />
  if (s.secret === 'argv') return <StateLabel state="erreur" label="Secret en argument" />
  if (s.secret === 'variable') return <StateLabel state="fini" label="Variable" />
  return <StateLabel state="en_attente" label="Sans secret" />
}

const DECLARED_IN: Record<Server['scope'], string> = {
  project: '.mcp.json',
  locale: '~/.claude.json · local',
  user: '~/.claude.json · utilisateur',
}

const SECRET_HINT: Record<Server['secret'], string> = {
  'en-dur': 'écrit en dur dans le fichier',
  argv: 'passé en argument : lisible par ps',
  variable: 'lu dans une variable ${VAR}',
  aucun: '',
}

type RiskFilter = 'tous' | 'risque' | 'sains'

/**
 * L'inventaire des serveurs MCP et des secrets en clair, en tableau dense :
 * serveur, projet, déclaration, risque. Des filtres en haut, pas de titre :
 * la barre latérale dit déjà où l'on est. Voir docs/design/langage.md,
 * « Tableau de données ». Le compte GitHub n'est pas ici : il vit dans les
 * réglages, à un seul endroit.
 */
export default function Connections({ inv }: { inv: Survey }): React.JSX.Element {
  const [filter, setFilter] = useState<RiskFilter>('tous')
  const [search, setSearch] = useState('')

  const rows = inv.projects.flatMap((p) => p.servers.map((s) => ({ project: p.name, s })))
  const riskyCount = rows.filter((l) => isExposed(l.s)).length
  const q = search.trim().toLowerCase()
  const visibleRows = rows
    .filter((l) => (filter === 'risque' ? isExposed(l.s) : filter === 'sains' ? !isExposed(l.s) : true))
    .filter((l) => !q || l.s.name.toLowerCase().includes(q) || l.project.toLowerCase().includes(q))
    // Ce qui est à corriger d'abord, puis par projet.
    .sort((a, b) => Number(isExposed(b.s)) - Number(isExposed(a.s)) || a.project.localeCompare(b.project))

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 flex h-11 items-center gap-3 border-b bg-background px-4">
        <Segments
          label="Filtrer par risque"
          value={filter}
          options={[
            { id: 'tous', name: `Tous ${rows.length}` },
            { id: 'risque', name: `À corriger ${riskyCount}` },
            { id: 'sains', name: `Sains ${rows.length - riskyCount}` },
          ]}
          onChoose={setFilter}
        />
        <label className="flex h-6 w-56 items-center gap-1.5 rounded-md border px-2 text-note text-muted-foreground focus-within:ring-2 focus-within:ring-ring/50">
          <Search className="size-3 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Serveur ou projet"
            aria-label="Filtrer par serveur ou projet"
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <span className="flex-1" />
        <span className="flex items-center gap-1 text-note text-muted-foreground">
          Relevé <RelativeTime date={inv.surveyedAt} />
        </span>
      </div>

      <div className="px-4 py-4">
        <RowGroup>
          <div
            role="row"
            className="grid h-8 grid-cols-[minmax(140px,1.2fr)_minmax(120px,1fr)_minmax(160px,1.2fr)_minmax(150px,1fr)] items-center gap-3 bg-muted px-3 text-note font-medium text-muted-foreground"
          >
            <span>Serveur</span>
            <span>Projet</span>
            <span>Déclaration</span>
            <span>Risque</span>
          </div>
          {visibleRows.length === 0 && (
            <EmptyRow>{rows.length === 0 ? 'Aucun serveur MCP déclaré.' : 'Aucun serveur pour ce filtre.'}</EmptyRow>
          )}
          {visibleRows.map(({ project: project, s }) => (
            <div
              key={`${project}:${s.name}:${s.scope}`}
              role="row"
              title={SECRET_HINT[s.secret] || undefined}
              className="grid h-8 grid-cols-[minmax(140px,1.2fr)_minmax(120px,1fr)_minmax(160px,1.2fr)_minmax(150px,1fr)] items-center gap-3 px-3 hover:bg-accent/50"
            >
              <span className="truncate font-mono text-note">{s.name}</span>
              <span className="truncate text-ui">{project}</span>
              <span className="truncate font-mono text-note text-muted-foreground">
                {DECLARED_IN[s.scope]}
                {s.committed && ' · commité'}
              </span>
              <span>
                <ServerRisk s={s} />
              </span>
            </div>
          ))}
        </RowGroup>
      </div>
    </div>
  )
}
