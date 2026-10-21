import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import { ChevronRight, Columns3, Ellipsis, GitBranch, GitPullRequest, Loader2, MessagesSquare, Plus, Rocket, Rows3, Trash2 } from '@/components/design/icons'
import type { Project } from '../../shared/types'
import type { TicketType } from '../../shared/templates'
import {
  CLEANUP,
  TICKET,
  termKey,
  type TicketRow,
  type TicketPhase,
} from '../../shared/entities'
import { useFrameShade } from './Shade'
import { BOARD_COLUMNS, waitingOn, type BoardState, type BoardStatus } from '../../shared/board'
import { shortId } from '../../shared/format'
import { prsCi, prsState } from '../../shared/pr'
import { PrNumbers } from '@/components/design/prNumbers'
import { t } from '../../shared/i18n'
import { TicketTypeLabel } from '@/components/design/type'
import { StateLabel, StateIcon, prStateOf, type StateName } from '@/components/design/state'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { Ident, Shortcut } from '@/components/design/misc'
import { StageProgress } from '@/components/design/progress'
import { ProjectIcon } from '@/components/design/projectIcon'
import { type ReleaseRow } from '../../shared/release'
import Release from './Release'
import type { Progress } from '../../shared/progress'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cardClass, glassClass } from '@/components/ui/card'

/**
 * The board only reads the database. No network calls: a ticket lives in the
 * atelier from the day it's captured to its pull request, and GitHub only gets
 * a trace of it at the end. Querying `gh` on every open meant waiting for data
 * that isn't the truth.
 */
export default function Tickets({
  project,
  onCapture,
  onResume,
  onDiscuss,
}: {
  /** the project the rail is about: its board, and only its */
  project: Project
  /** « Discuter »: the project's conversation, on the chat page */
  onDiscuss: (project: Project) => void
  onCapture: () => void
  onResume: (t: {
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  }) => void
}): React.JSX.Element {
  const [tickets, setTickets] = useState<TicketRow[] | null>(null)
  // Live keys are "ticket:session". A ticket is running if its cleanup
  // responds, or if its column says its ticket session is working.
  const [running, setRunning] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  // Tickets whose agent awaits an answer: what's waiting on you comes before
  // the rest, even during cleanup.
  const [waiting, setWaiting] = useState<Set<string>>(new Set())
  // Each ticket's column and its progress, computed by the main
  // process from facts (decision 010). A ticket missing from the table — not
  // read yet — is todo.
  const [boardStates, setBoardStates] = useState<Record<string, BoardStatus>>({})
  // "Working" and "started" are two things: a session can be alive and waiting
  // at the prompt. The spinner only spins for the former — otherwise it spins
  // for an agent doing nothing, and you think work is in progress.
  const busy = useMemo(() => new Set(running.filter((e) => e.busy).map((e) => e.id)), [running])
  // Its session at work, whatever the column: one « à vérifier » still builds the app for the person.
  const works = (t: TicketRow): boolean =>
    busy.has(termKey(t.id, CLEANUP)) || busy.has(termKey(t.id, TICKET)) || boardStates[t.id]?.state === 'inProgress'
  // Running releases, and tickets already shipped (they leave "À livrer").
  const [releases, setReleases] = useState<{
    running: (ReleaseRow & { name: string; tickets: string[]; waitingOnYou: boolean })[]
    shipped: string[]
  }>({ running: [], shipped: [] })
  // The open release.
  const [openRelease, setOpenRelease] = useState<number | null>(null)
  const [releaseRefusal, setReleaseRefusal] = useState('')
  // List or board: a reading choice, remembered from one time to the next.
  const [layout, setLayout] = useState<Layout>(() => {
    try {
      return localStorage.getItem('atelier.vue') === 'board' || localStorage.getItem('atelier.vue') === 'tableau' ? 'board' : 'list'
    } catch {
      return 'list'
    }
  })
  const chooseLayout = (v: Layout): void => {
    setLayout(v)
    try {
      localStorage.setItem('atelier.vue', v)
    } catch {
      /* nothing: the default view will do */
    }
  }
  const [doomed, setDoomed] = useState<TicketRow | null>(null)
  // What its worktree holds that isn't committed anywhere. Read when the
  // dialog OPENS, not before: a state read ten minutes ago would have the
  // exact flaw we want to fix.
  const [dirty, setDirty] = useState<{
    count: number
    files: string[]
    branch: string
    unique: boolean
    elsewhere: string[]
  }>({ count: 0, files: [], branch: '', unique: false, elsewhere: [] })
  // What goes along with the ticket. Checked by default according to RISK, not
  // preference: the worktree is no use to anyone anymore, the branch is as
  // soon as it holds something nothing else holds.
  const [takeAlong, setTakeAlong] = useState({ worktree: true, branch: false })
  // Deleting a worktree takes several seconds — it weighs gigabytes. The
  // dialog used to close first, and the ticket vanished from the board ten
  // seconds later: you couldn't tell whether the click had registered.
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  useEffect(() => {
    if (!doomed) return
    setDirty({ count: 0, files: [], branch: '', unique: false, elsewhere: [] })
    setTakeAlong({ worktree: true, branch: false })
    setDeleting(false)
    setDeleteError('')
    void window.atelier.ticketDirtyState(doomed.id).then((r) => {
      setDirty(r)
      setTakeAlong({ worktree: true, branch: r.branch !== '' && !r.unique })
    })
  }, [doomed])

  const confirmDelete = async (): Promise<void> => {
    if (!doomed || deleting) return
    setDeleting(true)
    setDeleteError('')
    const r = await window.atelier.deleteTicket(doomed.id, dirty.count > 0, takeAlong.worktree, takeAlong.branch)
    setDeleting(false)
    if (!r.ok) {
      setDeleteError(r.reason || t('tickets.delete.failed'))
      return
    }
    setDoomed(null)
    load()
  }

  const load = (): void => {
    // An atelier started before releases existed lacks the call: nothing ships.
    void (window.atelier.releaseStatus?.() ?? Promise.resolve({ running: [], shipped: [] })).then(setReleases)
    void window.atelier.localTickets().then(setTickets)
    void window.atelier.terminalStates().then(setRunning)
    void window.atelier.board().then(setBoardStates)
    void window.atelier.waitingTickets().then((l) => setWaiting(new Set(l)))
  }

  useEffect(load, [])

  // The board re-reads itself: a session starting or stopping changes a
  // ticket's column, and an agent finishing its writing changes its title —
  // without anyone touching this screen. Two local reads, no network: a
  // SQLite database and an in-memory list.
  useEffect(() => {
    const t = setInterval(load, 1500)
    return () => clearInterval(t)
  }, [])

  // A shipped ticket leaves the board: its release (page Livraisons) is where it lives now.
  const visible = useMemo(
    () => (tickets ?? []).filter((t) => t.project === project.path && !releases.shipped.includes(t.id)),
    [tickets, project.path, releases.shipped],
  )
  // The frame's terrain under the board too (Theo, 2026-10-19: « une des seules pages où on ne voit pas les
  // cellules »): it beats while one of its tickets works, a question waits on you.
  useFrameShade({ activity: visible.length, busy: visible.some(works), waiting: visible.some((t) => waiting.has(t.id)) })

  if (!tickets) return <p className="m-4 text-ui text-muted-foreground">{t('tickets.reading')}</p>

  const openTicket = (t: TicketRow): void =>
    onResume({
      id: t.id,
      type: t.type,
      project: t.project,
      session: t.session || undefined,
      phase: t.phase,
    })
  const boardStateOf = (t: TicketRow): BoardState => boardStates[t.id]?.state ?? 'todo'
  // Once its PR is open — the project's, « Valider et ouvrir la PR »; one in another repo goes with it —, the
  // ticket moves to "À livrer": it awaits a release, open or already merged by hand. A PR closed without
  // merging returns it to its column (decisions in .scratch/livraison).
  const isToShip = (t: TicketRow): boolean =>
    delivered(t) && prState(t) !== 'CLOSED' && !releases.shipped.includes(t.id)
  const toShip = visible.filter(isToShip)

  // ── « Mettre en prod »: the tickets the person picks go to the release's session, which follows
  // the project's `.jarvis/release.md` (Theo, 2026-10-21: « pouvoir choisir quel ticket je veux »).
  const inRelease = new Set(releases.running.flatMap((l) => l.tickets))
  const releasing = releases.running.some((l) => l.project === project.path)
  const toRelease = toShip.filter((t) => !inRelease.has(t.id))
  const shipToProd = (ids: string[]): void => {
    setReleaseRefusal('')
    void window.atelier.startRelease(project.path, ids).then((r) => {
      if (!r.ok) return setReleaseRefusal(r.reason)
      if (r.id) setOpenRelease(r.id)
      load()
    })
  }
  const visibleReleases = releases.running.filter((l) => l.project === project.path)
  // A row, a card: the same data, in both views.
  const lineOf = (t: TicketRow): TicketLine => {
    const projectName = project.name
    return {
      t,
      ident: shortId(projectName, t.number),
      project: projectName,
      progress: boardStates[t.id]?.progress ?? null,
      multipleProjects: false,
      subagents: boardStates[t.id]?.subagents ?? 0,
      working: works(t),
      interrupted: boardStates[t.id]?.interrupted === true,
      waitingOnYou: waiting.has(t.id),
      waitsOn: waitingOn(t, tickets).map((b) => shortId(projectName, b.number)),
      open: () => openTicket(t),
      remove: () => setDoomed(t),
    }
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* A tool page header: one line, a counter, the actions. No poster
          title or tagline (Linear, Geist). */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b pr-4 pl-[calc(1rem+var(--bar-inset,0px))]">
        <h1 className="text-page font-medium">{t('tickets.title')}</h1>
        <span className="font-mono text-note text-muted-foreground">{visible.length}</span>

        <span className="flex-1" />

        <ToggleGroup
          type="single"
          size="sm"
          value={layout}
          onValueChange={(v) => v && chooseLayout(v as Layout)}
          aria-label={t('tickets.layout')}
          className="rounded-md border p-0.5"
        >
          <ToggleGroupItem value="list" className="h-6 gap-1.5 px-2 text-note" title={t('tickets.listHint')}>
            <Rows3 className="size-3.5" />
            {t('tickets.list')}
          </ToggleGroupItem>
          <ToggleGroupItem value="board" className="h-6 gap-1.5 px-2 text-note" title={t('tickets.boardHint')}>
            <Columns3 className="size-3.5" />
            {t('tickets.board')}
          </ToggleGroupItem>
        </ToggleGroup>
        {/* « Discuter »: the project's conversation. */}
        <Button
          size="sm"
          variant="outline"
          className="h-7 gap-1.5 px-2.5"
          title={t('discussion.buttonHint')}
          onClick={() => onDiscuss(project)}
        >
          <MessagesSquare className="size-3.5" />
          {t('discussion.button')}
        </Button>
        {/* No "reload" button: the list re-reads itself every 1.5 s, and the
            top bar already has "Relire le disque". */}
        <Button size="sm" className="h-7 gap-1.5 px-2.5" onClick={onCapture}>
          <Plus className="size-3.5" />
          {t('tickets.newTicket')}
          <Shortcut keys="⌘N" className="ml-0.5" />
        </Button>
      </div>

      {/* Empty, the list says so; the board stays drawn, its columns empty: its shape is the point. */}
      {visible.length === 0 && layout === 'list' ? (
        <EmptyState
          title={t('tickets.noTicket')}
          text={t('tickets.noTicketText')}
          action={
            <Button size="sm" variant="outline" className="h-7 gap-1.5" onClick={onCapture}>
              <Plus className="size-3.5" />
              {t('tickets.newTicket')}
              <Shortcut keys="⌘N" />
            </Button>
          }
        />
      ) : layout === 'list' ? (
        <div className="min-h-0 flex-1 overflow-auto">
          {/* A list grouped by state, in the fixed order of the four board
              states (decision 010, Linear's ordered categories). */}
          {BOARD_COLUMNS.map((c) => {
            const inColumn = visible.filter((t) => !isToShip(t) && boardStateOf(t) === c.id)
            return (
              <section key={c.id}>
                <div className={cn('sticky top-0 z-10 flex h-8 items-center gap-2 border-b px-4 backdrop-blur-md', glassClass)}>
                  <StateLabel state={c.id} large ink />
                  <span className="font-mono text-note text-muted-foreground">{inColumn.length}</span>
                </div>
                {inColumn.map((t) => (
                  <TicketListRow key={t.id} l={lineOf(t)} state={c.id} />
                ))}
              </section>
            )
          })}
          {/* To ship: after the four states, in the same fixed order. */}
          {toShip.length > 0 && (
            <section>
              <div className={cn('sticky top-0 z-10 flex h-8 items-center gap-2 border-b px-4 backdrop-blur-md', glassClass)}>
                <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
                <span className="text-ui font-medium">{t('tickets.toShip')}</span>
                <span className="font-mono text-note text-muted-foreground">{toShip.length}</span>
                {!releasing && toRelease.length > 0 && (
                  <ShipToProd tickets={toRelease} identOf={(t) => lineOf(t).ident} onShip={shipToProd} />
                )}
              </div>
              {/* A running release: a row that opens its view, then what's shipping. */}
              {visibleReleases.map((l) => (
                <div key={l.id}>
                  <button
                    type="button"
                    onClick={() => setOpenRelease(l.id)}
                    className="flex h-8 w-full items-center gap-2.5 border-b border-border/60 px-4 text-left outline-none hover:bg-accent focus-visible:bg-accent"
                  >
                    <StateLabel state={l.waitingOnYou ? 'waitingOnYou' : 'active'} label={l.waitingOnYou ? t('tickets.releaseWaiting') : t('tickets.releaseRunning')} />
                    <span className="text-note text-muted-foreground">{l.name}</span>
                    <span className="flex-1" />
                    <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </button>
                  {toShip
                    .filter((t) => l.tickets.includes(t.id))
                    .map((t) => (
                      <TicketListRow key={t.id} l={lineOf(t)} state={prStateOf(prState(t)).state} />
                    ))}
                </div>
              ))}
              {visibleReleases.length > 0 && toShip.some((t) => !inRelease.has(t.id)) && (
                <div className="flex h-8 items-center gap-2 border-b border-border/60 px-4 text-note font-medium">
                  {t('tickets.notInRelease')}
                </div>
              )}
              {toShip
                .filter((t) => !inRelease.has(t.id))
                .map((t) => (
                  <TicketListRow key={t.id} l={lineOf(t)} state={prStateOf(prState(t)).state} />
                ))}
            </section>
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {/* Five columns of a fixed width, like Linear's: a card reads the same whatever the
              window; a window too narrow scrolls the board sideways, inside it. */}
          <div className="flex min-h-full w-max gap-2">
            {BOARD_COLUMNS.map((c) => {
              const inColumn = visible.filter((t) => !isToShip(t) && boardStateOf(t) === c.id)
              return (
                <section key={c.id} className={cn('flex w-[300px] shrink-0 flex-col border border-black/[0.07] dark:border-white/[0.07]', glassClass)}>
                  <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                    <StateLabel state={c.id} large ink />
                    <span className="font-mono text-note text-muted-foreground">{inColumn.length}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                    {inColumn.map((t) => (
                      <TicketCard key={t.id} l={lineOf(t)} />
                    ))}
                  </div>
                </section>
              )
            })}
            <section className={cn('flex w-[300px] shrink-0 flex-col border border-black/[0.07] dark:border-white/[0.07]', glassClass)}>
              <div className="flex h-8 shrink-0 items-center gap-2 px-2.5">
                <GitPullRequest className="size-3.5 shrink-0 text-trait" aria-hidden />
                <span className="text-ui font-medium">{t('tickets.toShip')}</span>
                <span className="font-mono text-note text-muted-foreground">{toShip.length}</span>
                {!releasing && toRelease.length > 0 && (
                  <ShipToProd tickets={toRelease} identOf={(t) => lineOf(t).ident} onShip={shipToProd} />
                )}
              </div>
              <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
                {visibleReleases.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setOpenRelease(l.id)}
                    className={cn(cardClass, 'flex flex-col text-left outline-none hover:border-input dark:hover:border-white/20 focus-visible:ring-2 focus-visible:ring-ring/50')}
                  >
                    <span className="flex h-8 items-center gap-2 px-2.5">
                      <StateLabel state={l.waitingOnYou ? 'waitingOnYou' : 'active'} label={l.waitingOnYou ? t('tickets.waitingOnYou') : t('tickets.releaseRunning')} />
                      <span className="flex-1" />
                      <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />
                    </span>
                    {toShip
                      .filter((ticket) => l.tickets.includes(ticket.id))
                      .map((ticket) => (
                        <span key={ticket.id} className="flex h-8 items-center gap-2 border-t border-border/60 px-2.5 text-ui">
                          <ProjectIcon project={ticket.project} name={project.name} size={14} />
                          <Ident>{lineOf(ticket).ident}</Ident>
                          <span className="min-w-0 flex-1 truncate">{ticket.title.trim() || t('tickets.untitled')}</span>
                        </span>
                      ))}
                  </button>
                ))}
                {visibleReleases.length > 0 && toShip.some((t) => !inRelease.has(t.id)) && (
                  <span className="px-1 pt-1.5 text-note text-muted-foreground">{t('tickets.notInRelease')}</span>
                )}
                {toShip
                  .filter((t) => !inRelease.has(t.id))
                  .map((t) => (
                    <TicketCard key={t.id} l={lineOf(t)} />
                  ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {releaseRefusal && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center">
          <p className="pointer-events-auto flex items-center gap-2 rounded-lg border bg-surface-elevee px-3 py-1.5 text-ui text-etat-danger-texte shadow-haute">
            <StateIcon state="error" />
            {releaseRefusal}
          </p>
        </div>
      )}

      {openRelease !== null && (
        <Release
          id={openRelease}
          projects={[project]}
          tickets={tickets}
          onClose={() => setOpenRelease(null)}
          onOpenTicket={(t) => {
            setOpenRelease(null)
            openTicket(t)
          }}
        />
      )}

      <AlertDialog
        open={doomed !== null}
        onOpenChange={(o) => {
          // Not while working: a dialog closing midway suggests it's done.
          if (!o && !deleting) setDoomed(null)
        }}
      >
        <AlertDialogContent onKeyDown={submitOnCmdEnter(() => void confirmDelete(), !deleting)}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('tickets.delete.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('tickets.delete.description', { title: doomed?.title?.trim() || t('tickets.untitled') })}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* What LIVES OUTSIDE the atelier gets a checkbox. A worktree and a
              branch don't really belong to us: taking them without saying so
              is deciding for someone else. */}
          <div className="flex flex-col gap-1">
            <AlsoDelete
              checked={takeAlong.worktree}
              onToggle={(v) => setTakeAlong((e) => ({ ...e, worktree: v }))}
              name={t('tickets.delete.worktree')}
              detail={doomed?.worktree?.replace(/^\/Users\/[^/]+/, '~') ?? ''}
              warning={
                dirty.count > 0
                  ? t('tickets.delete.uncommitted', { count: dirty.count })
                  : ''
              }
              note={dirty.files.join(' · ')}
            />
            {dirty.branch !== '' && (
              <AlsoDelete
                checked={takeAlong.branch}
                onToggle={(v) => setTakeAlong((e) => ({ ...e, branch: v }))}
                name={t('tickets.delete.branch')}
                detail={dirty.branch}
                warning={
                  dirty.unique
                    ? t('tickets.delete.onlyBranch')
                    : ''
                }
                note={
                  dirty.unique
                    ? ''
                    : t('tickets.delete.alreadyIn', {
                        branches: dirty.elsewhere.join(', ') || t('tickets.delete.anotherBranch'),
                      })
                }
              />
            )}
          </div>

          {deleteError !== '' && (
            <p className="flex items-start gap-2 text-ui text-etat-danger-texte">
              <StateIcon state="error" className="mt-[3px]" />
              {deleteError}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="h-7 text-ui">
              {t('common.cancel')}
              <Shortcut keys="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            {/* Plain red: deleting destroys, it's the only red action. */}
            <AlertDialogAction
              disabled={deleting}
              variant="destructive"
              className="h-7 text-ui"
              onClick={(e) => {
                // The dialog stays OPEN while working: `preventDefault` stops the
                // close the component would do on its own.
                e.preventDefault()
                void confirmDelete()
              }}
            >
              {deleting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-3.5 animate-spin" />
                  {t('tickets.delete.deletingFolder')}
                </span>
              ) : (
                <>
                  {(takeAlong.worktree && dirty.count > 0) || (takeAlong.branch && dirty.unique)
                    ? t('tickets.delete.deleteAnyway')
                    : t('tickets.delete.delete')}
                  <Shortcut keys="⌘↵" />
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/**
 * « Mettre en prod »: the tickets waiting, each ticked, the person unticks what stays. A PR already
 * merged by hand is in the branch that ships: it goes whatever the pick, so its box stays ticked.
 */
function ShipToProd({
  tickets,
  identOf,
  onShip,
}: {
  tickets: TicketRow[]
  identOf: (t: TicketRow) => string
  onShip: (ids: string[]) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState<Set<string>>(new Set())
  const merged = (t: TicketRow): boolean => prState(t) === 'MERGED'
  const picked = tickets.filter((t) => merged(t) || !left.has(t.id))
  const toggle = (id: string, on: boolean): void =>
    setLeft((s) => {
      const n = new Set(s)
      if (on) n.delete(id)
      else n.add(id)
      return n
    })
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) setLeft(new Set())
      }}
    >
      <PopoverTrigger asChild>
        <Button size="sm" className="ml-auto h-6 px-2 text-note">
          <Rocket className="size-3" />
          {t('tickets.shipToProd')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded-none p-0">
        <p className="border-b px-3 py-2 text-note text-muted-foreground">{t('tickets.shipPick')}</p>
        <div className="flex max-h-72 flex-col overflow-auto p-1">
          {tickets.map((ticket) => (
            <label
              key={ticket.id}
              className={cn('flex items-start gap-2.5 px-2 py-1.5 hover:bg-accent/40', merged(ticket) ? 'cursor-default' : 'cursor-pointer')}
            >
              <Checkbox
                checked={merged(ticket) || !left.has(ticket.id)}
                disabled={merged(ticket)}
                onCheckedChange={(v) => toggle(ticket.id, v === true)}
                className="mt-0.5"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-center gap-2 text-ui">
                  <Ident>{identOf(ticket)}</Ident>
                  <span className="truncate">{ticket.title.trim() || t('tickets.untitled')}</span>
                </span>
                {merged(ticket) && <span className="text-note text-muted-foreground">{t('tickets.shipMerged')}</span>}
              </span>
            </label>
          ))}
        </div>
        <div className="flex items-center gap-2 border-t px-3 py-2">
          <span className="text-note text-muted-foreground">{t('tickets.shipCount', { count: picked.length })}</span>
          <Button
            size="sm"
            className="ml-auto h-6 px-2 text-note"
            disabled={picked.length === 0}
            onClick={() => {
              setOpen(false)
              onShip(picked.map((x) => x.id))
            }}
          >
            <Rocket className="size-3" />
            {t('tickets.shipToProd')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

type Layout = 'list' | 'board'

/** Its project's PR is open (« Valider et ouvrir la PR »): the ticket is delivered; a PR in another repo goes along. */
const delivered = (t: TicketRow): boolean => t.prs.some((p) => p.own)

/** Where a shipped ticket's PRs stand together, as the last check stored them: open while one is to merge. */
const prState = (t: TicketRow): 'OPEN' | 'MERGED' | 'CLOSED' | '' => prsState(t.prs)

/**
 * The CI of a PR to ship, only when there is something to know: checks still
 * running, or failing — red, because it blocks shipping. Green is the normal
 * case and says nothing. A PR merged by hand is already in main.
 */
function PrCi({ t: ticket }: { t: TicketRow }): React.JSX.Element | null {
  // Merged, its CI is behind it: the PR's word says where it stands.
  if (prState(ticket) === 'MERGED') return null
  const ci = prsCi(ticket.prs)
  if (ci === 'red') return <StateLabel state="error" label={t('tickets.ciRed')} />
  if (ci === 'running') return <StateLabel state="active" label={t('tickets.ciRunning')} muted />
  return null
}

/** What a row or a card shows of a ticket: the same facts, two shapes. */
type TicketLine = {
  t: TicketRow
  /** "BAS-12", empty for a ticket the database hasn't numbered yet */
  ident: string
  project: string
  /** how far the ticket's work has got, null before it starts */
  progress: Progress | null
  /** the project column only means something if there are several */
  multipleProjects: boolean
  subagents: number
  working: boolean
  /** « en cours » by what its session last said, but nothing runs: cut off */
  interrupted: boolean
  /** the agent asked a question and won't proceed until answered */
  waitingOnYou: boolean
  /** the tickets it waits on, not merged yet (« BAS-3 »): it can't start before */
  waitsOn: string[]
  open: () => void
  remove: () => void
}

/**
 * What the session is doing, when the column doesn't already say: an
 * "en cours" ticket not working right now, or a subagent at work. The board
 * state is carried by the group; this carries the session's.
 */
function Activity({ l }: { l: TicketLine }): React.JSX.Element | null {
  if (l.waitingOnYou) return <StateLabel state="waitingOnYou" label={t('tickets.question')} muted />
  // In red: nothing will resume it but you.
  if (l.interrupted) return <StateLabel state="error" label={t('tickets.interrupted')} />
  if (l.waitsOn.length > 0) return <StateLabel state="pending" label={t('tickets.waitsOn', { tickets: l.waitsOn.join(', ') })} muted />
  if (l.working)
    return (
      <StateLabel
        state="active"
        muted
        label={l.subagents > 0 ? t('tickets.agents', { count: l.subagents }) : t('tickets.active')}
      />
    )
  return null
}

function TicketMenu({ l }: { l: TicketLine }): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-6 text-muted-foreground opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100"
          aria-label={t('tickets.actions')}
          onClick={(e) => e.stopPropagation()}
        >
          <Ellipsis className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={l.open}>{t('tickets.open')}</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={l.remove}>
          <Trash2 />
          {t('tickets.deleteMenu')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * A 32 px row, Linear style: id, type, title, then the right-aligned
 * metadata — progress, branch, project, time.
 */
/**
 * The checkbox of a ticket to ship, Linear style: it replaces the icon on
 * hover, and everywhere once a ticket is checked. A grayed box says why.
 */
function TicketListRow({ l, state }: { l: TicketLine; state: StateName }): React.JSX.Element {
  const { t: ticket } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.open}
      onKeyDown={(e) => e.key === 'Enter' && l.open()}
      className="group flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui outline-none hover:bg-accent focus-visible:bg-accent"
    >
      {delivered(ticket) ? (
        <span title={prStateOf(prState(ticket)).word} role="img" aria-label={prStateOf(prState(ticket)).word}>
          <StateIcon state={state} muted />
        </span>
      ) : (
        <StateIcon state={state} />
      )}
      <Ident className="w-14">{l.ident}</Ident>
      <span className="flex w-[72px] shrink-0">
        <TicketTypeLabel type={ticket.type} />
      </span>
      <span className="min-w-0 flex-1 truncate">
        {ticket.title.trim() || <span className="text-muted-foreground">{t('tickets.untitled')}</span>}
      </span>
      <Activity l={l} />
      {delivered(ticket) && <PrCi t={ticket} />}
      {delivered(ticket) ? (
        <PrWord t={ticket} className="w-[200px]" />
      ) : (
        <StageProgress p={l.progress} className="w-[104px]" />
      )}
      {ticket.branch && (
        <span className="hidden min-w-0 max-w-[200px] items-center gap-1 lg:inline-flex" title={ticket.branch}>
          <GitBranch className="size-3 shrink-0 text-trait" />
          <span className="truncate font-mono text-note text-muted-foreground">{ticket.branch}</span>
        </span>
      )}
      {l.multipleProjects && (
        <span className="flex w-24 shrink-0 items-center justify-end gap-1.5 text-note text-muted-foreground">
          <ProjectIcon project={ticket.project} name={l.project} size={14} />
          <span className="truncate">{l.project}</span>
        </span>
      )}
      <TicketMenu l={l} />
    </div>
  )
}

/** A PR, where it stands in words (Theo, 2026-10-19: « la transition est floue »): open, to review and merge; merged, waiting for prod. */
function PrWord({ t: ticket, className }: { t: TicketRow; className?: string }): React.JSX.Element {
  const merged = prState(ticket) === 'MERGED'
  return (
    <span className={cn('flex shrink-0 items-baseline gap-1.5 text-note whitespace-nowrap text-muted-foreground', className)}>
      <PrNumbers prs={ticket.prs} />
      <span>{merged ? t('tickets.prMergedWaiting') : t('tickets.prOpenToMerge')}</span>
    </span>
  )
}

/** The board card: three tight lines, no sentence. */
function TicketCard({ l }: { l: TicketLine }): React.JSX.Element {
  const { t: ticket } = l
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={l.open}
      onKeyDown={(e) => e.key === 'Enter' && l.open()}
      className={cn(cardClass, 'group flex flex-col gap-1.5 px-2.5 py-2 outline-none hover:border-input dark:hover:border-white/20 focus-visible:ring-2 focus-visible:ring-ring/50')}
    >
      <div className="flex h-5 items-center gap-2">
        <ProjectIcon project={ticket.project} name={l.project} size={14} />
        <Ident>{l.ident}</Ident>
        <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">
          {l.multipleProjects ? l.project : ''}
        </span>
        <span className="-mr-1">
          <TicketMenu l={l} />
        </span>
      </div>
      <span className="line-clamp-2 text-ui leading-[18px]">
        {ticket.title.trim() || <span className="text-muted-foreground">{t('tickets.untitled')}</span>}
      </span>
      {/* Two PRs and their checks don't hold on one line: the checks go under, never out of the card. */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <TicketTypeLabel type={ticket.type} />
        {delivered(ticket) ? (
          <PrWord t={ticket} />
        ) : (
          // Interrupted, its label takes the room: the progress keeps its segments, its words on hover.
          <StageProgress p={l.progress} showWord={!l.interrupted} />
        )}
        <span className="flex-1" />
        <Activity l={l} />
        {delivered(ticket) && <PrCi t={ticket} />}
      </div>
    </div>
  )
}

/** A plain empty state: a word, a line, an action. */
function EmptyState({
  title,
  text,
  action,
}: {
  title: string
  text: string
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 p-8 text-center">
      <p className="text-ui font-medium">{title}</p>
      <p className="text-note text-muted-foreground">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/**
 * Something that can go along with the ticket, and what it costs.
 *
 * The warning isn't a tone, it's a FACT: what will disappear and exists
 * nowhere else. Without it, checking isn't a choice.
 */
function AlsoDelete({
  checked,
  onToggle,
  name,
  detail,
  warning,
  note,
}: {
  checked: boolean
  onToggle: (v: boolean) => void
  name: string
  detail: string
  warning?: string
  note?: string
}): React.JSX.Element {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent/40">
      <Checkbox checked={checked} onCheckedChange={(v) => onToggle(v === true)} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-ui">{name}</span>
        <span className="truncate font-mono text-note text-muted-foreground">{detail}</span>
        {warning ? (
          <span className="text-note text-etat-danger-texte">{warning}</span>
        ) : note ? (
          <span className="truncate text-note text-muted-foreground">{note}</span>
        ) : null}
      </span>
    </label>
  )
}
