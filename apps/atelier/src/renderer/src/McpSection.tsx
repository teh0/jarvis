import { useEffect, useMemo, useState } from 'react'
import { FileJson, Plus, Trash2 } from 'lucide-react'
import ServiceMark from './ServiceMark'
import McpProposals, { VariableHint } from './McpProposals'
import {
  CATALOGUE,
  catalogueOf,
  proposalsFor,
  secretKind,
  toVariables,
  varsOf,
  type Catalogue,
  type McpContext,
  type McpServer,
  type SecretKind,
} from '../../shared/mcp'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StateLabel } from '@/components/design/state'
import { RowGroup, SettingsRow, EmptyRow, SettingsSection } from '@/components/design/settings'
import { openAtLine } from './lib/editors'

/**
 * A repo's MCP servers, as settings rows: name, command or URL in mono,
 * credentials state. The file is the last row; « Modifier le fichier » opens it
 * in the default editor, and it is read again on return.
 *
 * The atelier has no format of its own — it writes the same `.mcp.json` as
 * `claude mcp add --scope project`, readable and editable by hand.
 */
export default function McpSection({
  repo,
  onCount,
}: {
  repo: string
  onCount?: (n: number) => void
}): React.JSX.Element {
  const [servers, setServers] = useState<Record<string, McpServer>>({})
  const [initial, setInitial] = useState('')
  const [preview, setPreview] = useState('')
  const [loaded, setLoaded] = useState(false)
  // What the file holds on disk: the proposals leave out what is already there.
  const [onDisk, setOnDisk] = useState<Record<string, McpServer>>({})
  const [context, setContext] = useState<McpContext | null>(null)
  const [moved, setMoved] = useState<Record<string, string[]>>({})

  useEffect(() => {
    const reload = (): void => {
      void window.atelier.readMcp(repo).then((r) => {
        setServers(r.servers)
        setOnDisk(r.servers)
        setInitial(r.raw)
        setLoaded(true)
        onCount?.(Object.keys(r.servers).length)
      })
    }
    reload()
    void window.atelier.mcpContext(repo).then(setContext)
    // The file is also edited in the editor: read it again on return.
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo])

  useEffect(() => {
    if (loaded) void window.atelier.previewMcp(servers).then(setPreview)
  }, [servers, loaded])

  const vars = useMemo(() => [...new Set(Object.values(servers).flatMap(varsOf))].sort(), [servers])
  const risky = Object.entries(servers).filter(([, s]) => ['inline', 'argv'].includes(secretKind(s)))
  const changed = loaded && preview !== initial
  const addable = CATALOGUE.filter((c) => !(c.id in servers))

  const proposals = useMemo(() => (context ? proposalsFor(context, onDisk) : []), [context, onDisk])

  const toVariable = (name: string, s: McpServer): void => {
    const r = toVariables(name, s)
    setServers((l) => ({ ...l, [name]: r.server }))
    setMoved((m) => ({ ...m, [name]: r.vars }))
  }

  const add = (c: Catalogue): void =>
    setServers((l) => ({ ...l, [c.id]: structuredClone(c.template) }))

  const drop = (name: string): void =>
    setServers((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== name)))

  const mcpFile = `${repo}/.mcp.json`
  const fileExists = initial !== ''
  const writeFile = (): void =>
    void window.atelier.writeMcp(repo, servers).then((t) => {
      setInitial(t)
      setOnDisk(servers)
      onCount?.(Object.keys(servers).length)
    })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-7 items-center gap-2">
        <span className="flex-1">
          {risky.length > 0 && (
            <StateLabel
              state="error"
              label={t('mcpSection.plainIds', { count: risky.length })}
            />
          )}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-7 text-ui" disabled={addable.length === 0}>
              <Plus />
              {t('mcpSection.addServer')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-note text-muted-foreground">{t('mcpSection.knownServices')}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {addable.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => add(c)} className="items-start gap-2.5 text-ui">
                <ServiceMark icon={c.icon} tint={c.tint} size={14} />
                <span className="flex flex-col gap-0.5">
                  <span>{c.name}</span>
                  {c.note && <span className="text-note text-muted-foreground">{c.note}</span>}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* One server = one settings row: the name, what it launches or calls
          in mono, its credentials state. The file itself is one more row, at
          the bottom, which opens in the editor. */}
      <RowGroup>
        {loaded && Object.keys(servers).length === 0 && <EmptyRow>{t('mcpSection.none')}</EmptyRow>}
        {!loaded && <EmptyRow>{t('settings.reading')}</EmptyRow>}
        {Object.entries(servers).map(([name, s]) => {
          const c = catalogueOf(name)
          const v = varsOf(s)
          return (
            <SettingsRow
              key={name}
              label={
                <span className="flex items-center gap-2">
                  <ServiceMark icon={c?.icon} tint={c?.tint} size={14} />
                  {c?.name ?? name}
                  <span className="font-mono text-note font-normal text-muted-foreground">
                    {'type' in s && s.type ? s.type : 'stdio'}
                  </span>
                </span>
              }
              description={
                moved[name] ? (
                  <VariableHint vars={moved[name]} committed={context?.committed ?? null} />
                ) : (
                  <span className="block truncate font-mono" title={v.length ? t('mcpSection.variables', { names: v.join(', ') }) : undefined}>
                    {'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}
                  </span>
                )
              }
            >
              {['inline', 'argv'].includes(secretKind(s)) && (
                <Button variant="outline" size="sm" className="h-6 text-note" onClick={() => toVariable(name, s)}>
                  {t('mcpStep.toVariable')}
                </Button>
              )}
              <SecretRisk k={secretKind(s)} />
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={() => drop(name)}
                title={t('mcpSection.remove')}
                aria-label={t('mcpSection.removeNamed', { name: c?.name ?? name })}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </SettingsRow>
          )
        })}
        {vars.length > 0 && (
          <SettingsRow
            label={t('mcpSection.expectedVars')}
            description={t('mcpSection.expectedVarsHelp')}
          >
            <span className="flex max-w-[280px] flex-wrap justify-end gap-1">
              {vars.map((v) => (
                <code key={v} className="rounded-[4px] border bg-muted px-1 font-mono text-note">
                  {v}
                </code>
              ))}
            </span>
          </SettingsRow>
        )}
        <SettingsRow
          label={
            <span className="flex items-center gap-2">
              <FileJson className="size-3.5 shrink-0 text-trait" aria-hidden />
              {mcpFile.replace(/^\/Users\/[^/]+/, '~')}
            </span>
          }
          mono
          description={changed ? t('mcpSection.unwritten') : undefined}
        >
          {fileExists && (
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => void openAtLine(mcpFile, 1)}>
              {t('mcpSection.editFile')}
            </Button>
          )}
          {changed && (
            <Button size="sm" className="h-7 text-ui" onClick={writeFile}>
              {t('mcpSection.writeFile')}
            </Button>
          )}
        </SettingsRow>
      </RowGroup>

      {proposals.length > 0 && (
        <SettingsSection title={t('mcpSection.proposed')} className="mt-5">
          <McpProposals
            proposals={proposals}
            checked={(id) => id in servers}
            onToggle={(p, on) => (on ? add(p.entry) : drop(p.entry.id))}
          />
        </SettingsSection>
      )}
    </div>
  )
}

/**
 * A declaration's risk, in the state vocabulary: a secret in plaintext or in an
 * argument is an error to fix; a variable is fine.
 */
export function SecretRisk({ k }: { k: SecretKind }): React.JSX.Element {
  if (k === 'inline') return <StateLabel state="error" label={t('mcpSection.risk.inline')} />
  if (k === 'argv') return <StateLabel state="error" label={t('mcpSection.risk.argv')} />
  if (k === 'variable') return <StateLabel state="done" label={t('mcpSection.risk.variable')} />
  return <StateLabel state="pending" label={t('mcpSection.risk.none')} />
}
