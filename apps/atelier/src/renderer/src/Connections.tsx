import { useState } from 'react'
import { Search } from 'lucide-react'
import { isExposed, type Survey, type Server } from '../../shared/types'
import { t } from '../../shared/i18n'
import { StateLabel } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { RowGroup, EmptyRow, Segments } from '@/components/design/settings'

/** A declaration's risk, in the state vocabulary: icon and word. */
function ServerRisk({ s }: { s: Server }): React.JSX.Element {
  if (s.secret === 'inline') return <StateLabel state="error" label={t('mcpSection.risk.inline')} />
  if (s.secret === 'argv') return <StateLabel state="error" label={t('mcpSection.risk.argv')} />
  if (s.secret === 'variable') return <StateLabel state="done" label={t('mcpSection.risk.variable')} />
  return <StateLabel state="pending" label={t('mcpSection.risk.none')} />
}

const DECLARED_IN: Record<Server['scope'], string> = {
  project: '.mcp.json',
  local: t('connections.declaredIn.local'),
  user: t('connections.declaredIn.user'),
}

const SECRET_HINT: Record<Server['secret'], string> = {
  inline: t('connections.secretHint.inline'),
  argv: t('connections.secretHint.argv'),
  variable: t('connections.secretHint.variable'),
  none: '',
}

type RiskFilter = 'all' | 'risky' | 'safe'

/**
 * The inventory of MCP servers and plaintext secrets, as a dense table: server,
 * project, declaration, risk. Filters at the top, no title: the sidebar already
 * says where you are. See docs/design/langage.md, « Tableau de données ». The
 * GitHub account isn't here: it lives in settings, in a single place.
 */
export default function Connections({ inv }: { inv: Survey }): React.JSX.Element {
  const [filter, setFilter] = useState<RiskFilter>('all')
  const [search, setSearch] = useState('')

  const rows = inv.projects.flatMap((p) => p.servers.map((s) => ({ project: p.name, s })))
  const riskyCount = rows.filter((l) => isExposed(l.s)).length
  const q = search.trim().toLowerCase()
  const visibleRows = rows
    .filter((l) => (filter === 'risky' ? isExposed(l.s) : filter === 'safe' ? !isExposed(l.s) : true))
    .filter((l) => !q || l.s.name.toLowerCase().includes(q) || l.project.toLowerCase().includes(q))
    // What needs fixing first, then by project.
    .sort((a, b) => Number(isExposed(b.s)) - Number(isExposed(a.s)) || a.project.localeCompare(b.project))

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-10 flex h-11 items-center gap-3 border-b bg-background px-4">
        <Segments
          label={t('connections.filterByRisk')}
          value={filter}
          options={[
            { id: 'all', name: t('connections.all', { total: rows.length }) },
            { id: 'risky', name: t('connections.risky', { risky: riskyCount }) },
            { id: 'safe', name: t('connections.safe', { safe: rows.length - riskyCount }) },
          ]}
          onChoose={setFilter}
        />
        <label className="flex h-6 w-56 items-center gap-1.5 rounded-md border px-2 text-note text-muted-foreground focus-within:ring-2 focus-within:ring-ring/50">
          <Search className="size-3 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('connections.search')}
            aria-label={t('connections.searchLabel')}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <span className="flex-1" />
        <span className="flex items-center gap-1 text-note text-muted-foreground">
          {t('connections.surveyed')} <RelativeTime date={inv.surveyedAt} />
        </span>
      </div>

      <div className="px-4 py-4">
        <RowGroup>
          <div
            role="row"
            className="grid h-8 grid-cols-[minmax(140px,1.2fr)_minmax(120px,1fr)_minmax(160px,1.2fr)_minmax(150px,1fr)] items-center gap-3 bg-muted px-3 text-note font-medium text-muted-foreground"
          >
            <span>{t('connections.columns.server')}</span>
            <span>{t('connections.columns.project')}</span>
            <span>{t('connections.columns.declaration')}</span>
            <span>{t('connections.columns.risk')}</span>
          </div>
          {visibleRows.length === 0 && (
            <EmptyRow>{rows.length === 0 ? t('connections.noServers') : t('connections.noMatch')}</EmptyRow>
          )}
          {visibleRows.map(({ project, s }) => (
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
                {s.committed && t('connections.committed')}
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
