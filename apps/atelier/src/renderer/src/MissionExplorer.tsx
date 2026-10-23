import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { TrailEvent } from '../../shared/trail'
import { plainText, shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { TicketSheet, type Ctx, type PeekTab } from './MissionDashboard'
import { Og, type OgName } from '@/components/bureau/og'
import { StateIcon } from '@/components/design/state'
import { useNow } from './useSessionThread'
import type { Activity } from '@/components/bureau/missionBand'

/** Where the explorer stands: the mission's home, one of its views, or a ticket's page. */
export type Place = { kind: 'home' } | { kind: 'view'; view: Exclude<Activity, 'tickets'> } | { kind: 'ticket'; id: string; tab: PeekTab }

const VIEWS: { view: Exclude<Activity, 'tickets'>; icon: OgName }[] = [
  { view: 'feed', icon: 'terminal' },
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

      <div className="min-h-0 flex-1 overflow-hidden bg-white">
        {place.kind === 'home' && <MissionHome mission={m} ctx={ctx} onOpen={(id) => go({ kind: 'ticket', id, tab: 'ticket' })} onNote={() => go({ kind: 'view', view: 'note' })} view={view} />}
        {place.kind === 'view' && <div className="h-full min-h-0">{view(place.view)}</div>}
        {place.kind === 'ticket' &&
          (ticket ? (
            <TicketSheet mission={m} ticket={ticket} ctx={ctx} now={now} tab={place.tab} onTab={(tab) => go({ ...place, tab })} events={events} band={false} />
          ) : (
            <p className="p-4 text-[12.5px] text-[var(--bureau-encre-douce)]">{t('mission.ticketGone')}</p>
          ))}
      </div>

      <DetailsPane mission={m} projectName={ctx.projectName} events={events} now={now} onFeed={() => go({ kind: 'view', view: 'feed' })} onTicket={(id) => go({ kind: 'ticket', id, tab: 'live' })} />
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
 * The Explorer's details pane, under every view: what runs right now — each agent at work, what it does, for how long,
 * a click to its ticket's live page —, and the last file changed. Nothing running: when the mission last moved.
 */
function DetailsPane({ mission: m, projectName, events, now, onFeed, onTicket }: { mission: MissionView; projectName: string; events: TrailEvent[]; now: number; onFeed: () => void; onTicket: (id: string) => void }): React.JSX.Element {
  const running = m.runs.filter((r) => !r.ended_at && !r.parent)
  const mine = events.filter((e) => !e.session || e.session === m.session)
  const lastOf = (call: string): TrailEvent | undefined => [...mine].reverse().find((e) => e.call === call && e.kind !== 'read')
  const lastEdit = [...mine].reverse().find((e) => e.kind === 'edit')
  const last = mine.at(-1)
  return (
    <footer className="bureau-statut flex max-h-[92px] shrink-0 flex-col gap-0.5 overflow-hidden px-3 py-1.5 text-[12px]">
      {running.length === 0 ? (
        <button type="button" onClick={onFeed} className="flex min-w-0 items-center gap-2 text-left text-[var(--bureau-encre-douce)] hover:underline">
          <StateIcon state="pending" size={12} />
          <span className="truncate">{last ? t('mission.details.quiet', { at: new Date(last.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) }) : t('mission.details.nothing')}</span>
        </button>
      ) : (
        running.slice(0, 3).map((r) => {
          const e = lastOf(r.id)
          const x = m.tickets.find((y) => y.id === r.ticket)
          return (
            <button key={r.id} type="button" onClick={() => (x ? onTicket(x.id) : onFeed())} className="flex min-w-0 items-center gap-2 text-left hover:underline">
              <StateIcon state="active" size={12} />
              <b className="shrink-0 font-semibold text-[var(--bureau-encre)]">{r.agent}</b>
              {x && <span className="shrink-0 font-semibold text-[#1f4f8f]">{shortId(projectName, x.number)}</span>}
              <span className="min-w-0 flex-1 truncate text-[var(--bureau-encre-douce)] italic">{e ? (e.kind === 'edit' ? `${t('mission.feedEdit')} ${e.file.split('/').pop()}` : e.description || e.command) : r.description}</span>
              <span className="shrink-0 text-[var(--bureau-encre-pale)] tabular-nums">{Math.max(0, Math.round((now - Date.parse(r.started_at)) / 60000))} min</span>
            </button>
          )
        })
      )}
      {lastEdit && (
        <span className="flex min-w-0 items-center gap-2 text-[var(--bureau-encre-douce)]">
          <Og name="document--pencil" size={12} />
          <span className="truncate">
            {t('mission.details.lastFile', { file: lastEdit.file.split('/').slice(-2).join('/'), at: new Date(lastEdit.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) })}
          </span>
        </span>
      )}
    </footer>
  )
}
