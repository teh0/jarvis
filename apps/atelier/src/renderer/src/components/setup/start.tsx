// The installer's pages before the project exists: welcome, kind, source, other repos, a prepared repo, the apps to remake, a new project's name.
import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { rowStates } from '@/components/ui/row'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { Input } from '@/components/ui/input'
import { Book, Folder, FolderOpen, Idea, Smartphone, X } from '@/components/ui/icons'
import { RelativeTime } from '@/components/ui/misc'
import { CheckBox, CheckList, CheckRow } from '@/components/ui/check-list'
import { InstallerButtons, InstallerFrame, type InstallerStep, type StepLook } from '@/components/setup/installer'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { SectionHeader } from '@/components/ui/section-header'
import { copycatMessage } from '../../../../shared/storeLinks'
import { appsReady, StoreApps, type PastedApp } from '@/components/setup/storeApps'

type Repo = { path: string; name: string; touchedAt: number; inJarvis: string | null }
type Chosen = { path: string; name: string; stacks: string[] }
const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')
const parentOf = (p: string): string => home(p.slice(0, p.lastIndexOf('/') + 1))

/** Where the installer stands before the project exists: welcome, the kind, then the import's or the creation's pages. */
type Start = 'welcome' | 'type' | 'source' | 'others' | 'prepared' | 'apps' | 'name'
type Kind = 'import' | 'create' | 'copycat'
/** Each kind's first page after the kind. */
const FIRST: Record<Kind, Start> = { import: 'source', create: 'name', copycat: 'apps' }

/**
 * The installer's column before the project exists, by kind (Theo, 2026-10-26: go step by step, the three
 * paths): to import, the source and the other repos; to create, the name and the place — then the setup, whose steps its
 * own column shows (the foundation's flow), and the end; a repo already prepared, its own page then the end.
 */
function startSteps(kind: Kind | null, at: Start, go: Partial<Record<Start, () => void>>, prepared = false): InstallerStep[] {
  const ids: string[] =
    kind === 'create'
      ? ['welcome', 'type', 'name', 'setup', 'end']
      : kind === 'copycat'
        ? ['welcome', 'type', 'apps', 'name', 'end']
        : prepared
        ? ['welcome', 'type', 'source', 'others', 'prepared', 'end']
        : ['welcome', 'type', 'source', 'others', 'setup', 'end']
  const k = ids.indexOf(at)
  const label = (id: string): string =>
    id === 'welcome' || id === 'setup' || id === 'end' ? t(`assistant.step.${id}`) : t(`tunnel.step.${id}` as 'tunnel.step.type')
  return ids.map((id, i) => {
    const look: StepLook = i < k ? 'done' : i === k ? 'current' : 'later'
    return { name: label(id), look, onGo: look === 'done' ? go[id as Start] : undefined }
  })
}

/**
 * The installer's pages before the project exists (Theo, 2026-10-26), one step a page as an OS's installer: the
 * welcome; the kind — 'Import a project' or 'Create a project', two cards —; to import, the repo on this Mac
 * (one, the primary), then the others it lives in (a front and an API…, optional), then: a repo already set up for
 * Jarvis (`.jarvis/`) gets its own page — add it as it is, make a pass again, or cancel —, any other goes on to the
 * reading; to create, the project's name and where its folder goes, then the interview. The project made, the same
 * window goes on (`onDone` says to what: the setup, the revision, or the project's window).
 */
export function SetupStart({
  onClose,
  onDone,
}: {
  onClose: () => void
  /** the project made, and what comes next; a remake's discussion, with its first message (`@copycat` and the links) */
  onDone: (p: Project, then: 'setup' | 'revise' | 'project' | 'discussion', first?: string) => void
}): React.JSX.Element {
  const [page, setPage] = useState<Start>('welcome')
  const [kind, setKind] = useState<Kind | null>(null)
  const [repos, setRepos] = useState<Repo[] | null>(null)
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [prepared, setPrepared] = useState<string[] | null>(null)
  const [place, setPlace] = useState<{ path: string; empty: boolean } | null>(null)
  const [apps, setApps] = useState<PastedApp[]>([])
  const [error, setError] = useState('')
  const [making, setMaking] = useState(false)

  const load = (): void => void window.atelier.tunnel.repos().then(setRepos)
  useEffect(load, [])

  const choose = (path: string, primary = false): void => {
    if (chosen.some((c) => c.path === path)) return
    const one: Chosen = { path, name: path.split('/').pop() ?? path, stacks: [] }
    setChosen((l) => (primary ? [one, ...l.slice(1)] : [...l, one]))
    void window.atelier.tunnel.stacks(path).then((stacks) => setChosen((l) => l.map((c) => (c.path === path ? { ...c, stacks } : c))))
  }
  const pick = async (primary: boolean): Promise<void> => {
    const f = await window.atelier.tunnel.pick()
    if (!f) return
    if (f.isRepo) return choose(f.path, primary)
    if (f.inside.length > 0) return f.inside.forEach((p, i) => choose(p, primary && i === 0))
    await window.atelier.tunnel.makeRepo(f.path)
    choose(f.path, primary)
  }
  const make = async (then: 'setup' | 'revise' | 'project'): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const p = await window.atelier.tunnel.create(chosen[0].path, chosen.slice(1).map((c) => c.path))
    setMaking(false)
    if (p) onDone(p, then)
    else setError(t('tunnel.failed'))
  }
  // After the other repos: a repo already set up gets its page; any other is made and goes on to the reading.
  const afterOthers = async (): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const r = await window.atelier.tunnel.prepared(chosen[0].path)
    setMaking(false)
    if (r.prepared) {
      setPrepared(r.pieces)
      setPage('prepared')
    } else void make('setup')
  }
  // 'Create a project': an empty folder picked (or made) in the Mac's dialog, made a repo, then the project.
  const pickPlace = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pickEmpty()
    if (f) setPlace(f)
  }
  const createHere = async (): Promise<void> => {
    if (!place?.empty || making) return
    setMaking(true)
    await window.atelier.tunnel.makeRepo(place.path)
    const p = await window.atelier.tunnel.create(place.path, [])
    setMaking(false)
    // A remake goes on in a discussion, its workflow started by its first message; a creation, in the setup.
    if (p && kind === 'copycat') onDone(p, 'discussion', copycatMessage(apps))
    else if (p) onDone(p, 'setup')
    else setError(t('tunnel.failed'))
  }
  // Neutral until the kind is chosen; then 'New project' or 'Import a project'.
  const title = kind === 'create' ? t('assistant.title.new') : kind === 'import' ? t('assistant.title.import') : t('desktop.addProject')
  const go: Partial<Record<Start, () => void>> = { welcome: () => setPage('welcome'), type: () => setPage('type'), source: () => setPage('source'), others: () => setPage('others'), apps: () => setPage('apps') }
  const steps = startSteps(kind, page, go, page === 'prepared')
  // No column before the project exists (Theo, 2026-11-03: steps shown before the folder is even chosen felt odd):
  // these pages take the whole width; the workflow's column comes with the conversation.
  const column = false

  if (page === 'welcome')
    return (
      <InstallerFrame title={title} steps={steps} column={column} hint={t('assistant.hint.welcome')} onEnter={() => setPage('type')} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onNext={() => setPage('type')} />}>
        <div className="flex max-w-[60ch] flex-col gap-6 pt-2">
          <JarvisMark size={56} />
          <div className="flex flex-col gap-1.5">
            <h2 className="heading-lg text-default">{t('assistant.welcome.title')}</h2>
            <p className="text-sm text-muted">{t('assistant.welcome.lead')}</p>
          </div>
          {/* The three things I do, an icon each: the folder I read, the questions I ask, the foundation I write. */}
          <ol className="flex flex-col gap-4 text-sm text-default">
            {([['one', FolderOpen], ['two', Idea], ['three', Book]] as const).map(([k, Icon]) => (
              <li key={k} className="flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-control border border-normal bg-base-low">
                  <Icon className="size-4 text-muted" aria-hidden />
                </span>
                <span className="pt-0.5">{t(`assistant.welcome.${k}`)}</span>
              </li>
            ))}
          </ol>
        </div>
      </InstallerFrame>
    )

  if (page === 'type') {
    const next = (): void => {
      if (kind) setPage(FIRST[kind])
    }
    return (
      <InstallerFrame title={title} steps={steps} column={column} heading={t('tunnel.type.title')} lead={t('tunnel.type.lead')} onEnter={next} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onBack={() => setPage('welcome')} onNext={next} nextDisabled={!kind} />}>
        <div role="radiogroup" className="grid grid-cols-3 gap-3">
          {([['import', FolderOpen], ['create', Idea], ['copycat', Smartphone]] as const).map(([k, Icon]) => (
            <Pressable
              key={k}
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              onDoubleClick={() => (setKind(k), setPage(FIRST[k]))}
              className={cn('flex min-h-45 flex-col gap-3 rounded-card border p-5 text-left transition-colors duration-120', kind === k ? 'border-active bg-surface-highest' : 'border-subtle hover:border-strong')}
            >
              <span className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-control border border-normal bg-base-low">
                  <Icon className="size-5 text-default" aria-hidden />
                </span>
                <CheckBox state={kind === k ? 'done' : 'todo'} />
              </span>
              <span className="heading-md text-default">{t(`tunnel.type.${k}`)}</span>
              <span className="text-sm text-muted">{t(`tunnel.type.${k}Lead`)}</span>
            </Pressable>
          ))}
        </div>
      </InstallerFrame>
    )
  }

  if (page === 'apps') {
    const next = (): void => void (appsReady(apps) && setPage('name'))
    return (
      <InstallerFrame title={title} steps={steps} column={column} heading={t('tunnel.apps.title')} lead={t('tunnel.apps.lead')} onEnter={next} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onBack={() => setPage('type')} onNext={next} nextDisabled={!appsReady(apps)} />}>
        <StoreApps apps={apps} onChange={setApps} onNext={next} />
      </InstallerFrame>
    )
  }

  if (page === 'name')
    return (
      <InstallerFrame title={title} steps={steps} column={column} heading={t('tunnel.name.title')} lead={t(kind === 'copycat' ? 'tunnel.name.copycatLead' : 'tunnel.name.lead')} onEnter={() => void createHere()} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onBack={() => setPage(kind === 'copycat' ? 'apps' : 'type')} onNext={() => void createHere()} nextDisabled={!place?.empty || making} nextLabel={making ? t('assistant.making') : t('assistant.next')} />}>
        <div className="flex max-w-[60ch] flex-col gap-3">
          {place && (
            <span className={cn('flex h-11 items-center gap-3 rounded-control border px-3', place.empty ? 'border-active bg-surface-highest' : 'border-danger')}>
              <Folder className="size-4 shrink-0 text-muted" aria-hidden />
              <span className="shrink-0 text-sm font-medium text-default">{place.path.split('/').pop()}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted" title={place.path}>
                {home(place.path)}
              </span>
              {place.empty && <CheckBox state="done" />}
            </span>
          )}
          {place && !place.empty && <p className="text-xs text-danger-text">{t('tunnel.name.notEmpty')}</p>}
          <span>
            <Button variant={place ? 'secondary' : 'primary'} size="sm" onClick={() => void pickPlace()}>
              <FolderOpen />
              {place ? t('tunnel.name.other') : t('tunnel.name.pick')}
            </Button>
          </span>
          {error && <p className="text-xs text-danger-text">{error}</p>}
        </div>
      </InstallerFrame>
    )

  if (page === 'prepared')
    return (
      <InstallerFrame
        title={title}
        steps={steps} column={column}
        heading={t('tunnel.prepared.title')}
        lead={t('tunnel.prepared.lead')}
        onEnter={() => void make('project')}
        onEscape={onClose}
        buttons={
          <>
            <Button variant="quiet" size="sm" onClick={() => (setPrepared(null), setPage('source'))}>
              {t('tunnel.prepared.cancel')}
            </Button>
            <Button variant="secondary" size="sm" disabled={making} onClick={() => void make('revise')}>
              {t('tunnel.prepared.again')}
            </Button>
            <Button size="sm" disabled={making} onClick={() => void make('project')}>
              {t('tunnel.prepared.asIs')}
            </Button>
          </>
        }
      >
        <section className="flex flex-col gap-2">
          <SectionHeader className="flex h-7 items-center px-0">{t('tunnel.prepared.found')}</SectionHeader>
          <span className="flex items-center gap-2 font-mono text-xs text-muted">
            <Folder className="size-3.5" aria-hidden />
            {t('tunnel.prepared.folder', { home: home(chosen[0]?.path ?? '') })}
          </span>
          <CheckList>
            {(prepared ?? []).map((piece) => (
              <CheckRow key={piece} state="done">
                <span className="font-mono text-sm">{piece}</span>
              </CheckRow>
            ))}
          </CheckList>
        </section>
        {error && <p className="text-xs text-danger-text">{error}</p>}
      </InstallerFrame>
    )

  // The source (one repo, the primary) and the others (optional): the same list of this Mac's repos.
  const primary = page === 'source'
  const next = primary ? (): void => void (chosen.length > 0 && setPage('others')) : (): void => void afterOthers()
  return (
    <InstallerFrame
      title={title}
      steps={steps} column={column}
      heading={t(primary ? 'tunnel.source.title' : 'tunnel.others.title')}
      lead={t(primary ? 'tunnel.source.lead' : 'tunnel.others.lead')}
      onEnter={next}
      onEscape={onClose}
      buttons={<InstallerButtons onClose={onClose} onBack={() => setPage(primary ? 'type' : 'source')} onNext={next} nextDisabled={chosen.length === 0 || making} nextLabel={making ? t('tunnel.others.checking') : t('assistant.next')} />}
    >
      {chosen.length > 0 && (
        <section className="flex flex-col">
          <SectionHeader className="flex h-7 items-center px-0">{t('assistant.chosen')}</SectionHeader>
          {(primary ? chosen.slice(0, 1) : chosen).map((c, i) => (
            <div key={c.path} className={cn(rowStates(), 'group/row -mx-2 flex h-8 min-w-0 items-center gap-3 px-2')}>
              <span className="shrink-0 text-sm text-default">{c.name}</span>
              {i === 0 && <span className="shrink-0 font-mono text-xs text-faint">{t('tunnel.code.primary').toLowerCase()}</span>}
              {c.stacks.length > 0 && <span className="shrink-0 font-mono text-xs text-muted">{c.stacks.join(' · ')}</span>}
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted" title={c.path}>
                {home(c.path)}
              </span>
              {!primary && i > 0 && (
                <Button variant="link" size="inline" type="button" className="shrink-0 text-xs opacity-0 transition-opacity duration-120 group-hover/row:opacity-100" onClick={() => setChosen((l) => [c, ...l.filter((x) => x.path !== c.path)])}>
                  {t('tunnel.code.makePrimary')}
                </Button>
              )}
              <Button variant="quiet" size="icon-xs" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => setChosen((l) => l.filter((x) => x.path !== c.path))}>
                <X />
              </Button>
            </div>
          ))}
          {!primary && chosen.length > 1 && <p className="mt-1 max-w-[64ch] text-xs text-muted">{t('tunnel.code.roles')}</p>}
        </section>
      )}
      <RepoList repos={repos} chosen={chosen} onChoose={(path) => choose(path, primary)} onBrowse={() => void pick(primary)} browseLabel={primary ? t('assistant.browse') : t('tunnel.others.add')} />
      {error && <p className="text-xs text-danger-text">{error}</p>}
    </InstallerFrame>
  )
}

/** This Mac's repos in one list with a search, the ones already in Jarvis greyed; 'Browse' for any other folder. */
function RepoList({ repos, chosen, onChoose, onBrowse, browseLabel }: { repos: Repo[] | null; chosen: Chosen[]; onChoose: (path: string) => void; onBrowse: () => void; browseLabel: string }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (repos ?? []).filter((r) => !chosen.some((c) => c.path === r.path) && (!q || r.path.toLowerCase().includes(q)))
  }, [repos, chosen, query])
  return (
    <section className="flex flex-col gap-1">
      <span className="flex items-center gap-3">
        <SectionHeader className="flex h-7 items-center px-0">{t('assistant.onThisMac')}</SectionHeader>
        <span className="flex-1" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('tunnel.code.search')}
          className="h-7 w-55 border-subtle bg-input text-xs shadow-none focus-visible:border-active focus-visible:ring-0"
        />
      </span>
      <div className="-mx-2 flex max-h-60 flex-col overflow-y-auto" role="listbox">
        {repos === null ? (
          <span className="px-2 py-2 text-xs text-muted">{t('tunnel.code.looking')}</span>
        ) : shown.length === 0 ? (
          <span className="px-2 py-2 text-xs text-muted">{t('tunnel.code.none')}</span>
        ) : (
          shown.slice(0, 60).map((r) => (
            <Pressable
              key={r.path}
              role="option"
              aria-selected={false}
              disabled={r.inJarvis !== null}
              onClick={() => onChoose(r.path)}
              title={r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path)}
              className={cn(rowStates(), 'flex h-7 shrink-0 items-center gap-3 px-2 text-left outline-none focus-visible:bg-hover', r.inJarvis && 'opacity-50')}
            >
              <span className="w-45 shrink-0 truncate text-sm text-default">{r.name}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : parentOf(r.path)}</span>
              {r.touchedAt > 0 && <RelativeTime date={new Date(r.touchedAt).toISOString()} className="font-mono text-faint" />}
            </Pressable>
          ))
        )}
      </div>
      <span className="flex flex-wrap items-center gap-2 pt-2">
        <Button variant="secondary" size="xs" onClick={onBrowse}>
          {browseLabel}
        </Button>
      </span>
    </section>
  )
}
