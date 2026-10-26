import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import type { Ask } from '../../shared/entities'
import type { ChatItem } from '../../shared/chat'
import type { ProjectSketch, SketchBox } from '../../shared/sketch'
import { SETUP_CHAPTERS } from '../../shared/setupChapters'
import { wroteInstead } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Book, Check, CheckFilled, Code, Folder, FolderOpen, GitBranch, Idea, X } from '@/components/design/icons'
import { RelativeTime } from '@/components/design/misc'
import { CheckBox, CheckList, CheckRow } from '@/components/design/checkList'
import { Prose } from '@/components/design/prose'
import { desktopSurface } from '@/components/bureau/windows'
import { FactRows, InstallerButtons, InstallerFrame, LogoSquare, PageTitle, ReturnCap, ToolRows, type InstallerStep, type StepLook } from '@/components/bureau/installer'
import ChatThread, { Dot, NowLine } from './ChatThread'
import QuestionCard, { AnsweredQuestion } from './QuestionCard'
import { Inline, type AskQuestion } from './AskView'
import { readable } from './LinkField'
import { ChangesTool, FileReader } from './ProjectFiles'
import { answersOf, nowOf, useApply, usePhases, useSetup } from './useSetup'
import { SetupExplorer } from './SetupExplorer'
import { useChat } from './useChat'

/**
 * Bringing a project into Jarvis (langage.md, « Jarvis OS », slice 4 of the redesign): the structure of a setup
 * program of the era, which Theo kept — « il faut envisager plus d'étapes » — in the bureau's clothes. Every step down
 * the left (welcome, the code, the reading of the folder, what Jarvis understood, each chapter of the interview, the
 * end), the current one lit; the page at the right says what Jarvis read and understood before it asks anything —
 * one chapter a step, never a lone question —; « Précédent » and « Suivant » at the bottom. Where Jarvis works, the
 * page shows its live line and the rows of what it reads; a question comes in the conversation's own card.
 */

/** The import's first chapter: the installer draws it as its own step, « Analyse du dossier ». */
const READING = 'Lecture du projet'

/** What each chapter is for, under its name: the chapters are the setup's, fixed (setupChapters.ts). */
const PURPOSE: Record<string, string> = {
  Produit: 'product',
  'Mots du métier': 'glossary',
  Règles: 'rules',
  Technique: 'technique',
  Créer: 'create',
  'Se connecter': 'signin',
  Livrer: 'release',
  Rangement: 'tidy',
}
const purposeOf = (name: string): string => (PURPOSE[name] ? t(`assistant.purpose.${PURPOSE[name]}` as 'assistant.purpose.product') : '')

/** The chapters every setup goes through, before the session says its own. */
const EVERY = SETUP_CHAPTERS.filter((c) => c.for === 'every').map((c) => c.name)
/** A new project's chapters: every one, « Créer » (the skeleton) in its place. */
const NEW = SETUP_CHAPTERS.filter((c) => c.for !== 'import').map((c) => c.name)

type Stage = 'welcome' | 'code' | 'reading' | 'understood' | 'chapters' | 'end'
const ORDER: Stage[] = ['welcome', 'code', 'reading', 'understood', 'chapters', 'end']

/** The steps before the interview, then the chapters, then the end; the chapters' looks are given by the caller. */
function journey(at: Stage, chapters: InstallerStep[], go?: Partial<Record<Stage, () => void>>, created = false): InstallerStep[] {
  const k = ORDER.indexOf(at)
  const look = (stage: Stage): StepLook => {
    const i = ORDER.indexOf(stage)
    return i < k ? 'done' : i === k ? 'current' : 'later'
  }
  const step = (stage: Stage, name: string): InstallerStep => ({ name, look: look(stage), onGo: look(stage) === 'done' ? go?.[stage] : undefined })
  return [
    step('welcome', t('assistant.step.welcome')),
    // The pages before the project existed (SetupStart): the kind, then the source and the other repos, or the name.
    step('code', t('tunnel.step.type')),
    ...(created ? [step('code', t('tunnel.step.name'))] : [step('code', t('tunnel.step.source')), step('code', t('tunnel.step.others'))]),
    step('reading', t('assistant.step.reading')),
    step('understood', t('assistant.step.understood')),
    ...chapters.map((c) => ({ ...c, look: k > 4 ? ('done' as const) : k < 4 ? ('later' as const) : c.look })),
    step('end', t('assistant.step.end')),
  ]
}

const later = (names: string[]): InstallerStep[] => names.map((name) => ({ name, look: 'later' as const }))

type Repo = { path: string; name: string; touchedAt: number; inJarvis: string | null }
type Chosen = { path: string; name: string; stacks: string[] }
const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')
const parentOf = (p: string): string => home(p.slice(0, p.lastIndexOf('/') + 1))

/** Where the installer stands before the project exists: welcome, the kind, then the import's or the creation's pages. */
type Start = 'welcome' | 'type' | 'source' | 'others' | 'prepared' | 'name'
type Kind = 'import' | 'create'

/**
 * The installer's column before the project exists, by kind (Theo, 2026-10-26: « faire étape par étape », the three
 * paths): to import, the source, the other repos, then the reading, what I understood, the interview and the end; a
 * repo already prepared, its own page then the end; to create, the name and the place, then the interview and the end.
 */
function startSteps(kind: Kind | null, at: Start, go: Partial<Record<Start, () => void>>, prepared = false): InstallerStep[] {
  const ids: string[] =
    kind === 'create'
      ? ['welcome', 'type', 'name', ...NEW, 'end']
      : prepared
        ? ['welcome', 'type', 'source', 'others', 'prepared', 'end']
        : ['welcome', 'type', 'source', 'others', 'reading', 'understood', ...EVERY, 'end']
  const k = ids.indexOf(at)
  const label = (id: string): string =>
    id === 'welcome' || id === 'reading' || id === 'understood' || id === 'end' ? t(`assistant.step.${id}`) : ['type', 'source', 'others', 'prepared', 'name'].includes(id) ? t(`tunnel.step.${id}` as 'tunnel.step.type') : id
  return ids.map((id, i) => {
    const look: StepLook = i < k ? 'done' : i === k ? 'current' : 'later'
    return { name: label(id), look, onGo: look === 'done' ? go[id as Start] : undefined }
  })
}

/**
 * The installer's pages before the project exists (Theo, 2026-10-26), one step a page as an OS's installer: the
 * welcome; the kind — « Importer un projet » or « Créer un projet », two cards —; to import, the repo on this Mac
 * (one, the primary), then the others it lives in (a front and an API…, optional), then: a repo already set up for
 * Jarvis (`.jarvis/`) gets its own page — add it as it is, make a pass again, or cancel —, any other goes on to the
 * reading; to create, the project's name and where its folder goes, then the interview. The project made, the same
 * window goes on (`onDone` says to what: the setup, the revision, or the project's window).
 */
export function SetupStart({ onClose, onDone }: { onClose: () => void; onDone: (p: Project, then: 'setup' | 'revise' | 'project') => void }): React.JSX.Element {
  const [page, setPage] = useState<Start>('welcome')
  const [kind, setKind] = useState<Kind | null>(null)
  const [repos, setRepos] = useState<Repo[] | null>(null)
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [prepared, setPrepared] = useState<string[] | null>(null)
  const [place, setPlace] = useState<{ path: string; empty: boolean } | null>(null)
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
  // « Créer un projet »: an empty folder picked (or made) in the Mac's dialog, made a repo, then the project.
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
    if (p) onDone(p, 'setup')
    else setError(t('tunnel.failed'))
  }
  // Neutral until the kind is chosen; then « Nouveau projet » or « Importer un projet ».
  const title = kind === 'create' ? t('assistant.title.new') : kind === 'import' ? t('assistant.title.import') : t('bureau.addProject')
  const go: Partial<Record<Start, () => void>> = { welcome: () => setPage('welcome'), type: () => setPage('type'), source: () => setPage('source'), others: () => setPage('others') }
  const steps = startSteps(kind, page, go, page === 'prepared')

  if (page === 'welcome')
    return (
      <InstallerFrame title={title} steps={steps} hint={t('assistant.hint.welcome')} onEnter={() => setPage('type')} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onNext={() => setPage('type')} />}>
        <div className="flex max-w-[60ch] flex-col gap-6 pt-2">
          <LogoSquare size={56} />
          <div className="flex flex-col gap-1.5">
            <h2 className="text-title font-semibold text-[var(--strong-foreground)]">{t('assistant.welcome.title')}</h2>
            <p className="text-body text-[var(--bureau-ink-muted)]">{t('assistant.welcome.lead')}</p>
          </div>
          {/* The three things I do, an icon each: the folder I read, the questions I ask, the foundation I write. */}
          <ol className="flex flex-col gap-4 text-body text-[var(--reading-foreground)]">
            {([['one', FolderOpen], ['two', Idea], ['three', Book]] as const).map(([k, Icon]) => (
              <li key={k} className="flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center border border-[var(--bureau-carre-bord)] bg-[var(--bureau-panneau)]">
                  <Icon className="size-4 text-[var(--bureau-ink-muted)]" aria-hidden />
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
      if (kind) setPage(kind === 'create' ? 'name' : 'source')
    }
    return (
      <InstallerFrame title={title} steps={steps} heading={t('tunnel.type.title')} lead={t('tunnel.type.lead')} onEnter={next} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onBack={() => setPage('welcome')} onNext={next} nextDisabled={!kind} />}>
        <div role="radiogroup" className="grid grid-cols-2 gap-3">
          {([['import', FolderOpen], ['create', Idea]] as const).map(([k, Icon]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              onDoubleClick={() => (setKind(k), setPage(k === 'create' ? 'name' : 'source'))}
              className={cn('flex min-h-[180px] flex-col gap-3 border p-5 text-left transition-colors duration-120', kind === k ? 'border-[var(--bureau-filet-focus)] bg-[var(--bureau-bubble)]' : 'border-[var(--bureau-filet)] hover:border-[var(--bureau-filet-fort)]')}
            >
              <span className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center border border-[var(--bureau-carre-bord)] bg-[var(--bureau-panneau)]">
                  <Icon className="size-5 text-[var(--reading-foreground)]" aria-hidden />
                </span>
                <CheckBox state={kind === k ? 'done' : 'todo'} />
              </span>
              <span className="text-[17px] leading-6 font-semibold text-[var(--strong-foreground)]">{t(`tunnel.type.${k}`)}</span>
              <span className="text-body text-[var(--bureau-ink-muted)]">{t(`tunnel.type.${k}Lead`)}</span>
            </button>
          ))}
        </div>
      </InstallerFrame>
    )
  }

  if (page === 'name')
    return (
      <InstallerFrame title={title} steps={steps} heading={t('tunnel.name.title')} lead={t('tunnel.name.lead')} onEnter={() => void createHere()} onEscape={onClose} buttons={<InstallerButtons onClose={onClose} onBack={() => setPage('type')} onNext={() => void createHere()} nextDisabled={!place?.empty || making} nextLabel={making ? t('assistant.making') : t('assistant.next')} />}>
        <div className="flex max-w-[60ch] flex-col gap-3">
          {place && (
            <span className={cn('flex h-11 items-center gap-3 border px-3', place.empty ? 'border-[var(--bureau-filet-focus)] bg-[var(--bureau-bubble)]' : 'border-[var(--state-danger)]')}>
              <Folder className="size-4 shrink-0 text-[var(--bureau-ink-muted)]" aria-hidden />
              <span className="shrink-0 text-body font-medium text-[var(--strong-foreground)]">{place.path.split('/').pop()}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--bureau-ink-muted)]" title={place.path}>
                {home(place.path)}
              </span>
              {place.empty && <CheckBox state="done" />}
            </span>
          )}
          {place && !place.empty && <p className="text-small text-state-danger-text">{t('tunnel.name.notEmpty')}</p>}
          <span>
            <Button variant={place ? 'outline' : 'default'} size="sm" onClick={() => void pickPlace()}>
              <FolderOpen />
              {place ? t('tunnel.name.other') : t('tunnel.name.pick')}
            </Button>
          </span>
          {error && <p className="text-small text-state-danger-text">{error}</p>}
        </div>
      </InstallerFrame>
    )

  if (page === 'prepared')
    return (
      <InstallerFrame
        title={title}
        steps={steps}
        heading={t('tunnel.prepared.title')}
        lead={t('tunnel.prepared.lead')}
        onEnter={() => void make('project')}
        onEscape={onClose}
        buttons={
          <>
            <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" onClick={() => (setPrepared(null), setPage('source'))}>
              {t('tunnel.prepared.cancel')}
            </Button>
            <Button variant="outline" size="sm" disabled={making} onClick={() => void make('revise')}>
              {t('tunnel.prepared.again')}
            </Button>
            <Button size="sm" disabled={making} onClick={() => void make('project')}>
              {t('tunnel.prepared.asIs')}
            </Button>
          </>
        }
      >
        <section className="flex flex-col gap-2">
          <PageTitle>{t('tunnel.prepared.found')}</PageTitle>
          <span className="flex items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
            <Folder className="size-3.5" aria-hidden />
            {home(chosen[0]?.path ?? '')}/.jarvis/
          </span>
          <CheckList>
            {(prepared ?? []).map((piece) => (
              <CheckRow key={piece} state="done">
                <span className="font-mono text-body">{piece}</span>
              </CheckRow>
            ))}
          </CheckList>
        </section>
        {error && <p className="text-small text-state-danger-text">{error}</p>}
      </InstallerFrame>
    )

  // The source (one repo, the primary) and the others (optional): the same list of this Mac's repos.
  const primary = page === 'source'
  const next = primary ? (): void => void (chosen.length > 0 && setPage('others')) : (): void => void afterOthers()
  return (
    <InstallerFrame
      title={title}
      steps={steps}
      heading={t(primary ? 'tunnel.source.title' : 'tunnel.others.title')}
      lead={t(primary ? 'tunnel.source.lead' : 'tunnel.others.lead')}
      onEnter={next}
      onEscape={onClose}
      buttons={<InstallerButtons onClose={onClose} onBack={() => setPage(primary ? 'type' : 'source')} onNext={next} nextDisabled={chosen.length === 0 || making} nextLabel={making ? t('tunnel.others.checking') : t('assistant.next')} />}
    >
      {chosen.length > 0 && (
        <section className="flex flex-col">
          <PageTitle>{t('assistant.chosen')}</PageTitle>
          {(primary ? chosen.slice(0, 1) : chosen).map((c, i) => (
            <div key={c.path} className="group/row bureau-rang -mx-2 flex h-8 min-w-0 items-center gap-3 px-2">
              <span className="shrink-0 text-body text-[var(--strong-foreground)]">{c.name}</span>
              {i === 0 && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{t('tunnel.code.primary').toLowerCase()}</span>}
              {c.stacks.length > 0 && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-muted)]">{c.stacks.join(' · ')}</span>}
              <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--bureau-ink-muted)]" title={c.path}>
                {home(c.path)}
              </span>
              {!primary && i > 0 && (
                <button type="button" className="shrink-0 text-small text-[var(--bureau-ink-muted)] opacity-0 transition-opacity duration-120 group-hover/row:opacity-100 hover:text-[var(--bureau-ink)]" onClick={() => setChosen((l) => [c, ...l.filter((x) => x.path !== c.path)])}>
                  {t('tunnel.code.makePrimary')}
                </button>
              )}
              <Button variant="ghost" size="icon-xs" className="text-[var(--bureau-ink-muted)]" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => setChosen((l) => l.filter((x) => x.path !== c.path))}>
                <X />
              </Button>
            </div>
          ))}
          {!primary && chosen.length > 1 && <p className="mt-1 max-w-[64ch] text-small text-[var(--bureau-ink-muted)]">{t('tunnel.code.roles')}</p>}
        </section>
      )}
      <RepoList repos={repos} chosen={chosen} onChoose={(path) => choose(path, primary)} onBrowse={() => void pick(primary)} browseLabel={primary ? t('assistant.browse') : t('tunnel.others.add')} />
      {error && <p className="text-small text-state-danger-text">{error}</p>}
    </InstallerFrame>
  )
}

/** This Mac's repos in one list with a search, the ones already in Jarvis greyed; « Parcourir » for any other folder. */
function RepoList({ repos, chosen, onChoose, onBrowse, browseLabel }: { repos: Repo[] | null; chosen: Chosen[]; onChoose: (path: string) => void; onBrowse: () => void; browseLabel: string }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (repos ?? []).filter((r) => !chosen.some((c) => c.path === r.path) && (!q || r.path.toLowerCase().includes(q)))
  }, [repos, chosen, query])
  return (
    <section className="flex flex-col gap-1">
      <span className="flex items-center gap-3">
        <PageTitle>{t('assistant.onThisMac')}</PageTitle>
        <span className="flex-1" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('tunnel.code.search')}
          className="h-7 w-[220px] border-[var(--bureau-filet)] bg-[var(--bureau-creux)] text-small shadow-none focus-visible:border-[var(--bureau-filet-focus)] focus-visible:ring-0"
        />
      </span>
      <div className="-mx-2 flex max-h-[240px] flex-col overflow-y-auto" role="listbox">
        {repos === null ? (
          <span className="px-2 py-2 text-small text-[var(--bureau-ink-muted)]">{t('tunnel.code.looking')}</span>
        ) : shown.length === 0 ? (
          <span className="px-2 py-2 text-small text-[var(--bureau-ink-muted)]">{t('tunnel.code.none')}</span>
        ) : (
          shown.slice(0, 60).map((r) => (
            <button
              key={r.path}
              type="button"
              role="option"
              aria-selected={false}
              disabled={r.inJarvis !== null}
              onClick={() => onChoose(r.path)}
              title={r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path)}
              className={cn('bureau-rang flex h-7 shrink-0 items-center gap-3 px-2 text-left outline-none focus-visible:bg-[var(--bureau-survol)]', r.inJarvis && 'opacity-50')}
            >
              <span className="w-[180px] shrink-0 truncate text-body text-[var(--reading-foreground)]">{r.name}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--bureau-ink-muted)]">{r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : parentOf(r.path)}</span>
              {r.touchedAt > 0 && <RelativeTime date={new Date(r.touchedAt).toISOString()} className="font-mono text-[var(--bureau-ink-faint)]" />}
            </button>
          ))
        )}
      </div>
      <span className="flex flex-wrap items-center gap-2 pt-2">
        <Button variant="outline" size="xs" onClick={onBrowse}>
          {browseLabel}
        </Button>
      </span>
    </section>
  )
}

type Page = 'reading' | 'understood' | 'chapters'

/** Where a project's setup stands on screen, kept by project: past the reading, past what Jarvis understood. */
function usePage(project: string): [Page, (p: Page) => void] {
  const key = `jarvis.setup.page:${project}`
  const [page, setPage] = useState<Page>(() => {
    try {
      const v = localStorage.getItem(key)
      return v === 'understood' || v === 'chapters' ? v : 'reading'
    } catch {
      return 'reading'
    }
  })
  const set = (p: Page): void => {
    setPage(p)
    try {
      localStorage.setItem(key, p)
    } catch {
      // the setup starts again at the reading
    }
  }
  return [page, set]
}

/** When the turn under way began, for the live line. */
function useSince(busy: boolean): number | null {
  const [since, setSince] = useState<number | null>(null)
  useEffect(() => setSince(busy ? (since ?? Date.now()) : null), [busy])
  return since
}

/** The technologies the folder shows (`tunnel.stacks`), read once: a fact of the reading page. */
function useStacks(path: string): string[] {
  const [stacks, setStacks] = useState<string[]>([])
  useEffect(() => {
    void window.atelier.tunnel.stacks(path).then(setStacks).catch(() => undefined)
  }, [path])
  return stacks
}

/**
 * The installer once the project exists: the reading of the folder (its live line and its log), what Jarvis
 * understood, then each chapter — what is known, the question in its card —, Jarvis's writing between them; the end
 * page. « Parler à Jarvis » opens the conversation beside the page, for whatever doesn't fit a question.
 */
export function SetupAssistant({ project, revision = false, onClose }: { project: Project; revision?: boolean; onClose: () => void }): React.JSX.Element {
  const { session, failure, asks, setAsks, sketch, changed, applied, setApplied, start, done } = useSetup(project.path, revision)
  const [talk, setTalk] = useState<'conversation' | 'changes' | null>(null)
  const aside = session && talk && (
    <aside className="flex w-[360px] shrink-0 flex-col border-l border-[var(--bureau-filet)]" aria-label={t('assistant.talk')}>
      <nav className="bureau-onglets-texte flex h-8 shrink-0 items-stretch gap-1 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-2" role="tablist">
        {(['conversation', 'changes'] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={talk === v} onClick={() => setTalk(v)} className="bureau-onglet-texte flex items-center px-2 text-body">
            {v === 'conversation' ? t('assistant.conversation') : t('assistant.changes', { count: changed })}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-hidden">
        {talk === 'conversation' ? (
          <ChatThread chatKey={session.key} project={project.path} cwd={session.cwd} folder={session.folder} ask={null} onOpenInside={(u) => desktopSurface.current?.openUrl(u, project.path)} />
        ) : (
          <ChangesTool cwd={session.cwd} live={session.alive} />
        )}
      </div>
    </aside>
  )
  const left = session && (
    <button type="button" aria-expanded={talk !== null} onClick={() => setTalk((v) => (v ? null : 'conversation'))} className="shrink-0 text-small text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:text-[var(--bureau-ink)]">
      {talk ? t('assistant.hideTalk') : t('assistant.talk')}
    </button>
  )
  const title = revision ? t('bureau.app.revise') : sketch.chapters.some((c) => c.name === READING) ? t('assistant.title.import') : t('assistant.title.new')
  // A project made here (« Créer un projet »): its column says « Nom et emplacement » where an import says its source.
  const created = !revision && sketch.chapters.length > 0 && !sketch.chapters.some((c) => c.name === READING)
  if (session)
    return (
      <Journey
        project={project}
        title={title}
        chatKey={session.key}
        cwd={session.cwd}
        folder={session.folder}
        alive={session.alive}
        ask={asks[0] ?? null}
        sketch={sketch}
        done={done}
        changed={changed}
        applied={applied}
        onApplied={setApplied}
        onSent={(qid) => setAsks((l) => l.filter((x) => x.qid !== qid))}
        onResume={start}
        onClose={onClose}
        aside={aside}
        left={left}
      />
    )
  return (
    <InstallerFrame
      title={title}
      steps={journey('reading', later(EVERY), undefined, created)}
      heading={t('assistant.step.reading')}
      lead={t('assistant.reading.sub', { name: project.name })}
      hint={t('assistant.hint.reading')}
      onEscape={onClose}
      buttons={<InstallerButtons onClose={onClose} closeLabel={t('common.close')} />}
    >
      {failure ? (
        <p className="text-small text-state-danger-text">{failure}</p>
      ) : (
        <span className="flex h-8 items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]" role="status">
          <Dot state="active" className="animate-pulse motion-reduce:animate-none" />
          {t('assistant.starting')}
        </span>
      )}
    </InstallerFrame>
  )
}

function Journey({
  project,
  title,
  chatKey,
  cwd,
  folder,
  alive,
  ask,
  sketch,
  done,
  changed,
  applied,
  onApplied,
  onSent,
  onResume,
  onClose,
  aside,
  left,
}: {
  project: Project
  title: string
  chatKey: string
  cwd: string
  folder: string
  alive: boolean
  ask: Ask | null
  sketch: ProjectSketch
  done: boolean
  changed: number
  applied: string | null
  onApplied: (url: string) => void
  onSent: (qid: string) => void
  onResume: () => void
  onClose: () => void
  aside: React.ReactNode
  left: React.ReactNode
}): React.JSX.Element {
  const { s } = useChat(chatKey, project.path)
  const since = useSince(s.busy)
  const stacks = useStacks(project.path)
  const [page, setPage] = usePage(project.path)
  const chapters = sketch.chapters.filter((c) => c.state !== 'skipped' && c.name !== READING)
  const active = chapters.find((c) => c.state === 'active')
  const sent = answersOf(s.items)
  const phases = usePhases(project.path, sent, active?.name ?? '')
  const { said, helpers } = nowOf(s.items, cwd)
  const working = s.busy || helpers !== '' || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  const first = said.split(/\n\s*\n/)[0] ?? ''
  // The reading is over once Jarvis asks, or a chapter past the reading is closed.
  const read = ask !== null || done || chapters.some((c) => c.state === 'done') || sketch.chapters.some((c) => c.name === READING && c.state === 'done')

  // A done chapter read again (« Précédent », or its step): its answers, as they went.
  const [look, setLook] = useState<string | null>(null)
  useEffect(() => setLook(null), [page])
  const doneChapters = chapters.filter((c) => c.state === 'done').map((c) => c.name)

  const creating = chapters.some((c) => c.name === 'Créer' && c.state === 'active')
  const [file, setFile] = useState<string | null>(null)

  // A chapter's points: what was read in the code, answered, still open.
  const answeredBoxes = new Map(sent.filter((a) => a.box && a.answer).map((a) => [a.box as string, a.answer]))
  const boxesOf = (name: string): SketchBox[] =>
    (sketch.boxes ?? [])
      .filter((b) => b.chapter === name)
      .map((b) => (b.state === 'open' && answeredBoxes.has(b.label) ? { ...b, state: 'answered' as const, value: b.value || answeredBoxes.get(b.label)! } : b))

  const finishing = done && !ask && look === null && page === 'chapters'
  const go = {
    reading: () => setPage('reading'),
    understood: () => setPage('understood'),
  }
  const chapterSteps: InstallerStep[] = (chapters.length ? chapters : EVERY.map((n) => ({ name: n, state: 'pending' as const, note: '' }))).map((c) => ({
    name: c.name,
    look: c.state === 'done' ? (look === c.name ? 'current' : 'done') : c.state === 'active' && look === null ? 'current' : 'later',
    waiting: c.state === 'active' && ask !== null,
    onGo:
      c.state === 'done'
        ? () => {
            setPage('chapters')
            setLook(c.name)
          }
        : undefined,
  }))
  const steps = journey(finishing ? 'end' : page, chapterSteps, go, title === t('assistant.title.new'))

  // « Précédent »: the chapter before, read again; then what Jarvis understood; then the reading.
  const back = (): void => {
    if (page === 'understood') return setPage('reading')
    if (page !== 'chapters') return
    const i = look === null ? doneChapters.length : doneChapters.indexOf(look)
    if (i > 0) return setLook(doneChapters[i - 1])
    setPage('understood')
  }
  const next = (): void => {
    if (page === 'reading') return read ? setPage('understood') : undefined
    if (page === 'understood') return setPage('chapters')
    if (look !== null) {
      const i = doneChapters.indexOf(look)
      return setLook(i + 1 < doneChapters.length ? doneChapters[i + 1] : null)
    }
  }
  const canBack = page !== 'reading'
  const canNext = page === 'reading' ? read : page === 'understood' ? true : look !== null
  const apply = useApply(project.path, onApplied)

  // ── The end: what is written, what remains, applying it, opening the project ──
  if (finishing)
    return (
      <InstallerFrame
        title={title}
        steps={steps}
        hint={t('assistant.hint.end')}
        aside={aside}
        left={left}
        onEscape={onClose}
        onEnter={() => {
          desktopSurface.current?.openProject(project.path)
          onClose()
        }}
        buttons={
          <>
            <Button variant="ghost" size="sm" className="text-[var(--bureau-ink-muted)]" onClick={onClose}>
              {t('common.close')}
            </Button>
            <Button
              size="sm"
              className="pr-2"
              onClick={() => {
                desktopSurface.current?.openProject(project.path)
                onClose()
              }}
            >
              {t('setupView.toProject')}
              <ReturnCap />
            </Button>
          </>
        }
      >
        <div className="flex max-w-[64ch] flex-col gap-6 pt-2">
          {/* The 48 px check on the success ground: the one piece of colour on the page. */}
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[var(--bureau-r-icone)] bg-[var(--state-success)]/15" aria-hidden>
            <Check className="size-6 text-[var(--state-success)]" />
          </span>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-title font-semibold text-[var(--strong-foreground)]">{t('assistant.end.title')}</h2>
            <p className="text-body text-[var(--bureau-ink-muted)]">{t('setupView.readyTitle', { name: project.name })}</p>
          </div>
          {chapters.some((c) => c.state === 'done') && (
            <section className="flex flex-col">
              <PageTitle>{t('assistant.end.written')}</PageTitle>
              <FactRows rows={chapters.filter((c) => c.state === 'done').map((c) => [c.name, c.note || t('assistant.done'), CheckFilled])} />
            </section>
          )}
          {sketch.todo.length > 0 && (
            <section className="flex flex-col">
              <PageTitle count={sketch.todo.length}>{t('assistant.understood.todo')}</PageTitle>
              {sketch.todo.map((x) => (
                <span key={x} className="flex min-h-6 items-center gap-2 text-body text-[var(--reading-foreground)]">
                  <Dot state="todo" />
                  <Inline text={x} />
                </span>
              ))}
            </section>
          )}
          {(changed > 0 || applied !== null) && <Apply apply={apply} changed={changed} applied={applied} />}
        </div>
      </InstallerFrame>
    )

  const buttons = (
    <InstallerButtons
      onClose={onClose}
      closeLabel={t('common.close')}
      closeTitle={t('assistant.closeWhy')}
      onBack={canBack ? back : undefined}
      onNext={canNext ? next : undefined}
      nextTitle={page === 'chapters' && look === null ? (ask ? t('assistant.hint.question') : t('assistant.waitJarvis')) : undefined}
    />
  )
  const common = { title, steps, aside, left, buttons, onEscape: onClose, onEnter: canNext ? next : undefined }
  const live = (
    <section className="flex flex-col gap-1">
      {alive ? (
        working && <NowLine s={s} since={since} cwd={cwd} className="mx-0 max-w-none px-0 pt-0 pb-0" />
      ) : (
        <Stopped onResume={onResume} />
      )}
      <ToolRows items={s.items} cwd={cwd} />
    </section>
  )

  // ── The reading of the folder: its facts, the live line, the log ──
  if (page === 'reading')
    return (
      <InstallerFrame {...common} heading={t('assistant.step.reading')} lead={t('assistant.reading.sub', { name: project.name })} hint={read ? t('assistant.hint.read') : t('assistant.hint.reading')}>
        <FactRows rows={[[t('assistant.fact.folder'), home(project.path), Folder], [t('assistant.fact.branch'), project.git.branch, GitBranch], [t('assistant.fact.stacks'), stacks.join(' · '), Code]]} />
        {live}
      </InstallerFrame>
    )

  // ── What Jarvis understood: the product, the parts, what it read, what it doesn't know ──
  if (page === 'understood') {
    const readBoxes = (sketch.boxes ?? []).filter((b) => b.state === 'read')
    const unknown = (sketch.boxes ?? []).filter((b) => b.state === 'open' || b.state === 'todo')
    const product = [sketch.product.pitch, sketch.product.audience && `${t('assistant.understood.for')} ${sketch.product.audience}`].filter(Boolean).join('\n\n')
    return (
      <InstallerFrame {...common} heading={t('assistant.step.understood')} lead={t('assistant.understood.sub')} hint={t('assistant.hint.understood')}>
        {(sketch.product.name || product) && (
          <section className="flex max-w-[70ch] flex-col gap-1">
            <PageTitle>{t('assistant.understood.product')}</PageTitle>
            <span className="text-body font-medium text-[var(--strong-foreground)]">{sketch.product.name || project.name}</span>
            {product && <Prose text={product} className="text-body text-[var(--bureau-ink-muted)]" />}
          </section>
        )}
        {sketch.parts.length > 0 && (
          <section className="flex flex-col">
            <PageTitle count={sketch.parts.length}>{t('assistant.understood.parts')}</PageTitle>
            {sketch.parts.map((p) => (
              <span key={p.name} className="flex h-7 min-w-0 items-center gap-3">
                <span className="w-[160px] shrink-0 truncate text-body text-[var(--reading-foreground)]">{p.name}</span>
                <span className="min-w-0 flex-1 truncate text-small text-[var(--bureau-ink-muted)]">{p.role}</span>
                <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{p.decided ? p.stacks.join(' · ') : t('assistant.understood.toDecide')}</span>
              </span>
            ))}
          </section>
        )}
        <section className="flex flex-col">
          <PageTitle count={readBoxes.length}>{t('assistant.understood.read')}</PageTitle>
          {readBoxes.length === 0 ? <span className="text-small text-[var(--bureau-ink-faint)]">{t('assistant.understood.nothingRead')}</span> : readBoxes.map((b) => <Point key={`${b.chapter}:${b.label}`} b={b} />)}
        </section>
        <p className="max-w-[64ch] text-small text-[var(--bureau-ink-muted)]">
          {unknown.length > 0 && `${t('assistant.understood.asks', { count: unknown.length })} `}
          {t('assistant.understood.wrong')}
        </p>
      </InstallerFrame>
    )
  }

  // ── A chapter: what is known, then the question in its card, or Jarvis writing its piece ──
  const chapter = look ?? active?.name ?? doneChapters.at(-1) ?? ''
  const points = chapter ? boxesOf(chapter) : []
  const known = points.filter((b) => b.state === 'read' || b.state === 'answered').length
  const current = ask ? (ask.questions[0] as AskQuestion & { box?: string }).box : undefined
  const asked = s.items.filter((i): i is Extract<ChatItem, { kind: 'question' }> => i.kind === 'question' && i.call.status !== 'running' && i.questions.some((q) => phases[q.question] === chapter))
  const hint = look ? t('assistant.hint.look') : ask ? t('assistant.hint.question') : creating ? t('assistant.hint.create') : working ? t('assistant.hint.writing', { name: chapter || project.name }) : t('assistant.hint.yourTurn')
  return (
    <InstallerFrame {...common} heading={chapter || t('assistant.step.chapters')} lead={purposeOf(chapter) || undefined} hint={hint}>
      <div data-thread className="flex max-w-[70ch] flex-col gap-4">
        {points.length > 0 && !creating && (
          <section className="flex flex-col">
            <PageTitle count={`${known}/${points.length}`}>{t('assistant.known')}</PageTitle>
            {points.map((b) => (
              <Point key={b.label} b={b} current={look === null && current === b.label} />
            ))}
          </section>
        )}
        {look !== null ? (
          <section className="flex flex-col gap-2">
            <PageTitle>{t('assistant.sentKicker')}</PageTitle>
            {asked.length === 0 ? <span className="text-small text-[var(--bureau-ink-faint)]">{t('assistant.noAnswer')}</span> : asked.map((item) => <AnsweredQuestion key={item.id} item={item} />)}
            <p className="text-small text-[var(--bureau-ink-muted)]">{t('assistant.sentHow')}</p>
          </section>
        ) : ask ? (
          <>
            <QuestionCard
              key={ask.qid}
              ask={ask}
              folderId={folder}
              onReply={(text) => {
                void window.atelier.replyAsk(folder, ask.qid, text)
                onSent(ask.qid)
              }}
            />
            {/* Your own words: the card's « Autre… » puts the cursor here; ↩ sends them in place of a choice. */}
            <Textarea
              data-composer
              variant="bare"
              rows={1}
              placeholder={t('assistant.own')}
              className="min-h-7 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-creux)] px-2.5 py-1 text-body focus-visible:border-[var(--bureau-filet-focus)]"
              onKeyDown={(e) => {
                const text = (e.target as HTMLTextAreaElement).value.trim()
                if (e.key !== 'Enter' || e.shiftKey || !text) return
                e.preventDefault()
                void window.atelier.replyAsk(folder, ask.qid, wroteInstead(ask.questions, text))
                onSent(ask.qid)
              }}
            />
          </>
        ) : creating ? (
          <section className="flex flex-col gap-2">
            {(() => {
              const laid = sketch.tree.filter((l) => l.state === 'done').length
              const counted = sketch.tree.some((l) => l.state !== 'planned')
              return <PageTitle count={counted ? `${laid}/${sketch.tree.length}` : undefined}>{counted ? t('assistant.create.title') : t('setupView.skeleton.title')}</PageTitle>
            })()}
            {alive ? working && <NowLine s={s} since={since} cwd={cwd} className="mx-0 max-w-none px-0 pt-0 pb-0" /> : <Stopped onResume={onResume} />}
            <div className="flex items-start gap-3">
              <div className="h-[300px] w-[280px] shrink-0 overflow-hidden rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)]">
                <SetupExplorer project={project.path} s={sketch} open={file} onOpen={setFile} />
              </div>
              {file && (
                <div className="flex h-[300px] min-w-0 flex-1 flex-col overflow-hidden rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)]">
                  <div className="flex h-7 shrink-0 items-center gap-2 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-2">
                    <span className="min-w-0 flex-1 truncate font-mono text-small text-[var(--bureau-ink-muted)]">{file}</span>
                    <Button variant="ghost" size="icon-xs" className="text-[var(--bureau-ink-muted)]" onClick={() => setFile(null)} aria-label={t('common.close')}>
                      <X />
                    </Button>
                  </div>
                  <FileReader cwd={cwd} path={file} />
                </div>
              )}
            </div>
          </section>
        ) : (
          // Between two questions: Jarvis writes the chapter's piece; its last words, its live line, its log.
          <section className="flex flex-col gap-2">
            {!working && first && <Prose text={first} className="text-body text-[var(--reading-foreground)]" />}
            {live}
          </section>
        )}
      </div>
    </InstallerFrame>
  )
}

/** A chapter's point: its check once read or answered, its dot while open; the value in grey, where it came from in pale mono. */
function Point({ b, current = false }: { b: SketchBox; current?: boolean }): React.JSX.Element {
  const known = b.state === 'read' || b.state === 'answered'
  return (
    <span className="flex min-h-7 min-w-0 items-center gap-2 text-body" data-current={current ? '' : undefined}>
      {known ? <Check className="size-3 shrink-0 text-[var(--bureau-ink-faint)]" aria-hidden /> : <Dot state={current ? 'attention' : 'todo'} className="mx-[3px]" />}
      <span className={cn('shrink-0', current ? 'text-[var(--strong-foreground)]' : known ? 'text-[var(--reading-foreground)]' : 'text-[var(--bureau-ink-muted)]')}>{b.label}</span>
      {known && b.value && (
        <span className="min-w-0 flex-1 truncate text-small text-[var(--bureau-ink-muted)]" title={readable(b.value)}>
          <Inline text={readable(b.value)} />
        </span>
      )}
      {known && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{b.state === 'read' ? (b.from ? t('setupView.phase.read', { from: b.from }) : t('setupView.phase.readCode')) : t('setupView.phase.answered')}</span>}
      {b.state === 'todo' && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)]">{t('setupView.phase.todo')}</span>}
    </span>
  )
}

function Stopped({ onResume }: { onResume: () => void }): React.JSX.Element {
  return (
    <span className="flex min-h-8 items-center gap-3">
      <span className="text-small text-[var(--bureau-ink-muted)]">{t('setupView.stopped')}</span>
      <Button variant="outline" size="xs" onClick={onResume}>
        {t('setupView.resume')}
      </Button>
    </span>
  )
}

/** The end page's one thing to do: applying what the setup changed — a pull request, or a new GitHub repository. */
function Apply({ apply: a, changed, applied }: { apply: ReturnType<typeof useApply>; changed: number; applied: string | null }): React.JSX.Element {
  if (applied !== null && changed === 0)
    return (
      <p className="flex items-center gap-3 text-body">
        <Check className="size-3.5 shrink-0 text-[var(--state-success)]" aria-hidden />
        <span className="min-w-0 flex-1 text-[var(--reading-foreground)]">{applied ? t('setupView.applied') : t('setupView.appliedLocal')}</span>
        {applied && (
          <Button variant="outline" size="xs" onClick={() => window.open(applied, '_blank')}>
            {t('setupView.openPr')}
          </Button>
        )}
      </p>
    )
  return (
    <section className="flex flex-col gap-2 rounded-[var(--bureau-r-carte)] border border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] px-4 py-3 text-body">
      <PageTitle>{t('assistant.applyTitle')}</PageTitle>
      {a.step === 'confirm' && a.preview && !a.preview.remote && a.owners.length > 0 ? (
        <>
          <span className="text-[var(--reading-foreground)]">{t('setupView.publishTitle')}</span>
          <RadioGroup value={a.owner} onValueChange={a.setOwner} className="flex flex-wrap items-center gap-3">
            <span className="text-small text-[var(--bureau-ink-muted)]">{t('setupView.publishOwner')}</span>
            {a.owners.map((o) => (
              <label key={o} className="flex items-center gap-1.5">
                <RadioGroupItem value={o} />
                <span className="font-mono text-small">{o}</span>
              </label>
            ))}
          </RadioGroup>
          <span className="font-mono text-small text-[var(--bureau-ink-muted)]">
            github.com/{a.owner}/{a.name}
          </span>
          <RadioGroup value={a.visibility} onValueChange={(v) => a.setVisibility(v as 'private' | 'public')} className="flex flex-wrap items-center gap-3">
            {(['private', 'public'] as const).map((v) => (
              <label key={v} className="flex items-center gap-1.5">
                <RadioGroupItem value={v} />
                {v === 'private' ? t('setupView.publishPrivate') : t('setupView.publishPublic')}
              </label>
            ))}
            <span className="flex-1" />
            <Button variant="outline" size="xs" onClick={a.apply}>
              {t('setupView.localOnly')}
            </Button>
            <Button size="xs" disabled={!a.owner} onClick={a.publish}>
              {t('setupView.publish')}
            </Button>
          </RadioGroup>
        </>
      ) : a.step === 'confirm' && a.preview ? (
        <>
          <span className="text-[var(--reading-foreground)]">{a.preview.dirty ? t('setupView.applyDirty') : t('setupView.applyConfirm', { count: a.preview.commits, folders: a.preview.folders.join(', '), base: a.preview.base })}</span>
          <span className="flex justify-end gap-2">
            <Button variant="ghost" size="xs" className="text-[var(--bureau-ink-muted)]" onClick={() => a.setStep('idle')}>
              {t('common.cancel')}
            </Button>
            {!a.preview.dirty && (
              <Button size="xs" onClick={a.apply}>
                {t('setupView.apply')}
              </Button>
            )}
          </span>
        </>
      ) : (
        <>
          <span className={cn('text-[var(--reading-foreground)]', a.failure && 'text-state-danger-text')}>
            {a.step === 'applying' ? (a.preview && !a.preview.remote ? t('setupView.publishing') : t('setupView.applying')) : a.failure || t('setupView.changedCount', { count: changed })}
          </span>
          {a.step === 'applying' ? (
            <span className="flex h-6 items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]" role="status">
              <Dot state="active" className="animate-pulse motion-reduce:animate-none" />
              {t('assistant.applying')}
            </span>
          ) : (
            <span className="flex justify-end">
              <Button size="xs" onClick={a.confirm}>
                {t('setupView.applyChanges')}
              </Button>
            </span>
          )}
        </>
      )}
    </section>
  )
}
