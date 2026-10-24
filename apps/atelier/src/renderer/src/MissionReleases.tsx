import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { MissionReleases as Releases, ReleaseCell, ReleaseCellState, ReleaseStage, ShipmentWithTickets, TicketRelease } from '../../shared/releases'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/design/banner'
import { Canvas } from '@/components/design/canvas'
import { Box, Database, LayoutDashboard, Server, Smartphone, Zap } from '@/components/design/icons'
import { Ident } from '@/components/design/misc'
import { StateLabel, type StateName } from '@/components/design/state'
import type { Ctx } from './MissionDashboard'
import { Og, type OgName } from '@/components/bureau/og'
import { checkToSee, type TicketPr } from '../../shared/pr'
import type { ShipmentLink } from '../../shared/shipmentLinks.mjs'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PaneEmpty } from './MissionDashboard'

/**
 * A mission's releases, as the old release drawing showed its way to production (Theo, 2026-10-22: « en graph comme
 * on avait avant pour un ticket », « pour tous les tickets »), on its motifs (docs/design/langage.md, « Livraison »):
 * the tickets on top, each part of the project below as a column of its stages — the ones release.md declares —,
 * a done link green and drawn once, a working one flowing, one not reached yet dotted; a stage nobody reached, half
 * faded. What waits on you is the banner and its card, nowhere else in amber — the banner on the page only, a
 * ticket's window under it would say it twice. Then every shipment with its proof.
 * Only what the release agent declared (release_stages, release_record): nothing guessed from git. With `ticket`,
 * that ticket alone (its window's Livraison tab).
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
  const [all, setAll] = useState(false)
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
  const idOf = (id: string): string => {
    const x = m.tickets.find((y) => y.id === id)
    return x ? shortId(ctx.projectName, x.number) : id
  }
  const cells = (r?.cells ?? []).filter((c) => !ticket || c.ticket === ticket)
  const shipments = (r?.shipments ?? []).filter((s) => !ticket || s.tickets.includes(ticket)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  if (!r || cells.length === 0)
    return <PaneEmpty icon="rocket" text={t(ticket ? 'mission.releases.noneTicket' : 'mission.releases.none')} />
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
  return (
    <div className="flex flex-col">
      {/* A yes awaited that the brain hasn't asked for (Theo, 2026-10-22: « je ne vois pas de fenêtre pour
          répondre »): said so, with a way to have it asked. Once it asks, the page's banner carries the question. */}
      {yours.length > 0 && !ticket && !asking && (
        <Banner
          title={t('mission.releases.waitingPerson', { count: yours.length })}
          detail={`${yours.map((x) => t('mission.releases.yours', { stage: labelOf(x.part, x.stage), part: x.part, tickets: x.tickets.map(idOf).join(', ') })).join(' · ')} — ${t('mission.releases.notAsked')}`}
          action={
            ctx.say && (
              <Button size="sm" className="h-7 text-ui" onClick={() => ctx.say?.(t('mission.releases.askMe'))}>
                {t('mission.releases.askBrain')}
              </Button>
            )
          }
        />
      )}
      <Path
        tickets={tickets}
        parts={parts}
        cells={cells}
        shipment={(id) => r.shipments.find((x) => x.id === id)}
        open={ticket ? undefined : (id) => window.dispatchEvent(new CustomEvent('jarvis:open-ticket', { detail: id }))}
        openUrl={ctx.openInside}
      />
      <section className="flex flex-col gap-2 px-4 pt-2 pb-5">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--bureau-encre-section)]"><Og name="clock-history" size={14} />{t('mission.releases.history')}</span>
        <div className="flex flex-col overflow-hidden rounded-[var(--bureau-r-controle)] border border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)]">
          {shown.map((x) => (
            <Shipment key={x.id} s={x} stage={r.stages.find((y) => y.part === x.part && y.key === x.stage)} idOf={idOf} ctx={ctx} />
          ))}
        </div>
        {shipments.length > 5 && (
          <button type="button" onClick={() => setAll((a) => !a)} className="self-start text-note text-muted-foreground text-[var(--bureau-lien)] hover:underline">
            {all ? t('mission.releases.less') : t('mission.releases.all', { count: shipments.length })}
          </button>
        )}
      </section>
    </div>
  )
}

/** A shipment's state in the closed vocabulary (state.tsx), with the word that says it here. */
function stateOf(s: ReleaseCellState): { state: StateName; word: string } {
  const word = s === 'todo' ? t('design.state.pending') : t(`mission.releases.state.${s}` as Parameters<typeof t>[0])
  const state: StateName =
    s === 'done' ? 'done' : s === 'running' ? 'active' : s === 'waiting_person' ? 'waitingOnYou' : s === 'failed' ? 'error' : s === 'rolled_back' ? 'stopped' : 'pending'
  return { state, word }
}

/** Where several tickets stand at once, the one that matters most first: what waits on you, then what broke… */
const URGENCY: ReleaseCellState[] = ['waiting_person', 'failed', 'running', 'waiting_external', 'rolled_back', 'done']
const mostUrgent = (states: ReleaseCellState[]): ReleaseCellState => URGENCY.find((u) => states.includes(u)) ?? 'todo'

/** A part's icon, from what it is called. */
function partIcon(name: string): typeof Box {
  const n = name.toLowerCase()
  if (/supabase|base|database|migration|sql|db\b/.test(n)) return Database
  if (/edge/.test(n)) return Zap
  if (/api|function|server|backend/.test(n)) return Server
  if (/app|mobile|ios|android/.test(n)) return Smartphone
  if (/bo\b|back-office|backoffice|admin|web|site|dashboard/.test(n)) return LayoutDashboard
  return Box
}

/** The drawing's measures: cards of one width whatever the room — the board moves, nothing squeezes. */
const CARD_W = 236
const GAP = 14
const COL_GAP = 40
const STEP = 36
const FORK = 56
const H_TICKET = 96
const H_PART = 22
const H_STAGE = 78
/** A stage card one row taller when some stage of the board has links to show. */
const H_STAGE_LINKS = 100

/** A curve down from one card's bottom to another's top. */
const down = (x1: number, y1: number, x2: number, y2: number): string => {
  const dy = (y2 - y1) * 0.5
  return `M${x1} ${y1} C${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`
}

type Edge = 'done' | 'active' | 'wait' | 'idle' | 'error'
const edgeOf = (s: ReleaseCellState): Edge =>
  s === 'done' ? 'done' : s === 'running' ? 'active' : s === 'waiting_person' ? 'wait' : s === 'failed' || s === 'rolled_back' ? 'error' : 'idle'

/**
 * The way to production, top to bottom on a board: the tickets, then each part with its stages one under the other.
 * Each stage card says its state (icon + word), the tickets standing there — the ones that went on, in gray — and
 * the latest proof.
 */
function Path({
  tickets,
  parts,
  cells,
  shipment,
  open,
  openUrl,
}: {
  tickets: { id: string; label: string; title: string; prs: TicketPr[] }[]
  parts: { part: string; stages: ReleaseStage[] }[]
  cells: TicketRelease[]
  shipment: (id: string) => ShipmentWithTickets | undefined
  /** a ticket card clicked: its window */
  open?: (id: string) => void
  /** a link of the drawing — a PR, its checks, a deploy —, in Jarvis's browser */
  openUrl: (url: string) => void
}): React.JSX.Element {
  const cellOf = (ticket: string, part: string, stage: string): ReleaseCell | undefined =>
    cells.find((c) => c.ticket === ticket && c.part === part)?.cells.find((y) => y.stage === stage)
  // The furthest stage a ticket reached on a part: where it stands.
  const standsAt = (ticket: string, part: string, stages: ReleaseStage[]): number =>
    stages.reduce((k, st, i) => ((cellOf(ticket, part, st.key)?.state ?? 'todo') !== 'todo' ? i : k), -1)

  // The tickets in rows as wide as the parts (two at least), centered; the parts side by side under them.
  const perRow = Math.max(2, parts.length)
  const rowCount = Math.min(perRow, tickets.length)
  const ticketsW = rowCount * CARD_W + (rowCount - 1) * GAP
  const partsW = parts.length * CARD_W + (parts.length - 1) * COL_GAP
  const W = Math.max(ticketsW, partsW)
  const ticketAt = tickets.map((_, i) => {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, tickets.length - row * perRow)
    const left = (W - (inRow * CARD_W + (inRow - 1) * GAP)) / 2
    return { x: left + (i % perRow) * (CARD_W + GAP), y: row * (H_TICKET + GAP) }
  })
  const top = Math.ceil(tickets.length / perRow) * (H_TICKET + GAP) - GAP + FORK
  const colX = (j: number): number => (W - partsW) / 2 + j * (CARD_W + COL_GAP)
  // The latest shipment at each stage: its time, its proof, its links.
  const lastAt = (part: string, key: string): ShipmentWithTickets | undefined =>
    tickets
      .map((x) => cellOf(x.id, part, key)?.shipment)
      .map((id) => (id ? shipment(id) : undefined))
      .filter((y): y is ShipmentWithTickets => !!y)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
  const hStage = parts.some((p) => p.stages.some((st) => (lastAt(p.part, st.key)?.links.length ?? 0) > 0)) ? H_STAGE_LINKS : H_STAGE
  const stageY = (k: number): number => top + H_PART + k * (hStage + STEP)
  const H = Math.max(0, ...parts.map((p) => stageY(p.stages.length) - STEP))
  const mid = CARD_W / 2

  const edge = (d: string, kind: Edge, key: string): React.JSX.Element => (
    <path
      key={key}
      d={d}
      pathLength={kind === 'done' ? 1 : undefined}
      fill="none"
      strokeWidth={kind === 'idle' ? 1 : 1.75}
      className={cn(
        kind === 'done' && 'trajet-trace stroke-etat-succes/70',
        kind === 'active' && 'trajet-flux stroke-etat-actif',
        kind === 'wait' && 'trajet-flux stroke-etat-attention',
        kind === 'error' && 'stroke-etat-danger',
        kind === 'idle' && 'stroke-border',
      )}
      strokeDasharray={kind === 'idle' ? '3 4' : undefined}
    />
  )

  return (
    <div className="mx-4 my-3 flex border" style={{ height: Math.min(H + 96, 640) }}>
      <Canvas width={W} height={H} className="flex-1">
        <div className="relative" style={{ width: W, height: H }}>
          <svg width={W} height={H} className="absolute inset-0 overflow-visible">
            {/* From each ticket down to each part it touches. */}
            {tickets.flatMap((x, i) =>
              parts.map((p, j) =>
                cells.some((c) => c.ticket === x.id && c.part === p.part)
                  ? edge(
                      down(ticketAt[i].x + mid, ticketAt[i].y + H_TICKET, colX(j) + mid, top),
                      edgeOf(cellOf(x.id, p.part, p.stages[0]?.key ?? '')?.state ?? 'todo'),
                      `${x.id}:${p.part}`,
                    )
                  : null,
              ),
            )}
            {/* From a stage to the next: as the tickets that reached the next one went. */}
            {parts.flatMap((p, j) =>
              p.stages.slice(1).map((st, k) =>
                edge(
                  `M${colX(j) + mid} ${stageY(k) + hStage} L${colX(j) + mid} ${stageY(k + 1)}`,
                  edgeOf(mostUrgent(tickets.map((x) => cellOf(x.id, p.part, st.key)?.state ?? 'todo'))),
                  `${p.part}:${st.key}`,
                ),
              ),
            )}
          </svg>

          {tickets.map((x, i) => (
            // Its PRs at its foot, each with where its checks stand, a click away (Theo, 2026-10-24: « un bouton pour
            // pouvoir consulter le lien des CI ou des PR »): the PR, and its checks page beside it.
            <div
              key={x.id}
              className="absolute flex flex-col gap-1 overflow-hidden border bg-surface-panneau px-3 py-2 text-left shadow-sm"
              style={{ left: ticketAt[i].x, top: ticketAt[i].y, width: CARD_W, height: H_TICKET }}
            >
              <button type="button" disabled={!open} onClick={open && (() => open(x.id))} className={cn('flex min-w-0 flex-col gap-1 text-left', open && 'cursor-pointer hover:underline')}>
                <Ident>{x.label}</Ident>
                <span className="line-clamp-2 text-ui leading-[18px]">{x.title.trim() || t('tickets.untitled')}</span>
              </button>
              {x.prs.length > 0 && (
                <span className="mt-auto flex min-w-0 flex-wrap items-center gap-1">
                  {x.prs.slice(0, 2).map((pr) => (
                    <span key={pr.url} className="flex items-center gap-0.5">
                      <LinkButton icon="application-export" label={`${pr.repo.split('/').pop()}#${pr.number}`} title={t('mission.releases.openPr')} onClick={() => openUrl(pr.url)} />
                      {(() => {
                        // The run GitHub gave for its checks, the failing one first: never an address made up.
                        const run = checkToSee(pr.checks)
                        return run ? (
                          <LinkButton
                            icon={pr.ci === 'green' ? 'tick' : pr.ci === 'red' ? 'cross' : 'hourglass'}
                            label={t('mission.releases.ci')}
                            title={`${t(`mission.releases.ciState.${pr.ci || 'none'}` as Parameters<typeof t>[0])} — ${pr.checks.map((c) => `${c.state === 'green' ? '✓' : c.state === 'red' ? '✗' : '…'} ${c.name}`).join(', ')}`}
                            onClick={() => openUrl(run.url)}
                          />
                        ) : null
                      })()}
                    </span>
                  ))}
                </span>
              )}
            </div>
          ))}

          {parts.map(({ part, stages }, j) => {
            const Icon = partIcon(part)
            return (
              <div key={part}>
                <span
                  className="absolute flex items-start justify-center gap-1.5 text-note text-muted-foreground"
                  style={{ left: colX(j), top, width: CARD_W, height: H_PART }}
                >
                  <Icon className="size-3.5 shrink-0 translate-y-[2px]" />
                  <span className="truncate">{part}</span>
                </span>
                {stages.map((st, k) => {
                  const here = tickets
                    .map((x) => ({ x, c: cellOf(x.id, part, st.key), standing: standsAt(x.id, part, stages) === k }))
                    .filter(({ c }) => c && c.state !== 'todo')
                  const now = mostUrgent(here.filter((h) => h.standing).map((h) => h.c!.state))
                  const s: ReleaseCellState = here.length === 0 ? 'todo' : now === 'todo' ? 'done' : now
                  const { state, word } = stateOf(s)
                  const last = lastAt(part, st.key)
                  const rollout = here.find((h) => h.standing && h.c?.rollout != null && h.c.rollout < 100)?.c?.rollout
                  return (
                    <div
                      key={st.key}
                      title={last ? [last.ref, last.proof].filter(Boolean).join(' · ') : undefined}
                      className={cn(
                        'absolute flex flex-col justify-center gap-1 overflow-hidden border bg-surface-panneau px-3 py-2 shadow-sm',
                        s === 'waiting_person' && 'border-etat-attention/70 bg-etat-attention-fond ring-2 ring-etat-attention/25',
                        (s === 'failed' || s === 'rolled_back') && 'border-etat-danger/60',
                        s === 'running' && 'border-etat-actif/60',
                        s === 'todo' && 'border-dashed bg-surface-panneau/60 opacity-60 shadow-none',
                      )}
                      style={{ left: colX(j), top: stageY(k), width: CARD_W, height: hStage }}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-ui font-medium">{st.label}</span>
                        {st.irreversible === 1 && <span className="shrink-0 text-[11px] text-[var(--bureau-encre-pale)]">{t('mission.releases.irreversible')}</span>}
                        {st.gate !== 'auto' && (
                          <span className="shrink-0 text-[11px] text-[var(--bureau-encre-pale)]">{t(`mission.releases.gate.${st.gate}` as Parameters<typeof t>[0])}</span>
                        )}
                      </span>
                      <span className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap">
                        <StateLabel state={state} label={rollout != null ? `${word} · ${rollout} %` : word} muted={s === 'todo'} />
                        {here.map(({ x, standing }) => (
                          <span key={x.id} className={cn('text-[12px] font-semibold', standing ? 'text-foreground' : 'text-muted-foreground/60')}>
                            {x.label}
                          </span>
                        ))}
                      </span>
                      <span className="truncate text-[11px] text-[var(--bureau-encre-pale)]">{last ? [time(last.updated_at), last.proof].filter(Boolean).join(' · ') : ' '}</span>
                      {/* What the release agent declared about it (the PR, the CI run, the deployment, the build…): one click away. */}
                      {last && last.links.length > 0 && <Links links={last.links} openUrl={openUrl} />}
                      {s === 'running' && (
                        <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-etat-actif/15">
                          <span className="phase-en-cours absolute inset-y-0 left-0 w-1/3 bg-etat-actif" />
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </Canvas>
    </div>
  )
}

/** A small toolbar button of the era, for a link of the drawing. */
function LinkButton({ icon, label, title, onClick, shrink = false }: { icon: OgName; label: string; title: string; onClick: () => void; shrink?: boolean }): React.JSX.Element {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn('bureau-outil flex h-5 items-center gap-1 px-1.5 text-[11px] text-[var(--bureau-lien)]', shrink ? 'min-w-0' : 'shrink-0')}
    >
      <Og name={icon} size={12} className="shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  )
}

/** A link's icon, by the kind the release agent declared; an old untyped link, the globe. */
const LINK_ICON: Record<ShipmentLink['kind'], OgName> = {
  pr: 'application-export',
  ci: 'traffic-light',
  deploy: 'rocket',
  build: 'hammer-screwdriver',
  release: 'flag-green',
  monitor: 'chart',
  other: 'globe',
}

/**
 * A shipment's links on one line of a stage card: two at most, the rest behind « +n », which lists them all.
 * Each says its declared label; its address shows on hover.
 */
function Links({ links, openUrl }: { links: ShipmentLink[]; openUrl: (url: string) => void }): React.JSX.Element {
  const shown = links.length > 2 ? links.slice(0, 2) : links
  return (
    <span className="flex min-w-0 items-center gap-1">
      {shown.map((l) => (
        <LinkButton key={l.url} icon={LINK_ICON[l.kind]} label={l.label} title={l.url} onClick={() => openUrl(l.url)} shrink />
      ))}
      {links.length > shown.length && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" title={t('mission.releases.allLinks')} className="bureau-outil flex h-5 shrink-0 items-center px-1.5 text-[11px] text-[var(--bureau-lien)]">
              +{links.length - shown.length}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-w-72">
            {links.map((l) => (
              <DropdownMenuItem key={l.url} title={l.url} onSelect={() => openUrl(l.url)}>
                <Og name={LINK_ICON[l.kind]} size={14} />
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

/** One shipment of the history, a reminder in gray: when, where, carrying what, its state, and its proof. */
function Shipment({ s, stage, idOf, ctx }: { s: ShipmentWithTickets; stage: ReleaseStage | undefined; idOf: (id: string) => string; ctx: Ctx }): React.JSX.Element {
  const { state, word } = stateOf(s.state)
  return (
    <div className="grid grid-cols-[52px_minmax(0,1fr)_auto] items-baseline gap-3 border-t px-3 py-2 first:border-t-0">
      <span className="text-[11px] text-[var(--bureau-encre-pale)] tabular-nums">{time(s.updated_at)}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-ui">
          {s.part} · {stage?.label ?? s.stage}
          <span className="text-[12px] text-[var(--bureau-encre-douce)]"> {s.tickets.map(idOf).join(', ')}</span>
          {s.rollout != null && <span className="text-muted-foreground"> · {s.rollout} %</span>}
        </span>
        <span className="text-[11px] break-words text-[var(--bureau-encre-pale)]">
          {[s.ref, s.proof].filter(Boolean).join(' · ')}
          {s.retries && ` · ${t('mission.releases.retry')}`}
        </span>
        {s.links.length > 0 && (
          <span className="flex flex-wrap items-center gap-1 pt-0.5">
            {s.links.map((l) => (
              <LinkButton key={l.url} icon={LINK_ICON[l.kind]} label={l.label} title={l.url} onClick={() => ctx.openInside(l.url)} />
            ))}
          </span>
        )}
      </span>
      <StateLabel state={state} label={word} muted />
    </div>
  )
}
