import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { TrailEvent } from '../../shared/trail'
import { plainText, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { LiveFileList, TicketSheet, type Ctx, type PeekTab } from './MissionDashboard'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Og, type OgName } from '@/components/bureau/og'
import { Button } from '@/components/ui/button'
import { useNow } from './useSessionThread'
import type { Activity } from '@/components/bureau/missionBand'

/** Where the explorer stands: the mission's home, one of its views, or a ticket's page. */
export type Place = { kind: 'home' } | { kind: 'view'; view: Exclude<Activity, 'tickets'> } | { kind: 'ticket'; id: string; tab: PeekTab }

const VIEWS: { view: Exclude<Activity, 'tickets'>; icon: OgName }[] = [
  { view: 'feed', icon: 'user' },
  { view: 'files', icon: 'document--pencil' },
  { view: 'releases', icon: 'rocket' },
  { view: 'note', icon: 'notebook' },
]

/**
 * A mission's side, as the Explorer of the time (langage.md, « Le bureau »; Theo, 2026-10-23: « je n'aime pas les
 * multi-fenêtres qui s'emboîtent »): one view at a time — the mission's tickets, a ticket's page, the feed, the files,
 * the releases, the note — reached by a click and left by « Précédent », its address on top; under every view, the
 * details pane says what runs right now, so the live work never leaves sight.
 */
export function MissionExplorer({
  mission: m,
  ctx,
  events,
  place,
  go,
  back,
  forward,
  canBack,
  canForward,
  view,
}: {
  mission: MissionView
  ctx: Ctx
  events: TrailEvent[]
  place: Place
  go: (p: Place) => void
  back: () => void
  forward: () => void
  canBack: boolean
  canForward: boolean
  /** one of the mission's views, drawn by its host (the dashboard's) */
  view: (a: Activity) => React.ReactNode
}): React.JSX.Element {
  const now = useNow(m.runs.some((r) => !r.ended_at))
  const ticket = place.kind === 'ticket' ? m.tickets.find((x) => x.id === place.id) : undefined
  const name = m.title || t('mission.untitled')
  // The address, as the Explorer's: each part a link back up.
  const crumbs: { label: string; icon: OgName; to?: Place }[] = [{ label: name, icon: 'balloons', to: place.kind === 'home' ? undefined : { kind: 'home' } }]
  if (place.kind === 'view') crumbs.push({ label: t(`bureau.activity.${place.view}`), icon: VIEWS.find((v) => v.view === place.view)?.icon ?? 'folder' })
  if (ticket) crumbs.push({ label: `${shortId(ctx.projectName, ticket.number)} ${ticket.title}`, icon: 'ticket' })
  // ⌘[ and ⌘] as the Explorer's back and forward, when the pointer is over it.
  const [hover, setHover] = useState(false)
  useEffect(() => {
    if (!hover) return
    const onKey = (e: KeyboardEvent): void => {
      if (!e.metaKey) return
      if (e.key === '[' && canBack) (e.preventDefault(), back())
      if (e.key === ']' && canForward) (e.preventDefault(), forward())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hover, canBack, canForward, back, forward])
  // The live pane opens by itself while an agent works and folds to its line when all is quiet; a click overrides it
  // until the work starts or stops again.
  const working = m.runs.some((r) => !r.ended_at && !r.parent)
  const [override, setOverride] = useState<boolean | null>(null)
  useEffect(() => setOverride(null), [working])
  const liveOpen = override ?? working
  const setLive = (o: boolean): void => setOverride(o)
  const [liveSize] = useState(() => {
    try {
      return Number(localStorage.getItem('jarvis.bureau.liveSize')) || 40
    } catch {
      return 40
    }
  })
  const keepLiveSize = (n: number): void => {
    try {
      localStorage.setItem('jarvis.bureau.liveSize', String(Math.round(n)))
    } catch {
      /* not remembered */
    }
  }
  // What waits on you comes first, wherever you are in the mission (Theo, 2026-10-24: « je ne sais pas où donner de la
  // tête, on gère très mal la hiérarchisation »): one card, what to do, the buttons to do it.
  const waiting = m.tickets.filter((x) => x.status === 'waiting' && !(place.kind === 'ticket' && place.id === x.id))
  const viewBody = (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      {waiting.map((x) => (
        <ActionCard key={x.id} ticket={x} ctx={ctx} onOpen={(tab) => go({ kind: 'ticket', id: x.id, tab })} />
      ))}
      <div className="min-h-0 flex-1 overflow-hidden">
      {place.kind === 'home' && <MissionHome mission={m} ctx={ctx} onOpen={(id) => go({ kind: 'ticket', id, tab: 'ticket' })} onNote={() => go({ kind: 'view', view: 'note' })} view={view} />}
      {place.kind === 'view' && <div className="h-full min-h-0">{view(place.view)}</div>}
      {place.kind === 'ticket' &&
        (ticket ? (
          <TicketSheet mission={m} ticket={ticket} ctx={ctx} now={now} tab={place.tab} onTab={(tab) => go({ ...place, tab })} events={events} band={false} />
        ) : (
          <p className="p-4 text-[12.5px] text-[var(--bureau-encre-douce)]">{t('mission.ticketGone')}</p>
        ))}
      </div>
    </div>
  )
  return (
    <section className="flex h-full min-h-0 flex-col" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} aria-label={name}>
      <div className="bureau-outils flex shrink-0 items-center gap-1.5 px-2 py-1.5">
        <button type="button" className="bureau-nav-rond grid size-7 place-items-center text-[13px]" disabled={!canBack} onClick={back} title={`${t('browser.back')} (⌘[)`} aria-label={t('browser.back')}>
          ←
        </button>
        <button type="button" className="bureau-nav-rond grid size-6 place-items-center text-[12px]" disabled={!canForward} onClick={forward} title={`${t('browser.forward')} (⌘])`} aria-label={t('browser.forward')}>
          →
        </button>
        <nav className="bureau-saisie ml-1 flex h-7 min-w-0 flex-1 items-center gap-1 overflow-hidden px-2 text-[12.5px]" aria-label={t('mission.address')}>
          {crumbs.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <span className="shrink-0 text-[var(--bureau-encre-pale)]">›</span>}
              {i === 0 && <Og name={c.icon} size={14} />}
              {c.to ? (
                <button type="button" onClick={() => go(c.to!)} className="truncate text-[var(--bureau-lien)] hover:underline">
                  {c.label}
                </button>
              ) : (
                <span className={cn('truncate', i === crumbs.length - 1 && 'text-[var(--bureau-encre)]')}>{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        {/* The mission's views, as the Explorer's favourites: one click away from anywhere. */}
        <span className="flex items-center gap-0.5">
          <button type="button" aria-pressed={place.kind === 'home'} onClick={() => go({ kind: 'home' })} className="bureau-outil grid size-7 place-items-center" title={t('bureau.activity.tickets')} aria-label={t('bureau.activity.tickets')}>
            <Og name="ticket" />
          </button>
          {VIEWS.map((v) => (
            <button
              key={v.view}
              type="button"
              aria-pressed={place.kind === 'view' && place.view === v.view}
              onClick={() => go({ kind: 'view', view: v.view })}
              className="bureau-outil grid size-7 place-items-center"
              title={t(`bureau.activity.${v.view}`)}
              aria-label={t(`bureau.activity.${v.view}`)}
            >
              <Og name={v.icon} />
            </button>
          ))}
        </span>
      </div>

      {/* The view on top; under it, always, the live pane: every agent at work and every file changed in the session
          (Theo, 2026-10-23: « on ne voit plus la fenêtre qui affiche en direct tous les agents et les fichiers
          modifiés »). Its height set by hand, folded to one line when the room is wanted. */}
      {liveOpen && !(place.kind === 'view' && (place.view === 'feed' || place.view === 'files')) ? (
        <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1" onLayoutChanged={(l) => typeof l.live === 'number' && keepLiveSize(l.live)}>
          <ResizablePanel id="view" defaultSize={String(100 - liveSize)} minSize="25" className="min-h-0 overflow-hidden">
            {viewBody}
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel id="live" defaultSize={String(liveSize)} minSize="18" className="min-h-0 overflow-hidden">
            <section className="flex h-full min-h-0 flex-col" aria-label={t('mission.live.title')}>
              <LiveHeader mission={m} events={events} open onToggle={() => setLive(false)} />
              <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(200px,38%)]">
                <div className="flex min-h-0 flex-col overflow-hidden">
                  <div className="bureau-outils flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[12px] font-semibold text-[#1f4f8f]">
                    <Og name="user" size={14} />
                    {t('mission.live.agents')}
                  </div>
                  <div className="min-h-0 flex-1">{view('feed')}</div>
                </div>
                <div className="flex min-h-0 flex-col overflow-hidden border-l border-[#c3d8ee] bg-white">
                  <div className="bureau-outils flex h-8 shrink-0 items-center gap-1.5 px-2.5 text-[12px] font-semibold text-[#1f4f8f]">
                    <Og name="document--pencil" size={14} />
                    {t('mission.live.files')}
                  </div>
                  <div className="min-h-0 flex-1">
                    <LiveFileList mission={m} cwd={ctx.cwd} onOpen={() => go({ kind: 'view', view: 'files' })} />
                  </div>
                </div>
              </div>
            </section>
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-hidden">{viewBody}</div>
          {/* The view on top is already the live work: the pane keeps its line, never the same thing twice. */}
          <LiveHeader mission={m} events={events} open={false} onToggle={() => (place.kind === 'view' && (place.view === 'feed' || place.view === 'files') ? go({ kind: 'home' }) : setLive(true))} />
        </>
      )}
    </section>
  )
}

/** The mission's home: its brief in a line, then its tickets, each opened in place. */
function MissionHome({ mission: m, onNote, view }: { mission: MissionView; ctx: Ctx; onOpen: (id: string) => void; onNote: () => void; view: (a: Activity) => React.ReactNode }): React.JSX.Element {
  const lead = (m.brief ?? '').split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(?:[-*+]|\d+[.)]|#)/.test(p))?.trim() || m.goal
  return (
    <div className="flex h-full min-h-0 flex-col">
      {lead && (
        <button type="button" onClick={onNote} className="bureau-postit mx-3 mt-3 flex shrink-0 items-start gap-2 px-3 py-2 text-left text-[12.5px] leading-snug hover:brightness-[1.02]">
          <Og name="notebook" size={14} className="mt-[2px]" />
          <span className="line-clamp-2 min-w-0 flex-1">{plainText(lead)}</span>
          <span className="shrink-0 text-[11.5px] text-[#6b5a00] underline">{t('mission.readBrief')}</span>
        </button>
      )}
      <div className="min-h-0 flex-1 overflow-hidden pt-2">{view('tickets')}</div>
    </div>
  )
}

/**
 * The live pane's head, the window's one line at the bottom: « En direct », and in a few words what runs — the agent at
 * work and what it does —, or when the mission last moved; its box folds or opens the pane.
 */
function LiveHeader({ mission: m, events, open, onToggle }: { mission: MissionView; events: TrailEvent[]; open: boolean; onToggle: () => void }): React.JSX.Element {
  const running = m.runs.filter((r) => !r.ended_at && !r.parent)
  const mine = events.filter((e) => !e.session || e.session === m.session)
  const last = mine.at(-1)
  const doing = running[0] ? [...mine].reverse().find((e) => e.call === running[0].id && e.kind !== 'read') : undefined
  const hour = (n: number): string => new Date(n).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return (
    <button type="button" onClick={onToggle} className="bureau-groupe flex h-7 w-full shrink-0 items-center gap-2 border-t border-[#c3d8ee] px-2 text-left text-[12.5px]">
      <span className="bureau-plus" aria-hidden>{open ? '−' : '+'}</span>
      <Og name="terminal" size={14} />
      <b className="shrink-0 font-semibold">{t('mission.live.title')}</b>
      {running.length > 0 ? (
        <>
          <i className="size-1.5 shrink-0 animate-pulse rounded-full bg-[var(--bureau-disponible)]" />
          <span className="min-w-0 truncate font-normal text-[var(--bureau-encre-douce)]">
            <b className="font-semibold text-[var(--bureau-encre)]">{running[0].agent}</b> · {doing ? (doing.kind === 'edit' ? `${t('mission.feedEdit')} ${doing.file.split('/').pop()}` : doing.description || running[0].description) : running[0].description}
            {running.length > 1 && ` · ${t('mission.live.more', { count: running.length - 1 })}`}
          </span>
        </>
      ) : (
        <span className="min-w-0 truncate font-normal text-[var(--bureau-encre-pale)]">{last ? t('mission.details.quiet', { at: hour(last.at) }) : t('mission.live.idle')}</span>
      )}
    </button>
  )
}

/**
 * A ticket waiting on you, as the first thing of the mission's side: its number and title, what it waits for in words,
 * and the buttons to answer — for a test, « C'est bon », its demo, « Ça ne va pas »; for a question, the box to write in;
 * for a release, the release to look at.
 */
function ActionCard({ ticket: x, ctx, onOpen }: { ticket: MissionView['tickets'][number]; ctx: Ctx; onOpen: (tab: PeekTab) => void }): React.JSX.Element {
  const id = shortId(ctx.projectName, x.number)
  const kind = x.wait_kind || 'question'
  const write = (e: React.MouseEvent): void => {
    const box = (e.currentTarget as HTMLElement).closest('.bureau-fenetre')?.querySelector<HTMLTextAreaElement>('#mission-conversation textarea')
    box?.focus()
  }
  return (
    <section className="bureau-invitation mx-3 mt-3 flex shrink-0 flex-col overflow-hidden">
      <span className="bureau-invitation-tete flex h-8 items-center gap-2 px-3 text-[12.5px] font-semibold">
        <Og name={kind === 'test' ? 'traffic-light' : kind === 'release' ? 'rocket' : 'balloon'} />
        {t(`mission.action.title.${kind}` as Parameters<typeof t>[0], { id })}
      </span>
      <div className="flex flex-col gap-3 bg-white px-4 py-3">
        <p className="text-[14px] leading-snug font-semibold text-[var(--bureau-encre)]">{x.title}</p>
        {x.wait_text && <p className="text-[13px] leading-snug text-[var(--bureau-encre-douce)]">{plainText(x.wait_text)}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {kind === 'test' && ctx.say && (
            <Button variant="gel-vert" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={() => ctx.say?.(t('mission.action.ok', { id }))}>
              <Og name="tick" size={14} />
              {t('mission.action.okButton')}
            </Button>
          )}
          {kind === 'test' && (
            <Button variant="gel" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={() => onOpen('demo')}>
              <Og name="traffic-light" size={14} />
              {t('mission.action.demo')}
            </Button>
          )}
          {kind === 'release' && (
            <Button size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={() => onOpen('release')}>
              <Og name="rocket" size={14} />
              {t('mission.action.release')}
            </Button>
          )}
          <Button variant="gel" size="sm" className="h-8 gap-1.5 px-3 text-[12.5px]" onClick={write}>
            <Og name="balloon" size={14} />
            {kind === 'test' ? t('mission.action.notOk') : t('mission.action.answer')}
          </Button>
        </div>
      </div>
    </section>
  )
}
