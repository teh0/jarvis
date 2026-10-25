import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project, RepoLink } from '../../shared/types'
import { plainText } from '../../shared/format'
import { t } from '../../shared/i18n'
import { GROUPS, groupOf, nowOf, shippedOf, type Group, type Mission } from './lib/missions'
import { Dot } from './ChatThread'
import { PaneTitle } from './MissionDashboard'
import { Facts, RelativeTime } from '@/components/design/misc'
import { ProjectIcon, notifyIconChanged, useProjectIcon } from '@/components/design/projectIcon'
import { ChevronRight, Copy, FolderOpen, ImageIcon, MoreHorizontal, RotateCcw, SquareArrowOutUpRight, Trash2 } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PROJECT_TOOLS, type ProjectEntry, type ProjectTool } from '@/components/bureau/windows'

/**
 * A project's window (langage.md, « Jarvis OS », slice 3 of the redesign, decided with Theo on 2026-10-25): one
 * window per project, as the Mac's Settings or a Finder window. Its header band says the project — its icon at 20 px,
 * its name, the facts in mono grey (base branch, how many missions, the issues GitHub counts) and, once, « T'attend »
 * in amber when one of its missions waits on you. A column of plain words at the left: « Missions » with its count,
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
      name={project.name}
      icon={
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
            className="flex shrink-0 rounded-[var(--bureau-r-controle)] outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ProjectIcon project={project.path} name={project.name} size={20} />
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
      facts={[project.git.branch, missions ? t('projectWindow.count', { count: open }) : '', link?.openIssues != null && t('projects.issues', { count: link.openIssues })]}
      note={iconRejection}
      waiting={waiting}
      entry={entry}
      onEntry={onEntry}
      open={open}
      menu={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" className="text-[var(--bureau-encre-douce)]" aria-label={t('projectPage.actions')}>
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
 * header surface — the icon, the name in the strong ink, the state word at the right said once, the facts in mono
 * grey under them —, then the column and the content pane.
 */
export function ProjectFrame({
  icon,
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
  icon: React.ReactNode
  name: string
  facts: (string | false | null | undefined)[]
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
    <div className="flex min-h-0 flex-1 flex-col text-[var(--bureau-encre)]">
      <header className="flex shrink-0 flex-col gap-0.5 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 pt-2 pb-2">
        <span className="flex min-w-0 items-center gap-2.5">
          {icon}
          <b className="min-w-0 flex-1 truncate text-ui font-medium text-[var(--texte-fort)]">{name}</b>
          {waiting && <span className="shrink-0 font-mono text-note text-etat-attention-texte">{t('mission.state.waiting')}</span>}
          {menu}
        </span>
        <Facts items={facts} />
        {note !== '' && <span className="text-note text-etat-danger-texte">{note}</span>}
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)]">
        <ProjectColumn entry={entry} onEntry={onEntry} open={open} />
        <div className="flex min-h-0 flex-col overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

/**
 * The column (Things, Linear): plain words, no icon, « Missions » with its count then, after a blank, the project's
 * tools. The chosen entry sits on the lifted surface, the pointer lightens a row; ↑ and ↓ move between them, Enter
 * opens the one under the focus.
 */
export function ProjectColumn({ entry, onEntry, open }: { entry: ProjectEntry; onEntry: (entry: ProjectEntry) => void; open: number }): React.JSX.Element {
  const nav = useRef<HTMLElement>(null)
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(nav.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]
    next?.focus()
  }
  const row = (k: ProjectEntry, count?: number): React.JSX.Element => (
    <button
      key={k}
      type="button"
      onClick={() => onEntry(k)}
      data-on={entry === k ? '' : undefined}
      className={cn('bureau-rang flex h-7 w-full items-center gap-2 rounded-[var(--bureau-r-controle)] px-2 text-left text-ui outline-none focus-visible:bg-[var(--bureau-survol)]', entry === k ? 'text-[var(--texte-fort)]' : 'text-[var(--texte-lecture)]')}
    >
      <span className="min-w-0 flex-1 truncate">{t(`appSidebar.${k}`)}</span>
      {count !== undefined && count > 0 && <span className="shrink-0 font-mono text-note text-[var(--bureau-encre-douce)] tabular-nums">{count}</span>}
    </button>
  )
  return (
    <nav ref={nav} onKeyDown={onKeyDown} aria-label={t('projectWindow.column')} className="flex min-h-0 flex-col gap-px overflow-y-auto border-r border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] p-2">
      {row('missions', open)}
      <span aria-hidden className="h-3 shrink-0" />
      {PROJECT_TOOLS.map((k) => row(k))}
    </nav>
  )
}

/**
 * The missions pane: a quiet toolbar — the search, « Nouvelle mission » —, then one list, a row per mission, grouped
 * by what it asks of you in the order the window reads them: what waits on you (the amber ground, once), what is at
 * work, what is talked, what rests, what is done (folded, its count). Without any: one grey line and the button.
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
      <div className="flex flex-col items-start gap-3 px-4 py-3">
        <p className="text-note text-[var(--bureau-encre-douce)]">{t('projectWindow.empty')}</p>
        <Button variant="outline" size="xs" onClick={onStart}>
          {t('missions.start')}
        </Button>
      </div>
    )
  const q = query.trim().toLowerCase()
  const list = missions.filter((m) => !q || m.title.toLowerCase().includes(q))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-1">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('projectWindow.search')}
          className="h-7 max-w-[280px] border-[var(--bureau-filet)] bg-[var(--bureau-creux)] text-note shadow-none focus-visible:border-[var(--bureau-filet-focus)] focus-visible:ring-0"
        />
        <span className="flex-1" />
        <Button variant="outline" size="xs" onClick={onStart}>
          {t('missions.start')}
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto py-1.5">
        {GROUPS.map((g) => {
          const here = list.filter((m) => groupOf(m) === g)
          if (here.length === 0) return null
          const folded = g === 'done' && !doneOpen
          return (
            <section key={g} className="flex flex-col pb-2" data-group={g}>
              {g === 'done' ? (
                <button type="button" onClick={() => setDoneOpen((o) => !o)} className="flex h-7 shrink-0 items-center gap-1.5 px-4 text-left font-mono text-note text-[var(--bureau-encre-douce)] transition-colors duration-120 hover:text-[var(--bureau-encre)]">
                  <ChevronRight className={cn('size-3 shrink-0 text-[var(--bureau-encre-pale)] transition-transform duration-120', doneOpen && 'rotate-90')} />
                  <span>{t(`missions.group.${g}`)}</span>
                  <span className="text-[var(--bureau-encre-pale)] tabular-nums">{here.length}</span>
                </button>
              ) : (
                <PaneTitle count={here.length}>{t(`missions.group.${g}`)}</PaneTitle>
              )}
              {!folded && here.map((m) => <MissionRow key={m.id} mission={m} group={g} projectName={projectName} onOpen={() => onOpen(m.session)} />)}
            </section>
          )
        })}
      </div>
    </div>
  )
}

/**
 * One mission, one row: its state dot, its title — in the strong ink when it waits on you —, in grey what it does
 * right now, then at the right in mono grey how many of its tickets shipped and its age. No rule between rows.
 */
function MissionRow({ mission: m, group, projectName, onOpen }: { mission: Mission; group: Group; projectName: string; onOpen: () => void }): React.JSX.Element {
  const waiting = group === 'waiting'
  const dot = waiting ? 'attention' : group === 'working' ? 'active' : group === 'done' ? 'success' : group === 'paused' ? 'neutral' : 'todo'
  const { shipped, total } = shippedOf(m)
  return (
    <button
      type="button"
      onClick={onOpen}
      data-ton={waiting ? 'attention' : undefined}
      className={cn('bureau-rang flex h-8 w-full min-w-0 items-center gap-2.5 px-4 text-left outline-none focus-visible:bg-[var(--bureau-survol)]', waiting && 'my-0.5')}
    >
      <Dot state={dot} />
      <span className={cn('max-w-[50%] shrink-0 truncate text-ui', waiting ? 'text-[var(--texte-fort)]' : 'text-[var(--texte-lecture)]')}>{m.title || t('mission.untitled')}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-note text-[var(--bureau-encre-douce)]">{plainText(nowOf(m, group, projectName))}</span>
      {total > 0 && <span className="shrink-0 font-mono text-note text-[var(--bureau-encre-douce)] tabular-nums">{t('projectWindow.tickets', { n: shipped, total })}</span>}
      <RelativeTime date={m.updated_at} className="text-[var(--bureau-encre-pale)]" />
    </button>
  )
}
