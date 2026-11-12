import { useContext, useEffect, useMemo, useState } from 'react'
import { KeyRound, RotateCw, Trash2 } from '@/components/ui/icons'
import { useMcpHealth } from './serverHealth'
import LoginButton from './loginButton'
import { McpCard, StateWord } from './mcpCard'
import { McpDetail, reachFacts, varsFact, type Fact } from './mcpDetail'
import { askJarvis, useEnvHas, useGlobalMcp } from './mcpData'
import { globalState, healthState, offerState, repoState, type Need } from './mcpState'
import { TokenDialog } from './mcpToken'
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
} from '../../../../shared/mcp'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { SectionHeader } from '@/components/ui/section-header'
import { Composer } from '@/components/conversation/composer'
import { HOUR } from '@/components/conversation/blocks'
import { openAtLine } from '../../lib/editors'
import { ShownViews } from '@/components/shell/paneHost'
import { keepDraft } from '@/components/conversation/drafts'

/** What a card's detail shows: a server of the project's file, one for every project, or a service not installed. */
type Open = { kind: 'repo'; name: string } | { kind: 'global'; name: string } | { kind: 'offer'; id: string }

/** What a card says of a server Jarvis doesn't know: the host it calls, or the command it launches. */
const lineOf = (s: McpServer): string => {
  if (!('url' in s)) return `${s.command} ${(s.args ?? []).join(' ')}`
  try {
    return new URL(s.url).host
  } catch {
    return s.url
  }
}
/** Where a server is reached over http, for its site's icon. */
const urlOf = (s: McpServer): string | undefined => ('url' in s ? s.url : undefined)
/** The services I was asked to install from a project's page, while Jarvis stays open: kept when the page is drawn anew as its discussion opens beside it. */
const askedIn = new Map<string, string[]>()
/** A path under the home folder, as the person reads it. */
const short = (path: string): string => path.replace(/^\/(Users|home)\/[^/]+/, '~')

/**
 * A project's MCP servers as a library of cards (Theo, 2026-11-12: « une sorte de lib en grid de card avec les mcp et une
 * barre de chat où on demande à Jarvis d'installer tel MCP ») — those of its repo, those Jarvis gives every project,
 * those proposed for its stack, the other services Jarvis knows —, and at the bottom the bar that asks me to install
 * one: a fresh discussion opens beside the page, which reads its file again when the server lands.
 *
 * The atelier has no format of its own — it writes the same `.mcp.json` as `claude mcp add --scope project`, readable
 * and editable by hand: the detail of a card opens it in the default editor, and it is read again on return. A token
 * pasted goes into the project's secrets under the name the file reads (`${VAR}`); the sessions get it from there.
 */
export default function McpSection({ repo, onCount }: { repo: string; onCount?: (n: number) => void }): React.JSX.Element {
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
  const [open, setOpen] = useState<Open | null>(null)
  // The services I was asked to install, from this page: « Je l'installe… » on their card until they land.
  const [asked, setAsked] = useState<string[]>(() => askedIn.get(repo) ?? [])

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

  // A discussion of this project open beside the page: the conversation goes on in its own box, this one steps aside.
  const talking = useContext(ShownViews).some((p) => (p.kind === 'new' || p.kind === 'channel') && p.project === repo)
  const draftKey = `mcp:${repo}`
  const ask = (text: string): void => {
    // Sent, the box is empty — even when the page is drawn anew as the discussion opens beside it.
    keepDraft(draftKey, { text: '', images: [], files: [] })
    askJarvis(repo, text)
  }

  const { health, checking, checkedAt, check } = useMcpHealth(repo, onDisk, loaded, tick)
  const { globals, health: globalHealth, setOff } = useGlobalMcp(repo)

  // A service already there under another name (`supabase-prod`), here or for every project, isn't offered again.
  const taken = useMemo(() => ({ ...(globals?.servers ?? {}), ...onDisk }), [globals, onDisk])
  const proposals = useMemo(() => (context ? proposalsFor(context, taken) : []), [context, taken])
  const others = CATALOGUE.filter((c) => !isPresent(c, taken) && !proposals.some((p) => p.entry.id === c.id))
  const vars = useMemo(() => [...new Set([...Object.values(servers).flatMap(varsOf), ...CATALOGUE.flatMap((c) => c.vars)])].sort(), [servers])
  const env = useEnvHas(vars, repo, tick)
  // No file and no server: nothing to write, though the empty file's text differs from the empty string.
  const changed = loaded && preview !== initial && !(initial === '' && Object.keys(servers).length === 0)
  const mcpFile = `${repo}/.mcp.json`
  const fileExists = initial !== ''

  // Every change is written at once: the file is the truth, and git shows what moved.
  const save = (next: Record<string, McpServer>): Promise<void> =>
    window.atelier.writeMcp(repo, next).then((text) => {
      setServers(next)
      setInitial(text)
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
  // Written straight into the file, without a discussion: what the repo already says and isn't a secret (the Supabase
  // project's ref) goes in as it is; only the tokens are left to paste.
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
  // Asked to me: a discussion beside the page, on the mcp-install skill's own ground; the card says I'm on it.
  const install = (c: Catalogue): void => {
    askedIn.set(repo, [...(askedIn.get(repo) ?? []), c.id])
    setAsked(askedIn.get(repo) ?? [])
    setOpen(null)
    ask(c.docs ? t('mcpSection.ask.installDocs', { name: c.name, docs: c.docs }) : t('mcpSection.ask.install', { name: c.name }))
  }

  /** The one gesture a state calls for, on its card and beside the state in its detail. */
  const gesture = (need: Need, name: string, v: string[]): React.ReactNode => {
    const h = health?.[name]
    if (need === 'toVariable')
      return (
        <Button variant="secondary" size="sm" onClick={() => toVariable(name, servers[name])}>
          {t('mcpStep.toVariable')}
        </Button>
      )
    if (need === 'token')
      return (
        <Button variant="secondary" size="sm" onClick={() => setAsking(h?.state === 'missing_token' && h.missing.length ? h.missing : v.filter((x) => !env[x]))}>
          <KeyRound />
          {t('mcpSection.pasteToken')}
        </Button>
      )
    if (need === 'replace')
      return (
        <Button variant="secondary" size="sm" onClick={() => setAsking(v)}>
          <KeyRound />
          {t('mcpSection.health.replace')}
        </Button>
      )
    if (need === 'login') return <LoginButton project={repo} name={name} />
    if (need === 'turnOn')
      return (
        <Button variant="secondary" size="sm" onClick={() => setOff(name, false)}>
          {t('mcpSection.global.turnOn')}
        </Button>
      )
    return null
  }
  const offerGesture = (c: Catalogue): React.ReactNode =>
    !asked.includes(c.id) && (
      <Button variant="secondary" size="sm" onClick={() => install(c)}>
        {t('mcpSection.install')}
      </Button>
    )

  const repoCards = Object.entries(servers).map(([name, s]) => {
    const c = catalogueOf(name)
    const v = varsOf(s)
    const { state, need } = repoState({ secret: secretKind(s), health: name in onDisk ? health?.[name] : undefined, vars: v, env })
    return <McpCard key={name} name={c?.name ?? name} icon={c?.icon} tint={c?.tint} address={urlOf(s)} about={c?.about ?? lineOf(s)} mono={!c} state={state} action={gesture(need, name, v)} onOpen={() => setOpen({ kind: 'repo', name })} />
  })
  const globalCards = Object.entries(globals?.servers ?? {}).map(([name, s]) => {
    const c = catalogueOf(name)
    const { state, need } = globalState({ shadowed: name in onDisk, off: !!globals?.off.includes(name), health: globalHealth[name] })
    return <McpCard key={name} name={c?.name ?? name} icon={c?.icon} tint={c?.tint} address={urlOf(s)} about={c?.about ?? lineOf(s)} mono={!c} state={state} action={gesture(need, name, [])} onOpen={() => setOpen({ kind: 'global', name })} />
  })
  const offerCard = (c: Catalogue, because?: string): React.JSX.Element => (
    <McpCard key={c.id} name={c.name} icon={c.icon} tint={c.tint} about={c.about} state={offerState({ because, asked: asked.includes(c.id) })} action={offerGesture(c)} quiet={!because} onOpen={() => setOpen({ kind: 'offer', id: c.id })} />
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="@container mx-auto flex w-full max-w-page flex-col gap-8 px-8 pt-7 pb-6">
          <header className="flex min-h-7 items-center gap-3">
            <p className="min-w-0 flex-1 text-sm text-muted">{t('mcpSection.lead')}</p>
            {Object.keys(onDisk).length > 0 && (
              <>
                {checkedAt && <span className="shrink-0 text-xs text-muted">{t('mcpSection.health.checkedAt', { time: HOUR.format(new Date(checkedAt)) })}</span>}
                <Button variant="ghost" size="sm" disabled={checking} onClick={() => check(true)}>
                  <RotateCw className={cn(checking && 'animate-spin motion-reduce:animate-none')} />
                  {t('mcpSection.health.recheck')}
                </Button>
              </>
            )}
          </header>

          <Group title={t('mcpSection.here')} count={repoCards.length}>
            {loaded && repoCards.length === 0 ? (
              <p className="col-span-full flex min-h-24 items-center justify-center rounded-card border border-dashed border-subtle px-6 text-center text-sm text-muted">{t('mcpSection.none')}</p>
            ) : (
              repoCards
            )}
          </Group>
          {globalCards.length > 0 && (
            <Group title={t('mcpSection.global.title')} count={globalCards.length} lead={t('mcpSection.global.lead')}>
              {globalCards}
            </Group>
          )}
          {proposals.length > 0 && (
            <Group title={t('mcpSection.proposed')} count={proposals.length}>
              {proposals.map((p) => offerCard(p.entry, p.because))}
            </Group>
          )}
          {others.length > 0 && (
            <Group title={t('mcpSection.others')} count={others.length}>
              {others.map((c) => offerCard(c))}
            </Group>
          )}
        </div>
      </div>

      {/* The bar that asks me: the discussion's own composer, its words alone — they start a fresh discussion beside the
          page. While one is open there, the talk goes on in its box: one bar on screen, never two. */}
      {!talking && (
        <div className="mx-auto w-full max-w-page shrink-0 px-4 pt-1">
          <Composer draftKey={draftKey} busy={false} onSend={ask} onStop={() => undefined} placeholder={t('mcpSection.ask.placeholder')} files={false} autoFocus={false} />
        </div>
      )}

      {open?.kind === 'repo' && servers[open.name] && (() => {
        const name = open.name
        const s = servers[name]
        const c = catalogueOf(name)
        const v = varsOf(s)
        const h = name in onDisk ? health?.[name] : undefined
        const { state, need } = repoState({ secret: secretKind(s), health: h, vars: v, env })
        // How it answered, when its card says something more urgent; and its own words when it failed.
        const answered = h && need === 'toVariable' ? healthState(h).state : null
        const facts: Fact[] = [
          ...(answered ? [{ label: t('mcpSection.detail.health'), value: <StateWord state={answered} /> }] : []),
          ...(h?.message && h.state !== 'ok' ? [{ label: t('mcpSection.detail.said'), value: <span className="text-xs text-muted">{h.message}</span> }] : []),
          ...(v.length ? [varsFact(v, env)] : []),
          ...reachFacts(s),
          {
            label: t('mcpSection.detail.file'),
            value: (
              <>
                <span className="min-w-0 truncate font-mono text-xs" title={short(mcpFile)}>{mcpFile.split('/').pop()}</span>
                <span className="flex shrink-0 gap-1">
                  {changed && <Button variant="ghost" size="sm" title={t('mcpSection.unwritten')} onClick={() => void save(servers)}>{t('mcpSection.writeFile')}</Button>}
                  {fileExists && <Button variant="secondary" size="sm" onClick={() => void openAtLine(mcpFile, 1)}>{t('mcpSection.editFile')}</Button>}
                </span>
              </>
            ),
          },
        ]
        return (
          <McpDetail
            name={c?.name ?? name} icon={c?.icon} tint={c?.tint} address={urlOf(s)} about={c?.about} state={state} stateAction={gesture(need, name, v)} facts={facts}
            tools={h?.state === 'ok' ? (h.tools ?? undefined) : undefined} docs={c?.docs} onClose={() => setOpen(null)}
            actions={<Button variant="danger" size="sm" onClick={() => (drop(name), setOpen(null))}><Trash2 />{t('mcpSection.remove')}</Button>}
          />
        )
      })()}

      {open?.kind === 'global' && globals?.servers[open.name] && (() => {
        const name = open.name
        const s = globals.servers[name]
        const c = catalogueOf(name)
        const shadowed = name in onDisk
        const off = globals.off.includes(name)
        const h = globalHealth[name]
        const { state, need } = globalState({ shadowed, off, health: h })
        const facts: Fact[] = [
          {
            label: t('mcpSection.global.here'),
            value: (
              <>
                <span className="text-sm text-muted">{shadowed ? t('mcpSection.global.shadowed') : t(off ? 'mcpSection.global.isOff' : 'mcpSection.global.isOn')}</span>
                <Switch checked={!off && !shadowed} disabled={shadowed} onCheckedChange={(on) => setOff(name, on !== true)} aria-label={t('mcpSection.global.here')} />
              </>
            ),
          },
          ...reachFacts(s),
          { label: t('mcpSection.detail.file'), value: <span className="min-w-0 truncate font-mono text-xs" title={globals.file}>{short(globals.file)}</span> },
        ]
        return (
          <McpDetail
            name={c?.name ?? name} icon={c?.icon} tint={c?.tint} address={urlOf(s)} about={c?.about} note={t('mcpSection.global.lead')} state={state} stateAction={gesture(need, name, [])}
            facts={facts} tools={h?.state === 'ok' ? (h.tools ?? undefined) : undefined} docs={c?.docs} onClose={() => setOpen(null)}
          />
        )
      })()}

      {open?.kind === 'offer' && (() => {
        const c = CATALOGUE.find((x) => x.id === open.id)
        if (!c) return null
        const because = proposals.find((p) => p.entry.id === c.id)?.because
        const facts: Fact[] = [
          ...(c.vars.length
            ? [{ label: t('mcpSection.detail.reads'), value: <span className="flex min-w-0 flex-col gap-1">{c.vars.map((v) => <span key={v} className="truncate">{fieldOf(v)?.label ?? <code className="font-mono text-xs">{v}</code>}</span>)}</span> }]
            : []),
          ...reachFacts(c.template),
        ]
        return (
          <McpDetail
            name={c.name} icon={c.icon} tint={c.tint} about={c.about} note={c.note} state={offerState({ because, asked: asked.includes(c.id) })} facts={facts} docs={c.docs} onClose={() => setOpen(null)}
            actions={
              <>
                <Button variant="ghost" size="sm" title={t('mcpSection.detail.writeHint')} onClick={() => (void add(c), setOpen(null))}>{t('mcpSection.detail.write')}</Button>
                {!asked.includes(c.id) && <Button size="sm" onClick={() => install(c)}>{t('mcpSection.install')}</Button>}
              </>
            }
          />
        )
      })()}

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

/** A section of the library: its title and how many, one grey line when it needs saying, its cards in a grid. */
function Group({ title, count, lead, children }: { title: string; count: number; lead?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <SectionHeader count={count}>{title}</SectionHeader>
        {lead && <p className="px-1 text-xs text-muted">{lead}</p>}
      </div>
      <div className="grid grid-cols-1 gap-3 @min-lg:grid-cols-2 @min-3xl:grid-cols-3 @min-6xl:grid-cols-4">{children}</div>
    </section>
  )
}
