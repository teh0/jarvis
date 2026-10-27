import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { MissionReleases as Releases, ReleaseCell, ReleaseCellState, ReleaseStage, ShipmentWithTickets } from '../../shared/releases'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/design/banner'
import type { Ctx } from './MissionDashboard'
import { PaneEmpty, PaneTitle } from './MissionDashboard'
import { Dot } from './ChatThread'
import { checkToSee, type TicketPr } from '../../shared/pr'
import type { ShipmentLink } from '../../shared/shipmentLinks.mjs'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

/**
 * A mission's releases (langage.md, « Jarvis OS », 2026-10-25, in place of the drawing): rows. The tickets with their
 * PRs; then each part of the project as a group, one row per stage — the ones release.md declares —: its dot and its
 * state word in one hue, the tickets standing there in mono, the latest proof and its links; then every shipment, a
 * row each. What waits on you is the banner, nowhere else in amber — on the page only, a ticket's window under it
 * would say it twice. Only what the release agent declared (release_stages, release_record): nothing guessed from
 * git. With `ticket`, that ticket alone (its window's Livraison tab).
 */
export default function MissionReleases({
  mission: m,
  ctx,
  ticket = null,
  asking = false,
}: {
  mission: MissionView
  ctx: Ctx
  ticket?: string | null
  /** the brain has a question open: the page's banner carries it, with its « Répondre » */
  asking?: boolean
}): React.JSX.Element | null {
  const [r, setR] = useState<Releases | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.mission.releases(m.id).then((x) => alive && setR(x))
    read()
    const timer = setInterval(read, 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [m.id])
  if (r === undefined) return null
  return <ReleaseList r={r} mission={m} ctx={ctx} ticket={ticket} asking={asking} />
}

/** The releases as rows, on what was read (see MissionReleases); the System page gives it a sample. */
export function ReleaseList({ r, mission: m, ctx, ticket = null, asking = false }: { r: Releases | null; mission: MissionView; ctx: Ctx; ticket?: string | null; asking?: boolean }): React.JSX.Element {
  const [all, setAll] = useState(false)
  const idOf = (id: string): string => {
    const x = m.tickets.find((y) => y.id === id)
    return x ? shortId(ctx.projectName, x.number) : id
  }
  const cells = (r?.cells ?? []).filter((c) => !ticket || c.ticket === ticket)
  const shipments = (r?.shipments ?? []).filter((s) => !ticket || s.tickets.includes(ticket)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  if (!r || cells.length === 0) return <PaneEmpty text={t(ticket ? 'mission.releases.noneTicket' : 'mission.releases.none')} />
  const labelOf = (part: string, key: string): string => r.stages.find((x) => x.part === part && x.key === key)?.label ?? key
  const parts = [...new Set(r.stages.map((s) => s.part))]
    .filter((p) => cells.some((c) => c.part === p))
    .map((part) => {
      const stages = r.stages.filter((x) => x.part === part).sort((a, b) => a.position - b.position)
      // A retired stage stays only where a ticket reached it.
      return { part, stages: stages.filter((st) => !st.retired || cells.some((c) => c.part === part && c.cells.some((y) => y.stage === st.key && y.state !== 'todo'))) }
    })
  const tickets = [...new Set(cells.map((c) => c.ticket))]
    .sort((a, b) => (m.tickets.find((x) => x.id === a)?.position ?? 0) - (m.tickets.find((x) => x.id === b)?.position ?? 0))
    .map((id) => ({ id, label: idOf(id), title: m.tickets.find((y) => y.id === id)?.title ?? '', prs: m.tickets.find((y) => y.id === id)?.prs ?? [] }))
  const yours = shipments.filter((x) => x.state === 'waiting_person')
  const shown = all ? shipments : shipments.slice(0, 5)
  const cellOf = (tk: string, part: string, stage: string): ReleaseCell | undefined => cells.find((c) => c.ticket === tk && c.part === part)?.cells.find((y) => y.stage === stage)
  // The furthest stage a ticket reached on a part: where it stands.
  const standsAt = (tk: string, part: string, stages: ReleaseStage[]): number => stages.reduce((k, st, i) => ((cellOf(tk, part, st.key)?.state ?? 'todo') !== 'todo' ? i : k), -1)
  // The latest shipment at each stage: its time, its proof, its links.
  const lastAt = (part: string, key: string): ShipmentWithTickets | undefined =>
    tickets
      .map((x) => cellOf(x.id, part, key)?.shipment)
      .map((id) => (id ? r.shipments.find((s) => s.id === id) : undefined))
      .filter((y): y is ShipmentWithTickets => !!y)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
  const open = ticket
    ? undefined
    : (id: string): void => {
        window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: id }))
      }
  return (
    <div className="flex flex-col py-1">
      {/* A yes awaited that the brain hasn't asked for (Theo, 2026-10-22: « je ne vois pas de fenêtre pour
          répondre »): said so, with a way to have it asked. Once it asks, the page's banner carries the question. */}
      {yours.length > 0 && !ticket && !asking && (
        <Banner
          title={t('mission.releases.waitingPerson', { count: yours.length })}
          detail={`${yours.map((x) => t('mission.releases.yours', { stage: labelOf(x.part, x.stage), part: x.part, tickets: x.tickets.map(idOf).join(', ') })).join(' · ')} — ${t('mission.releases.notAsked')}`}
          action={
            ctx.say && (
              <Button variant="outline" size="xs" onClick={() => ctx.say?.(t('mission.releases.askMe'))}>
                {t('mission.releases.askBrain')}
              </Button>
            )
          }
        />
      )}
      {/* The tickets on their way, with their PRs and where their checks stand (Theo, 2026-10-24: « un bouton pour
          pouvoir consulter le lien des CI ou des PR »). */}
      {!ticket && (
        <section className="flex flex-col pb-2">
          <PaneTitle count={tickets.length}>{t('bureau.tab.tickets')}</PaneTitle>
          {tickets.map((x) => (
            <div key={x.id} className="mx-2 flex min-h-9 min-w-0 items-center gap-2 rounded-control px-2 text-small text-[var(--shell-card-meta)] transition-colors duration-120 hover:bg-shell-hover">
              <button type="button" disabled={!open} onClick={open && (() => open(x.id))} className="flex min-w-0 items-center gap-2 text-left">
                <span className="shrink-0 font-mono">{x.label}</span>
                <span className="min-w-0 truncate text-row text-[var(--reading-foreground)]">{x.title.trim() || t('tickets.untitled')}</span>
              </button>
              <span className="flex-1" />
              <PrLinks prs={x.prs} openUrl={ctx.openInside} />
            </div>
          ))}
        </section>
      )}
      {parts.map(({ part, stages }) => (
        <section key={part} className="flex flex-col pb-2">
          <PaneTitle>{part}</PaneTitle>
          {stages.map((st) => {
            const here = tickets
              .map((x) => ({ x, c: cellOf(x.id, part, st.key), standing: standsAt(x.id, part, stages) === stages.indexOf(st) }))
              .filter(({ c }) => c && c.state !== 'todo')
            const now = mostUrgent(here.filter((h) => h.standing).map((h) => h.c!.state))
            const s: ReleaseCellState = here.length === 0 ? 'todo' : now === 'todo' ? 'done' : now
            const last = lastAt(part, st.key)
            const rollout = here.find((h) => h.standing && h.c?.rollout != null && h.c.rollout < 100)?.c?.rollout
            return <StageRow key={st.key} stage={st} state={s} rollout={rollout ?? null} here={here.map((h) => ({ label: h.x.label, standing: h.standing }))} last={last} openUrl={ctx.openInside} />
          })}
        </section>
      ))}
      {shipments.length > 0 && (
        <section className="flex flex-col pb-2">
          <PaneTitle count={shipments.length}>{t('mission.releases.history')}</PaneTitle>
          {shown.map((x) => (
            <Shipment key={x.id} s={x} stage={r.stages.find((y) => y.part === x.part && y.key === x.stage)} idOf={idOf} ctx={ctx} />
          ))}
          {shipments.length > 5 && (
            <button type="button" onClick={() => setAll((a) => !a)} className="self-start px-4 py-1 text-small font-medium text-[var(--shell-card-meta)] transition-colors duration-120 hover:text-[var(--strong-foreground)]">
              {all ? t('mission.releases.less') : t('mission.releases.all', { count: shipments.length })}
            </button>
          )}
        </section>
      )}
    </div>
  )
}

/** A shipment's state in the closed vocabulary: its dot, the word that says it here, the hue of that word. */
function stateOf(s: ReleaseCellState): { dot: React.ComponentProps<typeof Dot>['state']; word: string; hue: string } {
  const word = s === 'todo' ? t('design.state.pending') : t(`mission.releases.state.${s}` as Parameters<typeof t>[0])
  switch (s) {
    case 'done':
      return { dot: 'success', word, hue: 'text-state-success-text' }
    case 'running':
      return { dot: 'active', word, hue: 'text-state-active-text' }
    case 'waiting_person':
      return { dot: 'attention', word, hue: 'text-state-attention-text' }
    case 'failed':
    case 'rolled_back':
      return { dot: 'danger', word, hue: 'text-state-danger-text' }
    case 'waiting_external':
      return { dot: 'neutral', word, hue: 'text-[var(--bureau-ink-muted)]' }
    default:
      return { dot: 'todo', word, hue: 'text-[var(--bureau-ink-faint)]' }
  }
}

/** Where several tickets stand at once, the one that matters most first: what waits on you, then what broke… */
const URGENCY: ReleaseCellState[] = ['waiting_person', 'failed', 'running', 'waiting_external', 'rolled_back', 'done']
const mostUrgent = (states: ReleaseCellState[]): ReleaseCellState => URGENCY.find((u) => states.includes(u)) ?? 'todo'

/**
 * One stage of a part, one row: its dot and its label, its gate when it isn't automatic, its state word in its hue,
 * the tickets standing there (the ones that went on, paler), the latest proof with its time, its links.
 */
function StageRow({ stage: st, state: s, rollout, here, last, openUrl }: { stage: ReleaseStage; state: ReleaseCellState; rollout: number | null; here: { label: string; standing: boolean }[]; last: ShipmentWithTickets | undefined; openUrl: (url: string) => void }): React.JSX.Element {
  const { dot, word, hue } = stateOf(s)
  return (
    <div className="mx-2 flex min-w-0 items-start gap-3 rounded-control px-2 py-2 transition-colors duration-120 hover:bg-shell-hover" title={last ? [last.ref, last.proof].filter(Boolean).join(' · ') : undefined}>
      <Dot state={dot} className={cn('mt-[7px]', s === 'running' && 'animate-pulse motion-reduce:animate-none')} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className={cn('shrink-0 text-row font-medium', s === 'todo' ? 'text-[var(--shell-card-meta)]' : 'text-[var(--strong-foreground)]')}>{st.label}</span>
          <span className={cn('shrink-0 text-small font-medium', hue)}>{rollout != null ? `${word} · ${rollout} %` : word}</span>
          {st.gate !== 'auto' && <span className="shrink-0 text-small text-[var(--shell-card-meta)]">{t(`mission.releases.gate.${st.gate}` as Parameters<typeof t>[0])}</span>}
          {st.irreversible === 1 && <span className="shrink-0 text-small text-[var(--shell-card-meta)]">{t('mission.releases.irreversible')}</span>}
        </span>
        {(here.length > 0 || last) && (
          <span className="flex min-w-0 items-center gap-1.5 text-small text-[var(--shell-card-meta)]">
            {here.map((h) => (
              <span key={h.label} className={cn('shrink-0 font-mono', h.standing && 'text-[var(--reading-foreground)]')}>
                {h.label}
              </span>
            ))}
            {last && <span className="min-w-0 truncate">{[time(last.updated_at), last.proof].filter(Boolean).join(' · ')}</span>}
          </span>
        )}
      </span>
      {/* What the release agent declared about it (the PR, the CI run, the deployment, the build…): one click away. */}
      {last && last.links.length > 0 && <Links links={last.links} openUrl={openUrl} />}
    </div>
  )
}

/** A ticket's PRs, each with its checks page beside it: the PR, and the run GitHub gave for its checks, never an address made up. */
function PrLinks({ prs, openUrl }: { prs: TicketPr[]; openUrl: (url: string) => void }): React.JSX.Element | null {
  if (prs.length === 0) return null
  return (
    <span className="flex shrink-0 items-center gap-2">
      {prs.slice(0, 2).map((pr) => {
        const run = checkToSee(pr.checks)
        return (
          <span key={pr.url} className="flex items-center gap-2">
            <LinkText label={`${pr.repo.split('/').pop()}#${pr.number}`} title={t('mission.releases.openPr')} onClick={() => openUrl(pr.url)} />
            {run && (
              <LinkText
                label={`${t('mission.releases.ci')} ${pr.ci === 'green' ? '✓' : pr.ci === 'red' ? '✗' : '…'}`}
                className={pr.ci === 'green' ? 'text-state-success-text' : pr.ci === 'red' ? 'text-state-danger-text' : undefined}
                title={`${t(`mission.releases.ciState.${pr.ci || 'none'}` as Parameters<typeof t>[0])} — ${pr.checks.map((c) => `${c.state === 'green' ? '✓' : c.state === 'red' ? '✗' : '…'} ${c.name}`).join(', ')}`}
                onClick={() => openUrl(run.url)}
              />
            )}
          </span>
        )
      })}
    </span>
  )
}

/** A quiet link in a row: mono grey, lit under the pointer; it opens in Jarvis's browser. */
function LinkText({ label, title, onClick, className }: { label: string; title: string; onClick: () => void; className?: string }): React.JSX.Element {
  return (
    <button type="button" title={title} onClick={onClick} className={cn('h-6 shrink-0 rounded-[6px] bg-shell-raised px-2 text-small font-medium text-[var(--reading-foreground)] transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--shell-raised),white_6%)] hover:text-[var(--strong-foreground)]', className)}>
      {label}
    </button>
  )
}

/**
 * A shipment's links on one row: two at most, the rest behind « +n », which lists them all. Each says its declared
 * label; its address shows on hover.
 */
function Links({ links, openUrl }: { links: ShipmentLink[]; openUrl: (url: string) => void }): React.JSX.Element {
  const shown = links.length > 2 ? links.slice(0, 2) : links
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {shown.map((l, k) => (
        <LinkText key={`${k}:${l.url}`} label={l.label} title={l.url} onClick={() => openUrl(l.url)} />
      ))}
      {links.length > shown.length && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" title={t('mission.releases.allLinks')} className="h-6 shrink-0 rounded-[6px] px-1.5 text-small font-medium text-[var(--shell-card-meta)] transition-colors duration-120 hover:bg-shell-hover hover:text-[var(--strong-foreground)]">
              +{links.length - shown.length}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-w-72">
            {links.map((l, k) => (
              <DropdownMenuItem key={`${k}:${l.url}`} title={l.url} onSelect={() => openUrl(l.url)}>
                <span className="truncate">{l.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </span>
  )
}

/** Today's hour, or the day. */
function time(iso: string): string {
  const at = new Date(iso)
  return at.toDateString() === new Date().toDateString()
    ? at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : at.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** One shipment of the history, a row: when, its dot, where, carrying what, its state word, its proof, its links. */
function Shipment({ s, stage, idOf, ctx }: { s: ShipmentWithTickets; stage: ReleaseStage | undefined; idOf: (id: string) => string; ctx: Ctx }): React.JSX.Element {
  const { dot, word, hue } = stateOf(s.state)
  return (
    <div className="mx-2 flex min-w-0 items-start gap-3 rounded-control px-2 py-2 transition-colors duration-120 hover:bg-shell-hover">
      <Dot state={dot} className="mt-[7px]" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="shrink-0 text-row font-medium text-[var(--strong-foreground)]">
            {s.part} › {stage?.label ?? s.stage}
          </span>
          <span className={cn('shrink-0 text-small font-medium', hue)}>{s.rollout != null ? `${word} · ${s.rollout} %` : word}</span>
          <span className="shrink-0 text-small text-[var(--shell-card-meta)]">{time(s.updated_at)}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-small text-[var(--shell-card-meta)]">
          <span className="shrink-0 font-mono">{s.tickets.map(idOf).join(', ')}</span>
          {s.ref && <span className="shrink-0 font-mono">· {s.ref}</span>}
          <span className="min-w-0 truncate">
            {s.proof && `· ${s.proof}`}
            {s.retries && ` · ${t('mission.releases.retry')}`}
          </span>
        </span>
      </span>
      {s.links.length > 0 && <Links links={s.links} openUrl={ctx.openInside} />}
    </div>
  )
}
