import { useEffect, useMemo, useState } from 'react'
import { FileJson, KeyRound, Plus, SquareArrowOutUpRight, Trash2 } from '@/components/ui/icons'
import ServerHealth, { useMcpHealth } from './serverHealth'
import ServiceMark from './serviceMark'
import McpProposals, { useEnvHas } from './mcpProposals'
import GlobalMcp from './globalMcp'
import {
  CATALOGUE,
  catalogueOf,
  fieldOf,
  isPresent,
  proposalsFor,
  secretKind,
  toVariables,
  varsOf,
  type Catalogue,
  type McpContext,
  type McpServer,
  type SecretKind,
} from '../../../../shared/mcp'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StateLabel } from '@/components/ui/state'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { openAtLine } from '../../lib/editors'
import { cn } from 'cn'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * A repo's MCP servers, as settings rows: name, command or URL in mono,
 * credentials state. The file is the last row; 'Edit the file' opens it
 * in the default editor, and it is read again on return.
 *
 * The atelier has no format of its own — it writes the same `.mcp.json` as
 * `claude mcp add --scope project`, readable and editable by hand.
 *
 * One gesture per service: adding it writes the file at once and asks for its token, which goes
 * into the project's secrets under the name the file reads (`${VAR}`) — the sessions get it from
 * there. No variable to name, no shell profile, no restart.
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
  // The tokens to paste (the variables a server reads that reach no session yet), and a tick to
  // read their state again once one is saved.
  const [asking, setAsking] = useState<string[] | null>(null)
  // A token moved out of a committed file: the old one stays in git's history.
  const [leaked, setLeaked] = useState(false)
  const [tick, setTick] = useState(0)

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
    // …and when a session installs a server (mcp_add).
    const off = window.atelier.onMcpChanged(reload)
    return () => (window.removeEventListener('focus', reload), off())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo])

  useEffect(() => {
    if (loaded) void window.atelier.previewMcp(servers).then(setPreview)
  }, [servers, loaded])

  const { health, recheck } = useMcpHealth(repo, onDisk, loaded, tick)

  const vars = useMemo(() => [...new Set(Object.values(servers).flatMap(varsOf))].sort(), [servers])
  const env = useEnvHas(vars, repo, tick)
  const risky = Object.entries(servers).filter(([, s]) => ['inline', 'argv'].includes(secretKind(s)))
  // No file and no server: nothing to write, though the empty file's text differs from the empty string.
  const changed = loaded && preview !== initial && !(initial === '' && Object.keys(servers).length === 0)
  // A service already there under another name (`supabase-prod`) isn't offered again: the proposals' own test.
  const addable = CATALOGUE.filter((c) => !isPresent(c, servers))

  const proposals = useMemo(() => (context ? proposalsFor(context, onDisk) : []), [context, onDisk])

  const mcpFile = `${repo}/.mcp.json`
  const fileExists = initial !== ''
  // Every change is written at once: the file is the truth, and git shows what moved.
  const save = (next: Record<string, McpServer>): Promise<void> =>
    window.atelier.writeMcp(repo, next).then((t) => {
      setServers(next)
      setInitial(t)
      setOnDisk(next)
      onCount?.(Object.keys(next).length)
    })
  // The variables of these servers that no session gets yet: asked for right away.
  const askMissing = (names: string[], fromPlain = false): void => {
    setLeaked(fromPlain && !!context?.committed)
    void window.atelier.envHas(names, repo).then((has) => {
      const missing = names.filter((n) => !has[n])
      if (missing.length > 0) setAsking(missing)
    })
  }

  const toVariable = (name: string, s: McpServer): void => {
    const r = toVariables(name, s)
    void save({ ...servers, [name]: r.server }).then(() => askMissing(r.vars, true))
  }

  // What the repo already says and isn't a secret (the Supabase project's ref) goes straight into
  // the file: only the tokens are left to paste.
  const add = async (c: Catalogue): Promise<void> => {
    let text = JSON.stringify(c.template)
    const left: string[] = []
    for (const v of c.vars) {
      const kind = c.fields?.[v]?.detect
      const found = kind && typeof window.atelier.detectMcp === 'function' ? await window.atelier.detectMcp(repo, kind) : ''
      if (found) text = text.split(`\${${v}}`).join(found)
      else left.push(v)
    }
    await save({ ...servers, [c.id]: JSON.parse(text) as McpServer })
    askMissing(left)
  }

  const drop = (name: string): void => void save(Object.fromEntries(Object.entries(servers).filter(([k]) => k !== name)))

  const writeFile = (): void => void save(servers)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-8 items-center gap-2">
        <span className="flex-1">
          {risky.length > 0 && (
            <StateLabel
              state="error"
              label={t('mcpSection.plainIds', { count: risky.length })}
            />
          )}
        </span>
        {Object.keys(onDisk).length > 0 && recheck}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" disabled={addable.length === 0}>
              <Plus />
              {t('mcpSection.addServer')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-xs text-muted">{t('mcpSection.knownServices')}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {addable.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => void add(c)} className="items-start gap-2.5 text-sm">
                <ServiceMark icon={c.icon} tint={c.tint} size={14} />
                <span className="flex flex-col gap-0.5">
                  <span>{c.name}</span>
                  {c.note && <span className="text-xs text-muted">{c.note}</span>}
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
        {loaded && Object.keys(servers).length === 0 && <EmptyState inline>{t('mcpSection.none')}</EmptyState>}
        {!loaded && <EmptyState inline>{t('settings.reading')}</EmptyState>}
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
                  <span className="font-mono text-xs font-normal text-muted">
                    {'type' in s && s.type ? s.type : 'stdio'}
                  </span>
                </span>
              }
              description={
                <span className="block truncate font-mono" title={v.length ? t('mcpSection.variables', { names: v.join(', ') }) : undefined}>
                  {'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}
                </span>
              }
            >
              {/* Whether it works, and what to do when it doesn't; before its first try, its tokens' state. */}
              {health?.[name] && name in onDisk ? (
                <ServerHealth h={health[name]} login={{ project: repo, name }} onToken={(names) => setAsking(names.length ? names : v)} />
              ) : (
                v.length > 0 &&
                (v.every((x) => env[x]) ? (
                  <StateLabel state="done" label={t('mcpSection.tokenReady')} muted />
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => setAsking(v.filter((x) => !env[x]))}>
                    <KeyRound />
                    {t('mcpSection.pasteToken')}
                  </Button>
                ))
              )}
              {['inline', 'argv'].includes(secretKind(s)) && (
                <Button variant="secondary" size="sm" onClick={() => toVariable(name, s)}>
                  {t('mcpStep.toVariable')}
                </Button>
              )}
              {['inline', 'argv'].includes(secretKind(s)) && <SecretRisk k={secretKind(s)} />}
              <Button
        variant="quiet"
        size="icon-sm"
        onClick={() => drop(name)}
        title={t('mcpSection.remove')}
        aria-label={t('mcpSection.removeNamed', { name: c?.name ?? name })}
       >
                <Trash2 />
              </Button>
            </SettingsRow>
          )
        })}
        <SettingsRow
          label={
            <span className="flex items-center gap-2">
              <FileJson className="size-3.5 shrink-0 text-faint" aria-hidden />
              {mcpFile.replace(/^\/Users\/[^/]+/, '~')}
            </span>
          }
          mono
          description={changed ? t('mcpSection.unwritten') : undefined}
        >
          {fileExists && (
            <Button variant="ghost" size="sm" onClick={() => void openAtLine(mcpFile, 1)}>
              {t('mcpSection.editFile')}
            </Button>
          )}
          {changed && (
            <Button size="sm" onClick={writeFile}>
              {t('mcpSection.writeFile')}
            </Button>
          )}
        </SettingsRow>
      </RowGroup>

      <GlobalMcp project={repo} repo={onDisk} />

      {proposals.length > 0 && (
        <SettingsSection title={t('mcpSection.proposed')} className="mt-5">
          <McpProposals
            proposals={proposals}
            checked={(id) => id in servers}
            onToggle={(p, on) => (on ? void add(p.entry) : drop(p.entry.id))}
            project={repo}
            tick={tick}
          />
        </SettingsSection>
      )}

      {asking && (
        <TokenDialog
          project={repo}
          names={asking}
          leaked={leaked}
          onDone={() => {
            setAsking(null)
            setTick((x) => x + 1)
          }}
        />
      )}
    </div>
  )
}

/**
 * The tokens a server reads, pasted once: each goes into the project's secrets under the name the
 * file reads, and never comes back to the screen (as in ProjectSecrets).
 */
function TokenDialog({
  project,
  names,
  leaked,
  onDone,
}: {
  project: string
  names: string[]
  leaked: boolean
  onDone: () => void
}): React.JSX.Element {
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  // What can be read in the repo (the Supabase project's ref) comes already filled in.
  useEffect(() => {
    for (const n of names) {
      const kind = fieldOf(n)?.detect
      // A Jarvis not restarted since the update has no detectMcp yet: the field stays empty.
      if (kind && typeof window.atelier.detectMcp === 'function')
        void window.atelier.detectMcp(project, kind).then((v) => v && setValues((x) => (x[n] ? x : { ...x, [n]: v })))
    }
  }, [names, project])
  const save = (): void => {
    const filled = names.filter((n) => (values[n] ?? '').trim() !== '')
    void Promise.all(filled.map((n) => window.atelier.secrets.set('project', project, n, values[n].trim()))).then((r) => {
      if (r.some((x) => !x.ok)) return setError(t('mcpSection.tokenFailed'))
      onDone()
    })
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onDone()}>
      <DialogContent showCloseButton={false} className="w-dialog gap-0">
        <DialogTitle className="mb-1 flex items-center gap-2.5 heading-md">
          <KeyRound className="size-5 text-muted" aria-hidden />
          {t('mcpSection.tokenTitle')}
        </DialogTitle>
        <DialogDescription className="mb-4 text-sm text-muted">{t('mcpSection.tokenHelp')}</DialogDescription>
        {leaked && <p className="mb-3 text-xs text-danger-text">{t('mcpProposals.inHistory')}</p>}
        {names.map((n, i) => {
          const f = fieldOf(n)
          return (
          <label key={n} className="mb-4 flex flex-col gap-1.5">
            <span className="flex items-center gap-2 text-sm font-medium text-default">
              <span className="min-w-0 flex-1 truncate" title={n}>
                {f?.label ?? <span className="font-mono text-muted">{n}</span>}
              </span>
              {f?.link && (
                <Button
                  variant="link"
                  size="inline"
                  type="button"
                  onClick={() => window.open(f.link)}
                  className="flex items-center gap-1"
                >
                  {t('mcpSection.createIt')}
                  <SquareArrowOutUpRight className="size-3" />
                </Button>
              )}
            </span>
            <Input
              autoFocus={i === 0}
              type={f?.detect ? 'text' : 'password'}
              value={values[n] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [n]: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              className={cn(
                'h-9',
                f?.detect && 'font-mono',
              )}
            />
          </label>
          )
        })}
        {error && <p className="mt-1 text-xs text-danger-text">{error}</p>}
        <p className="mt-1 text-xs text-muted">{t('projectSecrets.never')}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onDone}>
            {t('mcpSection.later')}
          </Button>
          <Button size="sm" onClick={save}>
            {t('projectSecrets.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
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
