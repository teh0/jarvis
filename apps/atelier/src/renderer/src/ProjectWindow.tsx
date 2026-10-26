import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project, RepoLink } from '../../shared/types'
import { plainText, shortDate } from '../../shared/format'
import { t } from '../../shared/i18n'
import { GROUPS, groupOf, nowOf, type Group, type Mission } from './lib/missions'
import { Dot } from './ChatThread'
import { PaneTitle } from './MissionDashboard'
import { RelativeTime } from '@/components/design/misc'
import { CountCap, EmptyState, PaneHead } from '@/components/bureau/pane'
import { Chip, ProgressStrip } from '@/components/bureau/missionHeader'
import { notifyIconChanged, useProjectIcon } from '@/components/design/projectIcon'
import { Book, Brain, ChevronRight, Copy, FolderOpen, GitBranch, ImageIcon, InfoIcon, KeyRound, LogoFigma, MoreHorizontal, Plug, Rocket, RotateCcw, Search, SquareArrowOutUpRight, Task, Trash2, type LucideIcon } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PROJECT_TOOLS, type ProjectEntry, type ProjectTool } from '@/components/bureau/windows'
import { WindowColumn } from '@/components/bureau/column'
import { IdentityBand } from '@/components/bureau/identityRow'
import { ProjectSquare } from '@/components/bureau/projectSquare'

/**
 * A project's window (langage.md, « Jarvis OS », slice 3 of the redesign, decided with Theo on 2026-10-25): one
 * window per project, as the Mac's Settings or a Finder window. Its header band says the project — the identity row
 * every window shares (identityRow.tsx): its square at 20 px, its name, the facts in mono grey under them (base
 * branch, how many missions, the issues GitHub counts) and, once, « T'attend » in amber when one of its missions
 * waits on you. A column at the left, a word and its icon each: « Missions » with its count,
 * then the project's tools — foundation, memory, Figma, secrets, MCP —, each a pane at the right. The missions pane
 * is one list, a row per mission grouped by what it asks of you; a click opens the mission's window.
 */
export default function ProjectWindow({
  project,
  link,
  entry,
  onEntry,
  onOpen,
  onStart,
  renderTool,
  onRemove,
}: {
  project: Project
  /** what GitHub says of its repo, when known */
  link?: RepoLink
  entry: ProjectEntry
  onEntry: (entry: ProjectEntry) => void
  onOpen: (session: string) => void
  onStart: () => void
  /** one of the project's tools, drawn in the content pane (ProjectPage) */
  renderTool: (tool: ProjectTool) => React.ReactNode
  /** « Retirer de Jarvis » */
  onRemove: () => void
}): React.JSX.Element {
  const [missions, setMissions] = useState<Mission[] | null>(null)
  useEffect(() => {
    setMissions(null)
    const read = (): void => void window.atelier.mission.list(project.path).then(setMissions).catch(() => undefined)
    read()
    const timer = setInterval(read, 2000)
    return () => clearInterval(timer)
  }, [project.path])
  const open = (missions ?? []).filter((m) => m.status !== 'done').length
  const waiting = (missions ?? []).some((m) => groupOf(m) === 'waiting')
  // When it last shipped, by its release agent's records: a fact, when there is one.
  const [shippedAt, setShippedAt] = useState<string | null>(null)
  useEffect(() => {
    setShippedAt(null)
    if (typeof window.atelier.mission.lastShipment !== 'function') return
    const read = (): void => void window.atelier.mission.lastShipment(project.path).then(setShippedAt).catch(() => undefined)
    read()
    const timer = setInterval(read, 15_000)
    return () => clearInterval(timer)
  }, [project.path])

  // The project's image: a file you pick, or drop onto the icon.
  const icon = useProjectIcon(project.path)
  const fileInput = useRef<HTMLInputElement>(null)
  const [iconRejection, setIconRejection] = useState('')
  const uploadIcon = async (f: File | undefined): Promise<void> => {
    if (!f) return
    const r = await window.atelier.setProjectIcon(project.path, new Uint8Array(await f.arrayBuffer()), f.type)
    setIconRejection(r.ok ? '' : r.reason)
    if (r.ok) notifyIconChanged(project.path)
  }
  const removeIcon = async (): Promise<void> => {
    await window.atelier.removeProjectIcon(project.path)
    setIconRejection('')
    notifyIconChanged(project.path)
  }

  return (
    <ProjectFrame
      project={project.path}
      name={project.name}
      square={
        <>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void uploadIcon(e.dataTransfer.files[0])
            }}
            title={t('projectPage.chooseImage')}
            className="flex shrink-0 rounded-[var(--bureau-r-icone)] outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ProjectSquare project={project.path} name={project.name} size={20} />
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void uploadIcon(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </>
      }
      facts={[
        project.git.branch && { icon: GitBranch, text: project.git.branch, mono: true },
        missions && { icon: Task, text: t('projectWindow.count', { count: open }) },
        link?.openIssues != null && { icon: InfoIcon, text: t('projects.issues', { count: link.openIssues }) },
        shippedAt !== null && { icon: Rocket, text: t('projectWindow.lastShipment', { date: shortDate(shippedAt) }) },
      ]}
      note={iconRejection}
      waiting={waiting}
      entry={entry}
      onEntry={onEntry}
      open={open}
      menu={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" className="text-[var(--bureau-ink-muted)]" aria-label={t('projectPage.actions')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 text-[12px]">
            <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
              <ImageIcon />
              {t('projectPage.chooseImage')}
            </DropdownMenuItem>
            {icon?.source === 'image' && (
              <DropdownMenuItem onSelect={() => void removeIcon()}>
                <RotateCcw />
                {t('projectPage.repoIcon')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(project.path)}>
              <FolderOpen />
              {t('projectPage.reveal')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.open(`https://github.com/${project.slug}`)}>
              <SquareArrowOutUpRight />
              {t('projectPage.openGitHub')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(project.path)}>
              <Copy />
              {t('projectPage.copyPath')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onRemove}>
              <Trash2 />
              {t('projectPage.remove')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      {entry === 'missions' ? <MissionsPane missions={missions} projectName={project.name} onOpen={onOpen} onStart={onStart} /> : renderTool(entry)}
    </ProjectFrame>
  )
}

/**
 * The window's frame, with nothing live behind it (the System page draws it on a sample): the header band on the
 * header surface — the identity row (the square, the name in the strong ink), the state word at the right said once,
 * the facts in mono grey under them —, then the column and the content pane.
 */
type ProjectFact = { icon: LucideIcon; text: string; mono?: boolean }

export function ProjectFrame({
  project,
  square,
  name,
  facts,
  note = '',
  waiting,
  entry,
  onEntry,
  open,
  menu,
  children,
}: {
  /** the project's path, for its square */
  project: string
  /** the square drawn otherwise: the window's one takes an image */
  square?: React.ReactNode
  name: string
  /** its properties, each a chip with its icon */
  facts: (ProjectFact | false | null | undefined | 0 | '')[]
  /** a line in red under the facts: an image refused */
  note?: string
  /** a mission of the project waits on you: the one amber word */
  waiting: boolean
  entry: ProjectEntry
  onEntry: (entry: ProjectEntry) => void
  /** how many missions are not done: the count beside « Missions » */
  open: number
  /** the project's gestures, at the right of the name */
  menu?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col text-[var(--bureau-ink)]">
      <IdentityBand
        project={project}
        name={name}
        square={square}
        right={
          <>
            {waiting && <span className="shrink-0 text-small font-medium text-state-attention-text">{t('mission.state.waiting')}</span>}
            {menu}
          </>
        }
      >
        {/* Its properties in chips (Linear's project page), never one grey line of mono. */}
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          {facts.filter((f): f is ProjectFact => !!f).map((f) => (
            <Chip key={f.text} icon={f.icon} mono={f.mono} title={f.text}>
              {f.text}
            </Chip>
          ))}
        </span>
        {note !== '' && <span className="text-small text-state-danger-text">{note}</span>}
      </IdentityBand>
      <div className="flex min-h-0 flex-1">
        <ProjectColumn entry={entry} onEntry={onEntry} open={open} />
        {/* A page has a measure: on a wide screen its actions stay near its title, not 1 800 px away. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="flex min-h-full w-full max-w-[1200px] flex-col">{children}</div>
        </div>
      </div>
    </div>
  )
}

/** The icon of each entry of the project's column, 16 px before the word. */
const TOOL_ICON: Record<ProjectTool, LucideIcon> = { foundation: Book, memory: Brain, figma: LogoFigma, secrets: KeyRound, mcp: Plug }

/**
 * The column (Things, Linear): a word and its icon, « Missions » with its count then, after a blank, the project's
 * tools — the window column every window shares (components/bureau/column.tsx).
 */
export function ProjectColumn({ entry, onEntry, open }: { entry: ProjectEntry; onEntry: (entry: ProjectEntry) => void; open: number }): React.JSX.Element {
  return (
    <WindowColumn
      label={t('projectWindow.column')}
      entry={entry}
      onEntry={onEntry}
      groups={[
        { entries: [{ id: 'missions', name: t('appSidebar.missions'), count: open, icon: Task }] },
        { entries: PROJECT_TOOLS.map((k) => ({ id: k, name: t(`appSidebar.${k}`), icon: TOOL_ICON[k] })) },
      ]}
    />
  )
}

/**
 * The missions pane: a toolbar — the search on a 36 px well with its glass, « Nouvelle mission » the one filled
 * button with its rocket —, then one list, a row per mission, grouped by what it asks of you in the order the window
 * reads them: what waits on you (the amber ground, once), what is at work, what is talked, what rests, what is done
 * (folded, its count on a cap). Without any: a composition in the middle of the pane, the rocket, a sentence, the button.
 */
export function MissionsPane({
  missions,
  projectName,
  onOpen,
  onStart,
}: {
  /** null while they are read */
  missions: Mission[] | null
  projectName: string
  onOpen: (session: string) => void
  onStart: () => void
}): React.JSX.Element | null {
  const [query, setQuery] = useState('')
  const [doneOpen, setDoneOpen] = useState(false)
  if (!missions) return null
  if (missions.length === 0)
    return (
      <EmptyState icon={Rocket} action={<NewMissionButton onClick={onStart} />}>
        {t('projectWindow.empty')}
      </EmptyState>
    )
  const q = query.trim().toLowerCase()
  const list = missions.filter((m) => !q || m.title.toLowerCase().includes(q))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PaneHead icon={Task} title={t('appSidebar.missions')} lead={t('projectWindow.lead.missions')} right={<NewMissionButton onClick={onStart} />} />
      <div className="flex shrink-0 items-center gap-3 px-8 pb-3">
        <label className="relative flex h-9 w-full max-w-[360px] items-center">
          <Search className="pointer-events-none absolute left-3 size-4 text-[var(--bureau-ink-muted)]" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('projectWindow.search')} aria-label={t('projectWindow.search')} className="h-9 pl-9" />
        </label>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-2">
        {GROUPS.map((g) => {
          const here = list.filter((m) => groupOf(m) === g)
          if (here.length === 0) return null
          const folded = g === 'done' && !doneOpen
          return (
            <section key={g} className="flex flex-col pb-3" data-group={g}>
              {g === 'done' ? (
                <button type="button" onClick={() => setDoneOpen((o) => !o)} className="flex h-9 shrink-0 items-center gap-2 px-3 text-left text-body font-medium text-[var(--bureau-ink-strong)] transition-colors duration-120 hover:text-[var(--bureau-ink)]">
                  <ChevronRight className={cn('size-3.5 shrink-0 text-[var(--bureau-ink-muted)] transition-transform duration-120', doneOpen && 'rotate-90')} />
                  <span>{t(`missions.group.${g}`)}</span>
                  <CountCap count={here.length} />
                </button>
              ) : (
                <PaneTitle count={here.length} className="px-3">{t(`missions.group.${g}`)}</PaneTitle>
              )}
              {!folded && here.map((m) => <MissionRow key={m.id} mission={m} group={g} projectName={projectName} onOpen={() => onOpen(m.session)} />)}
            </section>
          )
        })}
      </div>
    </div>
  )
}

/** « Nouvelle mission », the pane's one filled button, with its rocket. */
function NewMissionButton({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <Button onClick={onClick}>
      <Rocket />
      {t('missions.start')}
    </Button>
  )
}

/**
 * One mission, one row of 44 px on two lines: its state dot, its title at 500 in the strong ink, under it in grey
 * what it does right now; at the right the strip of its tickets (a segment each in its state's colour, then
 * `n/m livrés`) and its age in mono. No rule between rows; the one that waits on you is on the amber ground.
 */
function MissionRow({ mission: m, group, projectName, onOpen }: { mission: Mission; group: Group; projectName: string; onOpen: () => void }): React.JSX.Element {
  const waiting = group === 'waiting'
  const dot = waiting ? 'attention' : group === 'working' ? 'active' : group === 'done' ? 'success' : group === 'paused' ? 'neutral' : 'todo'
  return (
    <button
      type="button"
      onClick={onOpen}
      data-ton={waiting ? 'attention' : undefined}
      className="bureau-rang flex h-11 w-full min-w-0 items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 text-left outline-none focus-visible:bg-[var(--bureau-survol)]"
    >
      <Dot state={dot} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-[var(--strong-foreground)]">{m.title || t('mission.untitled')}</span>
        <span className="truncate text-small text-[var(--bureau-ink-muted)]">{plainText(nowOf(m, group, projectName))}</span>
      </span>
      <ProgressStrip tickets={m.tickets} />
      <RelativeTime date={m.updated_at} className="w-14 text-right font-mono text-caption text-[var(--bureau-ink-muted)]" />
    </button>
  )
}
