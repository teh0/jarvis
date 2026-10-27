import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project, RepoLink } from '../../shared/types'
import { plainText, shortDate } from '../../shared/format'
import { t } from '../../shared/i18n'
import { GROUPS, groupOf, nowOf, type Group, type Mission } from './lib/missions'
import { RelativeTime } from '@/components/design/misc'
import { StateIcon, type StateName } from '@/components/design/state'
import { EmptyState } from '@/components/bureau/pane'
import { ProgressStrip } from '@/components/bureau/missionHeader'
import { notifyIconChanged, useProjectIcon } from '@/components/design/projectIcon'
import { Book, Brain, Copy, FolderOpen, GitBranch, ImageIcon, InfoIcon, KeyRound, LogoFigma, Chat, MoreHorizontal, Plug, Plus, Rocket, RotateCcw, Search, SquareArrowOutUpRight, Task, Trash2, type LucideIcon } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PROJECT_TOOLS, desktopSurface, type ProjectEntry, type ProjectTool } from '@/components/bureau/windows'
import { WindowColumn } from '@/components/bureau/column'
import { IdentityBand } from '@/components/bureau/identityRow'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { DiscussionsArt, FigmaArt, FoundationArt, McpArt, MemoryArt, MissionsArt, OverviewArt, SecretsArt, type Illustration } from '@/components/design/illustrations'
import { ProjectOverview } from './ProjectOverview'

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
      {entry === 'overview' ? (
        <ProjectOverview project={project} missions={missions} onOpen={onOpen} onStart={onStart} onDevice={() => desktopSurface.current?.showDevice('')} onEntry={onEntry} />
      ) : entry === 'missions' ? (
        <MissionsPane missions={missions} projectName={project.name} onOpen={onOpen} onStart={onStart} />
      ) : entry === 'discussions' ? (
        <DiscussionsPane project={project.path} missions={missions} onOpen={onOpen} onStart={onStart} />
      ) : (
        renderTool(entry)
      )}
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
        className="h-10 py-0"
        right={
          <>
            {waiting && <span className="shrink-0 text-small font-medium text-state-attention-text">{t('mission.state.waiting')}</span>}
            {menu}
          </>
        }
      >
        {/* Its facts in one line of mono grey, each with its icon, as the mission's head (2026-10-22). */}
        <span className="flex min-w-0 items-center gap-4 overflow-hidden font-mono text-small whitespace-nowrap text-[var(--bureau-ink-muted)]">
          {facts.filter((f): f is ProjectFact => !!f).map((f) => (
            <span key={f.text} title={f.text} className={cn('flex min-w-0 items-center gap-1.5', !f.mono && 'font-sans')}>
              <f.icon className="size-3.5 shrink-0" />
              <span className="truncate">{f.text}</span>
            </span>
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
/** The same places, illustrated (illustrations.tsx): the project's column is a place, it wears the drawn ones. */
const TOOL_ART: Record<ProjectTool, Illustration> = { foundation: FoundationArt, memory: MemoryArt, figma: FigmaArt, secrets: SecretsArt, mcp: McpArt }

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
        {
          entries: [
            { id: 'overview', name: t('appSidebar.overview'), art: OverviewArt },
            { id: 'missions', name: t('appSidebar.missions'), count: open, art: MissionsArt },
            { id: 'discussions', name: t('appSidebar.discussions'), art: DiscussionsArt },
          ],
        },
        { entries: PROJECT_TOOLS.map((k) => ({ id: k, name: t(`appSidebar.${k}`), icon: TOOL_ICON[k], art: TOOL_ART[k] })) },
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
  if (!missions) return null
  if (missions.length === 0)
    return (
      <EmptyState icon={Rocket} action={<NewMissionButton onClick={onStart} />}>
        {t('projectWindow.empty')}
      </EmptyState>
    )
  const q = query.trim().toLowerCase()
  // What asks of you first, then what moves, what is talked, what rests, what is done; the newest first in each.
  const list = missions
    .filter((m) => !q || m.title.toLowerCase().includes(q))
    .sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || b.updated_at.localeCompare(a.updated_at))
  // As on 2026-10-22: a bar of 40 px with the count, then the missions as a grid of cards, and a dotted card to start one.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--bureau-filet)] px-4">
        <span className="text-body font-semibold text-[var(--strong-foreground)]">{t('appSidebar.missions')}</span>
        <span className="font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{missions.length}</span>
        <span className="flex-1" />
        <label className="relative flex h-7 w-56 items-center">
          <Search className="pointer-events-none absolute left-2.5 size-3.5 text-[var(--bureau-ink-muted)]" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('projectWindow.search')} aria-label={t('projectWindow.search')} className="h-7 pl-8 text-small" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
          {list.map((m) => (
            <MissionCard key={m.id} mission={m} group={groupOf(m)} projectName={projectName} onOpen={() => onOpen(m.session)} />
          ))}
          <button
            type="button"
            onClick={onStart}
            className="flex min-h-[220px] items-center justify-center gap-2 rounded-card border border-[var(--bureau-filet)] bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] bg-[length:6px_6px] text-body text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:border-[var(--bureau-filet-fort)] hover:text-[var(--strong-foreground)]"
          >
            <Plus className="size-3.5" />
            {t('missions.start')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Each group's state in cells and its word on a card, lower case as on 2026-10-22. */
const GROUP_STATE: Record<Group, { state: StateName; word: Parameters<typeof t>[0] }> = {
  waiting: { state: 'waitingOnYou', word: 'mission.state.waiting' },
  working: { state: 'inProgress', word: 'mission.state.running' },
  discussion: { state: 'pending', word: 'mission.state.discussion' },
  paused: { state: 'stopped', word: 'mission.state.paused' },
  done: { state: 'done', word: 'mission.state.done' },
}

/**
 * One mission as a card of the grid (2026-10-22): « Mission 3 » in mono and its state in cells at the top, its title at
 * 600, what it is for or what it does now in three grey lines, its tickets in cells and its age in mono at the foot.
 * The one that waits on you has the amber rule.
 */
function MissionCard({ mission: m, group, projectName, onOpen }: { mission: Mission; group: Group; projectName: string; onOpen: () => void }): React.JSX.Element {
  const waiting = group === 'waiting'
  const { state, word } = GROUP_STATE[group]
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex min-h-[220px] min-w-0 flex-col rounded-card border bg-[var(--bureau-fenetre)] p-4 text-left outline-none transition-colors duration-120 focus-visible:border-[var(--bureau-filet-focus)]',
        waiting ? 'border-[var(--bureau-ambre-bord)]' : 'border-[var(--bureau-filet)] hover:border-[var(--bureau-filet-fort)]',
      )}
    >
      <span className="flex items-center gap-2 font-mono text-small text-[var(--bureau-ink-muted)]">
        {t('missions.card', { n: m.number ?? '' })}
        <span className="flex-1" />
        <span className={cn('flex items-center gap-1.5 font-sans font-medium', waiting && 'text-state-attention-text')}>
          <StateIcon state={state} size={12} muted={!waiting && group !== 'working'} />
          {t(word).toLowerCase()}
        </span>
      </span>
      <span className="mt-8 line-clamp-2 text-[17px] leading-6 font-semibold text-[var(--strong-foreground)]">{m.title || t('mission.untitled')}</span>
      <span className="mt-1.5 line-clamp-3 text-body text-[var(--bureau-ink-muted)]">{plainText(nowOf(m, group, projectName))}</span>
      <span className="mt-auto flex min-w-0 items-center gap-3 pt-4">
        {m.tickets.length > 0 && <ProgressStrip tickets={m.tickets} />}
        <span className="flex-1" />
        <RelativeTime date={m.updated_at} className="shrink-0 font-mono text-small text-[var(--bureau-ink-muted)]" />
      </span>
    </button>
  )
}

/**
 * The project's discussions (Theo, 2026-10-26: « pouvoir lancer une conversation pour un projet spécifique en plus de
 * la mission […] une demande spontanée, mais il faut pouvoir retrouver l'historique depuis le projet »): a bar of
 * 40 px — « Discussions », their count, « Nouvelle discussion » —, then one row each, the newest first: its title (Claude
 * Code's, or its first words), what it does now (at work in blue, a question for you in amber) and when it last moved.
 * A discussion that became a mission is in Missions, never here too. A click opens its window.
 */
function DiscussionsPane({ project, missions, onOpen, onStart }: { project: string; missions: Mission[] | null; onOpen: (session: string) => void; onStart: () => void }): React.JSX.Element | null {
  const [all, setAll] = useState<Awaited<ReturnType<typeof window.atelier.discussions>> | null>(null)
  useEffect(() => {
    const read = (): void => void window.atelier.discussions().then(setAll).catch(() => undefined)
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [])
  if (!all || !missions) return null
  const ofMission = new Set(missions.map((m) => m.session))
  const list = all.filter((d) => d.project === project && !ofMission.has(d.session)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  const start = (
    <Button variant="outline" size="xs" onClick={onStart}>
      <Chat />
      {t('missions.newDiscussion')}
    </Button>
  )
  if (list.length === 0)
    return (
      <EmptyState icon={Chat} action={start}>
        {t('missions.noDiscussion')}
      </EmptyState>
    )
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--bureau-filet)] px-4" title={t('projectWindow.lead.discussions')}>
        <span className="text-body font-semibold text-[var(--strong-foreground)]">{t('appSidebar.discussions')}</span>
        <span className="font-mono text-small text-[var(--bureau-ink-muted)] tabular-nums">{list.length}</span>
        <span className="flex-1" />
        {start}
      </div>
      <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto py-1">
        {list.map((d) => (
          <li key={d.session}>
            <button type="button" onClick={() => onOpen(d.session)} className="bureau-rang flex h-11 w-full min-w-0 items-center gap-3 px-4 text-left">
              <Chat className="size-4 shrink-0 text-[var(--bureau-ink-muted)]" />
              <span className="min-w-0 flex-1 truncate text-body text-[var(--strong-foreground)]">{d.title || t('missions.untitled')}</span>
              {d.state === 'working' && <span className="shrink-0 text-small font-medium text-state-active-text">{t('mission.state.running').toLowerCase()}</span>}
              {d.state === 'asks' && <span className="shrink-0 text-small font-medium text-state-attention-text">{t('mission.state.waiting').toLowerCase()}</span>}
              <RelativeTime date={d.updated_at} className="w-14 shrink-0 text-right font-mono text-small text-[var(--bureau-ink-muted)]" />
            </button>
          </li>
        ))}
      </ul>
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

