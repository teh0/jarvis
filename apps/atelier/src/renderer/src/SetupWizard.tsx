import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import type { ChatItem } from '../../shared/chat'
import type { ProjectSketch, SketchBox } from '../../shared/sketch'
import { SETUP_CHAPTERS } from '../../shared/setupChapters'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { GroupBox } from '@/components/bureau/groupBox'
import { RelativeTime } from '@/components/design/misc'
import { Prose } from '@/components/design/prose'
import { Og } from '@/components/bureau/og'
import { MissionPicture } from '@/components/bureau/missionPicture'
import { desktopSurface } from '@/components/bureau/windows'
import ChatThread, { targetOf, verbOf } from './ChatThread'
import { Inline, optionLabel, skippedAnswer, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import StackLogo, { hasLogo } from './StackLogo'
import { readable } from './LinkField'
import { ChangesTool, FileReader } from './ProjectFiles'
import { answersOf, nowOf, useApply, usePhases, useSetup } from './useSetup'
import { SetupExplorer } from './SetupExplorer'
import { useChat } from './useChat'

/**
 * Bringing a project into Jarvis, on the desktop, as a program's setup of the era (Theo, 2026-10-24: « reprendre le
 * visuel d'installation d'un programme de l'époque, j'adore », « il faut envisager plus d'étapes »): the welcome page
 * with its picture; then every step of the journey down the left — the code, the reading of the folder, what Jarvis
 * understood, each chapter of the interview, the end —, the one under way in bold; the page in the middle under its
 * white band (the step's name, what it is for); « < Précédent », « Suivant > » and « Annuler » at the bottom right. One
 * question a page, its choices as a setup's options; between two questions, Jarvis writing its piece as a setup copies
 * its files, its bar and its log. The finish page says what was laid, applies it, and opens the project.
 */

type StepState = 'fait' | 'actif' | 'avenir'
type Step = { name: string; state: StepState; sub?: string }

/** The import's first chapter: the assistant draws it as its own step, « Analyse du dossier ». */
const READING = 'Lecture du projet'

/** What each chapter is for, under its name in the page's band: the chapters are the setup's, fixed (setupChapters.ts). */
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

/** The steps before the interview, then the chapters, then the end. */
function journey(at: 'welcome' | 'code' | 'reading' | 'understood' | 'chapters' | 'end', chapters: Step[]): Step[] {
  const order = ['welcome', 'code', 'reading', 'understood', 'chapters', 'end'] as const
  const k = order.indexOf(at)
  const s = (i: number): StepState => (i < k ? 'fait' : i === k ? 'actif' : 'avenir')
  return [
    { name: t('assistant.step.welcome'), state: s(0) },
    { name: t('assistant.step.code'), state: s(1) },
    { name: t('assistant.step.reading'), state: s(2) },
    { name: t('assistant.step.understood'), state: s(3) },
    ...chapters.map((c) => ({ ...c, state: k > 4 ? ('fait' as const) : k < 4 ? ('avenir' as const) : c.state })),
    { name: t('assistant.step.end'), state: s(5) },
  ]
}

/** The setup's frame: the steps on the left, the page under its band, the buttons at the bottom. */
function Installer({
  steps,
  title,
  sub,
  children,
  aside,
  left,
  buttons,
}: {
  steps: Step[]
  title: string
  sub?: React.ReactNode
  children: React.ReactNode
  /** beside the page, when asked for: the conversation */
  aside?: React.ReactNode
  left?: React.ReactNode
  buttons: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-gris)] text-[var(--bureau-encre)]">
      <div className="flex min-h-0 flex-1">
        <nav className="bureau-installeur-volet flex w-[196px] shrink-0 flex-col overflow-y-auto py-4 pr-2 pl-4" aria-label={t('assistant.steps')}>
          <ol className="flex flex-col gap-[7px] text-[12px]">
            {steps.map((s) => (
              <li key={s.name} data-etat={s.state} className="flex flex-col" aria-current={s.state === 'actif' ? 'step' : undefined}>
                <span className="flex items-center gap-2">
                  {s.state === 'fait' ? <Og name="tick" size={12} /> : s.state === 'actif' ? <span className="fleche" aria-hidden>▶</span> : <span className="puce" aria-hidden />}
                  <span className="truncate">{s.name}</span>
                </span>
                {s.sub && <span className="pl-5 text-[11px] font-normal text-[var(--bureau-encre-douce)]">{s.sub}</span>}
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">
          <header className="bureau-installeur-tete flex shrink-0 items-center gap-4 py-3 pr-4 pl-6">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h2 className="text-[13px] font-bold">{title}</h2>
              {sub && <span className="pl-4 text-[12px] text-[var(--bureau-encre-douce)]">{sub}</span>}
            </span>
            <Og name="wand-magic" size={32} />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-7 py-5">{children}</div>
        </div>
        {aside}
      </div>
      <footer className="bureau-installeur-pied flex h-[46px] shrink-0 items-center gap-2 px-4">
        {left}
        <span className="flex-1" />
        {buttons}
      </footer>
    </div>
  )
}

/** The welcome and finish pages: the setup's picture on the left, the words on the white. */
function Cover({ children, buttons, left }: { children: React.ReactNode; buttons: React.ReactNode; left?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--bureau-gris)] text-[var(--bureau-encre)]">
      <div className="flex min-h-0 flex-1">
        <div className="bureau-installeur-image flex w-[196px] shrink-0 flex-col items-center justify-between py-8">
          <MissionPicture logo statut="disponible" size={84} />
          <span className="flex flex-col items-center gap-1 text-[var(--bureau-sur-couleur)] [text-shadow:var(--bureau-ombre-texte-image)]">
            <b className="text-[18px] italic">jarvis</b>
            <span className="text-[11px] opacity-85">{t('assistant.name')}</span>
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto bg-[var(--bureau-fenetre)] px-8 py-8 text-[12.5px] leading-relaxed">{children}</div>
      </div>
      <footer className="bureau-installeur-pied flex h-[46px] shrink-0 items-center gap-2 px-4">
        {left}
        <span className="flex-1" />
        {buttons}
      </footer>
    </div>
  )
}

/** A setup's button: the era's light gel, at least 75 px as Windows set them. */
function SetupButton({ main = false, className, ...props }: React.ComponentProps<typeof Button> & { main?: boolean }): React.JSX.Element {
  return <Button variant={main ? 'gel' : 'outline'} size="sm" className={cn('h-[23px] min-w-[80px] px-3 text-[12px]', main && 'font-semibold', className)} {...props} />
}

/** The setup's bar: shadcn's progress in XP's look; with no value, its blocks run through it. */
function Bar({ value, of }: { value?: number; of?: number }): React.JSX.Element {
  const known = value !== undefined && of !== undefined && of > 0
  return <Progress variant="xp" value={known ? Math.round((value / of) * 100) : null} />
}

/** What a setup copies, line after line: what Jarvis read and wrote, the last one at the bottom. */
function Log({ items, cwd }: { items: ChatItem[]; cwd: string }): React.JSX.Element {
  const lines = items
    .flatMap((i) => (i.kind === 'tools' ? i.calls : []))
    .filter((c) => !c.name.startsWith('mcp__') && !['Skill', 'ToolSearch', 'TodoWrite'].includes(c.name))
    .map((c) => ({ id: c.id, text: [verbOf(c.name), targetOf(c, cwd)].filter(Boolean).join(' '), running: c.status === 'running' }))
    .slice(-40)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight })
  }, [lines.length])
  return (
    <div ref={box} className="bureau-liste h-[132px] overflow-y-auto px-2 py-1 font-mono text-[11px] leading-[17px] text-[var(--bureau-encre-douce)]">
      {lines.length === 0 ? <span className="italic">{t('assistant.logEmpty')}</span> : lines.map((l) => <div key={l.id} className={cn('truncate', l.running && 'text-[var(--bureau-encre)]')}>{l.text}</div>)}
    </div>
  )
}

type Repo = { path: string; name: string; touchedAt: number; inJarvis: string | null }
type Chosen = { path: string; name: string; stacks: string[] }
const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')

/**
 * The setup's first two pages, before the project exists: the welcome — what the assistant will do and what it
 * writes —, then where the code is: the repositories of this Mac in a list as the Explorer's, the ones chosen above
 * it, the first the primary. « Suivant > » makes the project; the same window goes on to the reading.
 */
export function SetupStart({ onClose, onDone }: { onClose: () => void; onDone: (p: Project) => void }): React.JSX.Element {
  const [page, setPage] = useState<'welcome' | 'code'>('welcome')
  const [repos, setRepos] = useState<Repo[] | null>(null)
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [query, setQuery] = useState('')
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [making, setMaking] = useState(false)

  const load = (): void => void window.atelier.tunnel.repos().then(setRepos)
  useEffect(load, [])

  const choose = (path: string): void => {
    if (chosen.some((c) => c.path === path)) return
    setChosen((l) => [...l, { path, name: path.split('/').pop() ?? path, stacks: [] }])
    void window.atelier.tunnel.stacks(path).then((stacks) => setChosen((l) => l.map((c) => (c.path === path ? { ...c, stacks } : c))))
  }
  const pick = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pick()
    if (!f) return
    if (f.isRepo) return choose(f.path)
    if (f.inside.length > 0) return f.inside.forEach(choose)
    await window.atelier.tunnel.makeRepo(f.path)
    choose(f.path)
  }
  const createFolder = async (): Promise<void> => {
    const r = await window.atelier.tunnel.newFolder(name)
    if (!r.ok) return setError(r.reason)
    setError('')
    setNaming(false)
    setName('')
    choose(r.path)
    load()
  }
  const go = async (): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const p = await window.atelier.tunnel.create(chosen[0].path, chosen.slice(1).map((c) => c.path))
    setMaking(false)
    if (p) onDone(p)
    else setError(t('tunnel.failed'))
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (repos ?? []).filter((r) => !chosen.some((c) => c.path === r.path) && (!q || r.path.toLowerCase().includes(q)))
  }, [repos, chosen, query])

  const cancel = (
    <SetupButton className="ml-2" onClick={onClose}>
      {t('common.cancel')}
    </SetupButton>
  )
  if (page === 'welcome')
    return (
      <Cover
        buttons={
          <>
            <SetupButton disabled>{t('assistant.back')}</SetupButton>
            <SetupButton main autoFocus onClick={() => setPage('code')}>
              {t('assistant.next')}
            </SetupButton>
            {cancel}
          </>
        }
      >
        <h2 className="text-[17px] leading-snug font-bold text-[var(--bureau-encre-xp)]">{t('assistant.welcome.title')}</h2>
        <p>{t('assistant.welcome.what')}</p>
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          <li>{t('assistant.welcome.one')}</li>
          <li>{t('assistant.welcome.two')}</li>
          <li>{t('assistant.welcome.three')}</li>
          <li>{t('assistant.welcome.four')}</li>
        </ol>
        <p className="text-[var(--bureau-encre-douce)]">{t('assistant.welcome.safe')}</p>
        <p className="mt-auto">{t('assistant.welcome.go')}</p>
      </Cover>
    )

  return (
    <div
      className="contents"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void go()
      }}
    >
      <Installer
        steps={journey('code', EVERY.map((n) => ({ name: n, state: 'avenir' as const })))}
        title={t('tunnel.code.title')}
        sub={t('tunnel.code.lead')}
        buttons={
          <>
            <SetupButton onClick={() => setPage('welcome')}>{t('assistant.back')}</SetupButton>
            <SetupButton main disabled={chosen.length === 0 || making} onClick={() => void go()}>
              {making ? t('assistant.making') : t('assistant.next')}
            </SetupButton>
            {cancel}
          </>
        }
      >
        <div className="flex flex-col gap-4 text-[12px]">
          {chosen.length > 0 && (
            <GroupBox title={t('assistant.chosen')}>
              <div className="flex flex-col">
                {chosen.map((c, i) => (
                  <div key={c.path} className="group/row flex min-h-8 items-center gap-2.5 border-b border-[var(--bureau-ligne-grise)] py-1 last:border-b-0">
                    <Og name="folder" size={16} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{c.name}</span>
                        {i === 0 && <span className="text-[11px] text-[var(--bureau-encre-douce)]">({t('tunnel.code.primary').toLowerCase()})</span>}
                        {c.stacks.map((st) => (
                          <span key={st} className="flex items-center gap-1 text-[11px] text-[var(--bureau-encre-douce)]">
                            <StackLogo stack={st} size={12} />
                            {st}
                          </span>
                        ))}
                      </span>
                      <span className="truncate font-mono text-[11px] text-[var(--bureau-encre-douce)]">{home(c.path)}</span>
                    </span>
                    {i > 0 && (
                      <button type="button" className="text-[12px] text-[var(--bureau-lien)] opacity-0 group-hover/row:opacity-100 hover:underline" onClick={() => setChosen((l) => [c, ...l.filter((x) => x.path !== c.path)])}>
                        {t('tunnel.code.makePrimary')}
                      </button>
                    )}
                    <button type="button" className="bureau-ctl grid size-5 place-items-center text-[11px]" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => setChosen((l) => l.filter((x) => x.path !== c.path))}>
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              {chosen.length > 1 && <p className="text-[11.5px] text-[var(--bureau-encre-douce)]">{t('tunnel.code.roles')}</p>}
            </GroupBox>
          )}

          <section className="flex flex-col gap-1.5">
            <span className="flex items-center gap-3">
              <span>{t('assistant.onThisMac')}</span>
              <span className="flex-1" />
              <span className="bureau-saisie flex h-[22px] w-[200px] items-center gap-1.5 px-1.5">
                <Og name="magnifier" size={12} />
                <Input variant="bare" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('tunnel.code.search')} className="h-auto min-w-0 flex-1 p-0 text-[12px]" />
              </span>
            </span>
            <div className="bureau-liste flex flex-col">
              <div className="bureau-outils grid h-[22px] grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_96px] items-center gap-3 px-2 text-[11.5px] text-[var(--bureau-encre-douce)]">
                <span>{t('assistant.col.name')}</span>
                <span>{t('assistant.col.where')}</span>
                <span>{t('assistant.col.touched')}</span>
              </div>
              <div className="flex max-h-[220px] flex-col overflow-y-auto" role="listbox">
                {repos === null ? (
                  <span className="px-2 py-3 text-[var(--bureau-encre-douce)]">{t('tunnel.code.looking')}</span>
                ) : shown.length === 0 ? (
                  <span className="px-2 py-3 text-[var(--bureau-encre-douce)] italic">{t('tunnel.code.none')}</span>
                ) : (
                  shown.slice(0, 60).map((r) => (
                    <button
                      key={r.path}
                      type="button"
                      role="option"
                      aria-selected={false}
                      disabled={r.inJarvis !== null}
                      onClick={() => choose(r.path)}
                      title={r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path)}
                      className={cn('bureau-liste-ligne grid h-[22px] shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_96px] items-center gap-3 px-2 text-left', r.inJarvis && 'opacity-50')}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Og name="folder" size={14} />
                        <span className="truncate">{r.name}</span>
                      </span>
                      <span className="truncate text-[11px] text-[var(--bureau-encre-douce)]">
                        {r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path.slice(0, r.path.lastIndexOf('/') + 1))}
                      </span>
                      <span className="text-[11px] text-[var(--bureau-encre-douce)]">{r.touchedAt > 0 ? <RelativeTime date={new Date(r.touchedAt).toISOString()} /> : ''}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
            <span className="flex flex-wrap items-center gap-2 pt-1">
              <SetupButton className="min-w-0 gap-1.5" onClick={() => void pick()}>
                <Og name="folder-open" size={14} />
                {t('assistant.browse')}
              </SetupButton>
              {naming ? (
                <span className="flex items-center gap-2">
                  <Input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && name.trim()) void createFolder()
                      if (e.key === 'Escape') setNaming(false)
                    }}
                    placeholder={t('tunnel.code.newName')}
                    className="h-[23px] w-[200px] px-2 text-[12px]"
                  />
                  <SetupButton className="min-w-0" disabled={!name.trim()} onClick={() => void createFolder()}>
                    {t('tunnel.code.create')}
                  </SetupButton>
                </span>
              ) : (
                <SetupButton className="min-w-0 gap-1.5" onClick={() => setNaming(true)}>
                  <Og name="folder--plus" size={14} />
                  {t('assistant.newFolder')}
                </SetupButton>
              )}
            </span>
          </section>
          {error && (
            <p className="flex items-center gap-2 text-etat-danger-texte">
              <Og name="exclamation" size={14} />
              {error}
            </p>
          )}
        </div>
      </Installer>
    </div>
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

/**
 * The setup once the project exists: the reading of the folder (its bar and its log), what Jarvis understood, then
 * each chapter, one question a page, Jarvis's writing between them; the finish page. « Parler à Jarvis » opens the
 * conversation beside the page, for whatever doesn't fit a question.
 */
export function SetupAssistant({ project, revision = false, onClose }: { project: Project; revision?: boolean; onClose: () => void }): React.JSX.Element {
  const { session, failure, asks, setAsks, sketch, changed, applied, setApplied, start, done } = useSetup(project.path, revision)
  const [talk, setTalk] = useState<'conversation' | 'changes' | null>(null)
  const aside = session && talk && (
    <aside className="flex w-[360px] shrink-0 flex-col border-l border-[var(--bureau-bord-gris-bleu)] bg-[var(--bureau-panneau-gris)]" aria-label={t('assistant.talk')}>
      <nav className="bureau-onglets flex h-8 shrink-0 items-end gap-0.5 px-2" role="tablist">
        {(['conversation', 'changes'] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={talk === v} onClick={() => setTalk(v)} className="bureau-onglet flex h-7 items-center gap-1.5 px-2.5 text-[12px]">
            <Og name={v === 'conversation' ? 'balloons' : 'document--pencil'} size={14} />
            {v === 'conversation' ? t('assistant.conversation') : t('assistant.changes', { count: changed })}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-hidden border-t border-[var(--bureau-filet-fort)] bg-[var(--bureau-fenetre)]">
        {talk === 'conversation' ? (
          <ChatThread chatKey={session.key} project={project.path} cwd={session.cwd} folder={session.folder} ask={null} onOpenInside={(u) => desktopSurface.current?.openUrl(u, project.path)} />
        ) : (
          <ChangesTool cwd={session.cwd} live={session.alive} />
        )}
      </div>
    </aside>
  )
  const left = session && (
    <button type="button" aria-expanded={talk !== null} onClick={() => setTalk((v) => (v ? null : 'conversation'))} className="flex items-center gap-1.5 text-[12px] text-[var(--bureau-lien)] hover:underline">
      <Og name="balloons" size={14} />
      {talk ? t('assistant.hideTalk') : t('assistant.talk')}
    </button>
  )
  return (
    session ? (
        <Journey
          project={project}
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
      ) : (
        <Installer
          steps={journey('reading', EVERY.map((n) => ({ name: n, state: 'avenir' as const })))}
          title={t('assistant.step.reading')}
          sub={t('assistant.reading.sub', { name: project.name })}
          buttons={<SetupButton onClick={onClose}>{t('common.close')}</SetupButton>}
        >
          {failure ? (
            <p className="flex items-center gap-2 text-[12px] text-etat-danger-texte">
              <Og name="exclamation" size={14} />
              {failure}
            </p>
          ) : (
            <div className="flex flex-col gap-2 text-[12px]">
              <span>{t('assistant.starting')}</span>
              <Bar />
            </div>
          )}
        </Installer>
      )
  )
}

function Journey({
  project,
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
  chatKey: string
  cwd: string
  folder: string
  alive: boolean
  ask: { qid: string; questions: AskQuestion[] } | null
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
  const [page, setPage] = usePage(project.path)
  const chapters = sketch.chapters.filter((c) => c.state !== 'skipped' && c.name !== READING)
  const active = chapters.find((c) => c.state === 'active')
  const sent = answersOf(s.items)
  usePhases(project.path, sent, active?.name ?? '')
  const { said, doing, helpers } = nowOf(s.items, cwd)
  const working = s.busy || helpers !== '' || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  const first = said.split(/\n\s*\n/)[0] ?? ''
  // The reading is over once Jarvis asks, or a chapter past the reading is closed.
  const read = ask !== null || done || chapters.some((c) => c.state === 'done') || sketch.chapters.some((c) => c.name === READING && c.state === 'done')

  // The round on the table, one question a page; its answers go out together, as everywhere.
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [look, setLook] = useState<number | null>(null)
  useEffect(() => {
    setI(0)
    setAnswers({})
    setLook(null)
  }, [ask?.qid])
  const q = look === null && ask ? withOptions(ask.questions[i]) : null
  const multi = q?.multiSelect === true && !q.input
  // What « Suivant > » sends: the option picked — the recommended one from the start, as a setup's « Standard » —,
  // the boxes ticked when several go together, or your own words over them.
  const [picked, setPicked] = useState<string[]>([])
  const [own, setOwn] = useState('')
  const [more, setMore] = useState(false)
  useEffect(() => {
    if (!q) return
    const rec = q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label))
    setPicked(q.input ? [] : multi ? rec : rec.length ? rec.slice(0, 1) : q.options[0] ? [optionLabel(q.options[0].label)] : [])
    setOwn(answers[i] ?? '')
    setMore(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask?.qid, i, look])
  const draft = own.trim() || picked.join(' · ')
  const answer = (r: string): void => {
    if (!ask || !r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) return setI(next)
    void window.atelier.replyAsk(folder, ask.qid, formatReply(ask.questions, all))
    onSent(ask.qid)
  }
  const looked = look === null ? null : sent[look]
  const parts = q ? splitQuestion(q) : null
  const context = parts ? splitContext(parts.context) : null
  const qLead = q?.lead?.trim() || context?.lead || ''
  const qRest = q?.lead?.trim() ? (parts?.context ?? '') : (context?.rest ?? '')

  const creating = chapters.some((c) => c.name === 'Créer' && c.state === 'active')
  const [file, setFile] = useState<string | null>(null)

  // A chapter's points: what was read in the code, answered, still open; ticked as soon as the question naming one is answered.
  const answeredBoxes = new Map(sent.filter((a) => a.box && a.answer).map((a) => [a.box as string, a.answer]))
  // The round's answers given on this screen, not sent yet: their points tick too.
  ask?.questions.forEach((x, k) => {
    const box = (x as AskQuestion & { box?: string }).box
    if (box && answers[k]) answeredBoxes.set(box, readable(answers[k]))
  })
  const boxesOf = (name: string): SketchBox[] =>
    (sketch.boxes ?? [])
      .filter((b) => b.chapter === name)
      .map((b) => (b.state === 'open' && answeredBoxes.has(b.label) ? { ...b, state: 'answered' as const, value: b.value || answeredBoxes.get(b.label)! } : b))
  const filled = (name: string): string | undefined => {
    const b = boxesOf(name)
    return b.length ? `${b.filter((x) => x.state === 'read' || x.state === 'answered').length}/${b.length}` : undefined
  }

  const finishing = done && !q && look === null && page === 'chapters'
  const steps = journey(
    finishing ? 'end' : page,
    (chapters.length ? chapters : EVERY.map((n) => ({ name: n, state: 'pending' as const, note: '' }))).map((c) => ({
      name: c.name,
      state: c.state === 'done' ? ('fait' as const) : c.state === 'active' ? ('actif' as const) : ('avenir' as const),
      sub: c.state === 'active' ? filled(c.name) : undefined,
    })),
  )

  // « < Précédent »: within the interview, the question before, then the answers already sent, read again.
  const back = (): void => {
    if (page === 'understood') return setPage('reading')
    if (page !== 'chapters') return
    if (look !== null) return look > 0 ? setLook(look - 1) : setPage('understood')
    if (q && i > 0) return setI(i - 1)
    if (sent.length) return setLook(sent.length - 1)
    setPage('understood')
  }
  const next = (): void => {
    if (page === 'reading') return setPage('understood')
    if (page === 'understood') return setPage('chapters')
    if (look !== null) return setLook(look + 1 < sent.length ? look + 1 : null)
    if (q && draft) answer(draft)
  }
  const canNext = page === 'reading' ? read : page === 'understood' ? true : look !== null || (q !== null && draft !== '')
  const apply = useApply(project.path, onApplied)
  const [openProject, setOpenProject] = useState(true)

  if (finishing)
    return (
      <Cover
        left={left}
        buttons={
          <>
            <SetupButton disabled>{t('assistant.back')}</SetupButton>
            <SetupButton
              main
              onClick={() => {
                if (openProject) desktopSurface.current?.openProject(project.path)
                onClose()
              }}
            >
              {t('assistant.finish')}
            </SetupButton>
          </>
        }
      >
        <h2 className="text-[17px] leading-snug font-bold text-[var(--bureau-encre-xp)]">{t('assistant.end.title')}</h2>
        <p>{t('setupView.readyTitle', { name: project.name })}</p>
        <ul className="flex flex-col gap-1.5">
          {chapters
            .filter((c) => c.state === 'done')
            .map((c) => (
              <li key={c.name} className="flex items-start gap-2">
                <Og name="tick" size={14} className="mt-[2px]" />
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">{c.name}</span>
                  {c.note && <span className="text-[var(--bureau-encre-douce)]">{c.note}</span>}
                </span>
              </li>
            ))}
        </ul>
        {sketch.todo.length > 0 && (
          <GroupBox title={t('assistant.understood.todo')}>
            <ul className="flex list-disc flex-col gap-0.5 pl-4">
              {sketch.todo.map((x) => (
                <li key={x}>
                  <Inline text={x} />
                </li>
              ))}
            </ul>
          </GroupBox>
        )}
        {(changed > 0 || applied !== null) && <Apply apply={apply} changed={changed} applied={applied} />}
        <label className="mt-auto flex items-center gap-2">
          <Checkbox checked={openProject} onCheckedChange={(v) => setOpenProject(v === true)} />
          {t('assistant.end.open', { name: project.name })}
        </label>
      </Cover>
    )

  const buttons = (
    <>
      <SetupButton disabled={page === 'reading'} onClick={back}>
        {t('assistant.back')}
      </SetupButton>
      <SetupButton main disabled={!canNext} onClick={next} title={page === 'chapters' && !q && look === null ? t('assistant.waitJarvis') : undefined}>
        {t('assistant.next')}
      </SetupButton>
      <SetupButton className="ml-2" onClick={onClose} title={t('assistant.closeWhy')}>
        {t('common.close')}
      </SetupButton>
    </>
  )

  // ── The reading of the folder: the bar, what is read now, the log ──
  if (page === 'reading')
    return (
      <Installer steps={steps} title={t('assistant.step.reading')} sub={t('assistant.reading.sub', { name: project.name })} aside={aside} left={left} buttons={buttons}>
        <div className="flex flex-col gap-3 text-[12px]">
          <span>{read ? t('assistant.reading.done') : t('assistant.reading.now')}</span>
          {read ? <Bar value={1} of={1} /> : <Bar />}
          {!read && (
            <span className="truncate text-[var(--bureau-encre-douce)]" title={helpers || doing}>
              {helpers ? `${t('setupView.helpers')} ${helpers}` : doing || t('setupView.reading')}
            </span>
          )}
          <Log items={s.items} cwd={cwd} />
          {read && <p>{t('assistant.reading.next')}</p>}
          {!alive && !read && <Stopped onResume={onResume} />}
        </div>
      </Installer>
    )

  // ── What Jarvis understood: the product, the parts, what it read, what it doesn't know ──
  if (page === 'understood') {
    const readBoxes = (sketch.boxes ?? []).filter((b) => b.state === 'read')
    const unknown = (sketch.boxes ?? []).filter((b) => b.state === 'open' || b.state === 'todo')
    return (
      <Installer steps={steps} title={t('assistant.step.understood')} sub={t('assistant.understood.sub')} aside={aside} left={left} buttons={buttons}>
        <div className="flex flex-col gap-4 text-[12px]">
          {(sketch.product.name || sketch.product.pitch) && (
            <GroupBox title={t('assistant.understood.product')}>
              <span className="text-[13px] font-semibold">{sketch.product.name || project.name}</span>
              {sketch.product.pitch && <Inline text={sketch.product.pitch} />}
              {sketch.product.audience && (
                <span className="text-[var(--bureau-encre-douce)]">
                  {t('assistant.understood.for')} <Inline text={sketch.product.audience} />
                </span>
              )}
            </GroupBox>
          )}
          {sketch.parts.length > 0 && (
            <GroupBox title={t('assistant.understood.parts')}>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
                {sketch.parts.map((p) => (
                  <div key={p.name} className="flex flex-col gap-1 rounded-[var(--bureau-r-controle)] border border-[var(--bureau-bord-gris)] bg-[image:var(--bureau-encart)] px-2.5 py-2">
                    <span className="flex items-center gap-1.5 font-semibold">
                      {p.stacks.filter(hasLogo).map((st) => (
                        <StackLogo key={st} stack={st} size={14} />
                      ))}
                      {p.name}
                    </span>
                    {p.role && <span className="text-[11.5px] text-[var(--bureau-encre-douce)]">{p.role}</span>}
                    <span className="text-[11px] text-[var(--bureau-encre-pale)]">{p.decided ? p.stacks.join(' · ') : t('assistant.understood.toDecide')}</span>
                  </div>
                ))}
              </div>
            </GroupBox>
          )}
          <GroupBox title={t('assistant.understood.read', { count: readBoxes.length })}>
            {readBoxes.length === 0 ? (
              <span className="text-[var(--bureau-encre-douce)] italic">{t('assistant.understood.nothingRead')}</span>
            ) : (
              readBoxes.map((b) => <Point key={`${b.chapter}:${b.label}`} b={b} />)
            )}
          </GroupBox>
          {unknown.length > 0 && (
            <p className="flex items-start gap-2">
              <Og name="information" size={14} className="mt-[1px]" />
              {t('assistant.understood.asks', { count: unknown.length })}
            </p>
          )}
          <p className="text-[var(--bureau-encre-douce)]">{t('assistant.understood.wrong')}</p>
        </div>
      </Installer>
    )
  }

  // ── The interview: a question a page, Jarvis's writing between two ──
  const chapter = active?.name ?? chapters.findLast((c) => c.state === 'done')?.name ?? ''
  const points = chapter ? boxesOf(chapter) : []
  const sub = looked
    ? t('assistant.sentKicker')
    : q && ask && ask.questions.length > 1
      ? `${purposeOf(chapter)} ${t('assistant.questionOf', { n: i + 1, total: ask.questions.length })}`
      : purposeOf(chapter) || undefined
  return (
    <Installer steps={steps} title={chapter || t('assistant.step.chapters')} sub={sub} aside={aside} left={left} buttons={buttons}>
      <div
        className="flex max-w-[620px] flex-col gap-4 text-[12px]"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && canNext) {
            e.preventDefault()
            next()
          }
        }}
      >
        {looked ? (
          <>
            <span className="text-[13px] font-semibold">
              <Inline text={looked.question} />
            </span>
            <GroupBox title={t('assistant.yourAnswer')}>
              {(readable(looked.answer) || '—').split(' · ').map((part, k) => (
                <span key={k}>
                  <Inline text={part} />
                </span>
              ))}
            </GroupBox>
            <p className="text-[var(--bureau-encre-douce)]">{t('assistant.sentHow')}</p>
          </>
        ) : q && parts ? (
          <div key={`${ask?.qid}:${i}`} className="anim-arrive flex flex-col gap-3">
            <span className="text-[13px] leading-snug font-semibold">
              <Inline text={parts.question} />
            </span>
            {qLead && (
              <span className="leading-relaxed text-[var(--bureau-encre-douce)]">
                <Inline text={qLead} />
              </span>
            )}
            {qRest && (
              <div className="flex flex-col gap-2">
                <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="flex items-center gap-1.5 self-start text-[var(--bureau-lien)] hover:underline">
                  <span className="bureau-plus">{more ? '−' : '+'}</span>
                  {more ? t('round.lessDetail') : t('round.moreDetail')}
                </button>
                {more && <Prose text={qRest} className="text-[12px]" />}
              </div>
            )}
            {/* A piece of information asked (a link): its field first, the way in; the options after, the ways out. */}
            {q.input && <OwnField label={q.input.placeholder ?? t('round.own')} value={own} onChange={setOwn} autoFocus />}
            {q.options.length > 0 && (
              // One answer: shadcn's radio group (its arrows move through it); several: its checkboxes.
              <RadioGroup
                value={multi || own.trim() ? '' : (picked[0] ?? '')}
                onValueChange={(name) => {
                  setOwn('')
                  setPicked([name])
                }}
                className="flex flex-col gap-2 pl-1"
              >
                {q.options.map((o, k) => {
                  const name = optionLabel(o.label)
                  const on = !own.trim() && picked.includes(name)
                  const { why, cost } = o.cost ? { why: o.why ?? o.description ?? '', cost: o.cost } : splitCost(o.why ?? o.description ?? '')
                  return (
                    <label key={o.label} className="flex cursor-pointer items-start gap-2">
                      {multi ? (
                        <Checkbox
                          className="mt-[2px]"
                          checked={on}
                          autoFocus={!q.input && k === 0}
                          onCheckedChange={() => {
                            setOwn('')
                            setPicked((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))
                          }}
                        />
                      ) : (
                        <RadioGroupItem value={name} className="mt-[2px]" autoFocus={!q.input && k === 0} />
                      )}
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className={cn('flex flex-wrap items-center gap-x-1.5', on && 'font-semibold')}>
                          {(o.stacks ?? []).filter(hasLogo).map((st) => (
                            <StackLogo key={st} stack={st} size={13} />
                          ))}
                          <Inline text={name} />
                          {o.recommended && <span className="font-normal text-[var(--bureau-encre-douce)]">({t('assistant.recommended')})</span>}
                        </span>
                        {why && (
                          <span className="text-[11.5px] leading-relaxed text-[var(--bureau-encre-douce)]">
                            <Inline text={why} />
                          </span>
                        )}
                        {cost && (
                          <span className="text-[11.5px] leading-relaxed text-[var(--bureau-encre-douce)]">
                            <span className="text-etat-attention-texte">{t('questionDialog.cost')}</span> <Inline text={cost} />
                          </span>
                        )}
                      </span>
                    </label>
                  )
                })}
              </RadioGroup>
            )}
            {!q.input && <OwnField label={q.options.length ? t('assistant.own') : t('round.own')} value={own} onChange={setOwn} autoFocus={q.options.length === 0} />}
            <button type="button" onClick={() => answer(skippedAnswer(q))} className="flex items-center gap-1.5 self-start text-[var(--bureau-lien)] hover:underline">
              <Og name="information" size={14} />
              {t('assistant.skip')}
            </button>
          </div>
        ) : creating ? (
          <div className="flex flex-col gap-2">
            {(() => {
              const laid = sketch.tree.filter((l) => l.state === 'done').length
              const counted = sketch.tree.some((l) => l.state !== 'planned')
              return (
                <>
                  <span>{counted ? t('assistant.create.count', { laid, total: sketch.tree.length }) : t('setupView.skeleton.title')}</span>
                  <Bar value={counted ? laid : undefined} of={counted ? sketch.tree.length : undefined} />
                  <span className="truncate text-[var(--bureau-encre-douce)]">{s.busy ? doing : ''}</span>
                </>
              )
            })()}
            <div className="flex items-start gap-3">
              <div className="bureau-liste h-[300px] w-[300px] shrink-0 overflow-hidden">
                <SetupExplorer project={project.path} s={sketch} open={file} onOpen={setFile} />
              </div>
              {file && (
                <div className="bureau-liste flex h-[300px] min-w-0 flex-1 flex-col overflow-hidden">
                  <div className="bureau-outils flex h-6 shrink-0 items-center gap-2 px-2">
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px]">{file}</span>
                    <button type="button" className="bureau-ctl grid size-5 place-items-center text-[11px]" onClick={() => setFile(null)} aria-label={t('common.close')}>
                      ✕
                    </button>
                  </div>
                  <FileReader cwd={cwd} path={file} />
                </div>
              )}
            </div>
          </div>
        ) : (
          // Between two questions: Jarvis writes the chapter's piece, as a setup copies its files.
          <div className="flex flex-col gap-2">
            <span>{working ? t('assistant.writing', { name: chapter || project.name }) : first ? <Inline text={first} /> : t('assistant.yourTurn')}</span>
            {alive ? working && <Bar /> : <Stopped onResume={onResume} />}
            {working && (
              <span className="truncate text-[var(--bureau-encre-douce)]" title={helpers || doing}>
                {helpers ? `${t('setupView.helpers')} ${helpers}` : doing || t('chatView.working')}
              </span>
            )}
            <Log items={s.items} cwd={cwd} />
          </div>
        )}

        {/* The chapter's points: what the question fills among what is known, as a setup lists its components. */}
        {!looked && !creating && points.length > 0 && (
          <GroupBox title={t('assistant.points', { name: chapter, count: points.filter((b) => b.state === 'read' || b.state === 'answered').length, total: points.length })}>
            {points.map((b) => (
              <Point key={b.label} b={b} current={q !== null && (q as AskQuestion & { box?: string }).box === b.label} />
            ))}
          </GroupBox>
        )}
      </div>
    </Installer>
  )
}

/** A chapter's point: ticked with what was read or answered and where from; open, grey; the question's own, in bold. */
function Point({ b, current = false }: { b: SketchBox; current?: boolean }): React.JSX.Element {
  const known = b.state === 'read' || b.state === 'answered'
  return (
    <div className="flex items-start gap-2">
      {known ? (
        <Og name="tick" size={12} className="mt-[2px]" />
      ) : current ? (
        <span className="mt-[1px] w-3 shrink-0 text-center text-[10px] text-[var(--bureau-encre-xp)]">▶</span>
      ) : (
        <span className="mx-[3px] mt-[5px] size-[6px] shrink-0 rounded-full bg-[var(--bureau-bord-gris-bleu)]" />
      )}
      <span className="flex min-w-0 flex-col">
        <span className={cn(current && 'font-semibold', !known && !current && 'text-[var(--bureau-encre-douce)]')}>
          {b.label}
          {b.state === 'todo' && <span className="ml-1.5 text-etat-attention-texte">{t('setupView.phase.todo')}</span>}
          {current && <span className="ml-1.5 font-normal text-[var(--bureau-encre-douce)]">{t('assistant.thisQuestion')}</span>}
        </span>
        {known && b.value && (
          <span className="text-[var(--bureau-encre-douce)]">
            <Inline text={readable(b.value)} />
            <span className="text-[var(--bureau-encre-pale)]"> — {b.state === 'read' ? (b.from ? t('setupView.phase.read', { from: b.from }) : t('setupView.phase.readCode')) : t('setupView.phase.answered')}</span>
          </span>
        )}
      </span>
    </div>
  )
}

function OwnField({ label, value, onChange, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoFocus?: boolean }): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[var(--bureau-encre-douce)]">{label}</span>
      <Input value={value} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} className="h-[23px] max-w-[460px] px-2 text-[12px]" />
    </label>
  )
}

function Stopped({ onResume }: { onResume: () => void }): React.JSX.Element {
  return (
    <span className="flex items-center gap-3">
      <span className="text-[var(--bureau-encre-douce)]">{t('setupView.stopped')}</span>
      <SetupButton className="min-w-0" onClick={onResume}>
        {t('setupView.resume')}
      </SetupButton>
    </span>
  )
}

/** The finish page's one thing to do: applying what the setup changed — a pull request, or a new GitHub repository. */
function Apply({ apply: a, changed, applied }: { apply: ReturnType<typeof useApply>; changed: number; applied: string | null }): React.JSX.Element {
  if (applied !== null && changed === 0)
    return (
      <p className="flex items-center gap-2">
        <Og name="tick-circle" size={16} />
        <span className="flex-1">{applied ? t('setupView.applied') : t('setupView.appliedLocal')}</span>
        {applied && (
          <SetupButton className="min-w-0" onClick={() => window.open(applied, '_blank')}>
            {t('setupView.openPr')}
          </SetupButton>
        )}
      </p>
    )
  return (
    <GroupBox title={t('assistant.applyTitle')}>
      {a.step === 'confirm' && a.preview && !a.preview.remote && a.owners.length > 0 ? (
        <>
          <span>{t('setupView.publishTitle')}</span>
          <RadioGroup value={a.owner} onValueChange={a.setOwner} className="flex flex-wrap items-center gap-3">
            <span className="text-[var(--bureau-encre-douce)]">{t('setupView.publishOwner')}</span>
            {a.owners.map((o) => (
              <label key={o} className="flex items-center gap-1.5">
                <RadioGroupItem value={o} />
                <span className="font-mono text-[12px]">{o}</span>
              </label>
            ))}
          </RadioGroup>
          <span className="font-mono text-[12px] text-[var(--bureau-encre-douce)]">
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
            <SetupButton className="min-w-0" onClick={a.apply}>
              {t('setupView.localOnly')}
            </SetupButton>
            <SetupButton main className="min-w-0" disabled={!a.owner} onClick={a.publish}>
              {t('setupView.publish')}
            </SetupButton>
          </RadioGroup>
        </>
      ) : a.step === 'confirm' && a.preview ? (
        <>
          <span>{a.preview.dirty ? t('setupView.applyDirty') : t('setupView.applyConfirm', { count: a.preview.commits, folders: a.preview.folders.join(', '), base: a.preview.base })}</span>
          <span className="flex justify-end gap-2">
            <SetupButton onClick={() => a.setStep('idle')}>{t('common.cancel')}</SetupButton>
            {!a.preview.dirty && (
              <SetupButton main className="min-w-0" onClick={a.apply}>
                {t('setupView.apply')}
              </SetupButton>
            )}
          </span>
        </>
      ) : (
        <>
          <span className={cn(a.failure && 'text-etat-danger-texte')}>
            {a.step === 'applying' ? (a.preview && !a.preview.remote ? t('setupView.publishing') : t('setupView.applying')) : a.failure || t('setupView.changedCount', { count: changed })}
          </span>
          {a.step === 'applying' ? (
            <Bar />
          ) : (
            <span className="flex justify-end">
              <SetupButton main className="min-w-0" onClick={a.confirm}>
                {t('setupView.applyChanges')}
              </SetupButton>
            </span>
          )}
        </>
      )}
    </GroupBox>
  )
}
