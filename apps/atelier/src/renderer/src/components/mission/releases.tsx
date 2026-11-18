import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../../../shared/entities'
import { awaitingShipments, type MissionReleases as Releases, type ReleaseStage, type ShipmentState, type ShipmentWithTickets } from '../../../../shared/releases'
import { missionTicketTag } from '../../../../shared/missionNumber'
import { t } from '../../../../shared/i18n'
import type { Ctx } from '@/components/mission/types'
import { proofTests } from './releaseProof'
import { byDay, latestAt, releasesOf, standingOf, trackOf, type Release } from './releaseTrack'
import { BellFill, Check, ChevronRight, ExternalLink, GitCommitFill, RocketLaunchFill, X } from '@/components/ui/icons'
import { Pipeline, type PipelineNode, type PipelineState } from '@/components/ui/pipeline'
import { relativeTime } from '../../../../shared/format'
import { StateDot } from '@/components/ui/state-dot'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import { HOUR } from '@/components/conversation/blocks'
import { Tooltip } from '@/components/ui/tooltip'
import { reopenQuestion } from '@/components/question/reopen'
import { WebLink } from '@/components/content/webLink'

/**
 * A mission's releases (Theo, 2026-10-27: the same two shipments told three times, raw proofs): one list, the newest
 * first, a row per shipment — where it went, what it carried, when, the yes it took and its proof in a few words —, its
 * proof as declared, its commit and its links one click away. Only what the release agent declared (release_stages,
 * release_record): nothing guessed from git. With `ticket`, that ticket alone (its panel's Livraison tab).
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
  /** the brain has a question open: the page's banner carries it, with its 'Reply' */
  asking?: boolean
}): React.JSX.Element | null {
  const [r, setR] = useState<Releases | null | undefined>(ctx.releases)
  useEffect(() => {
    if (ctx.releases) return
    let alive = true
    const read = (): void => void window.atelier.mission.releases(m.id).then((x) => alive && setR(x))
    read()
    const timer = setInterval(read, 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [m.id, ctx.releases])
  if (r === undefined) return null
  return <ReleaseList r={r} mission={m} ctx={ctx} ticket={ticket} asking={asking} />
}

const NODE: Record<ShipmentState, PipelineState> = { done: 'done', running: 'running', waiting_person: 'waiting', waiting_external: 'external', failed: 'failed', rolled_back: 'failed' }

/**
 * The releases (Theo, 2026-10-28: the release drawn as a graph was gone, only a list was left): the latest one, and
 * any other still on its way, as a pipeline of its part's stages declared in release.md — where it is, its proofs,
 * the yes it waits for —, top to bottom, a stage's proof, commit and links open under it on a click; the releases before it as
 * the compact list. Only what the release agent declared (release_stages, release_record): nothing guessed from git.
 */
export function ReleaseList({ r, mission: m, ctx, ticket = null, asking = false }: { r: Releases | null; mission: MissionView; ctx: Ctx; ticket?: string | null; asking?: boolean }): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  const idOf = (id: string): string => missionTicketTag(m, id)
  const shipments = (r?.shipments ?? []).filter((s) => !ticket || s.tickets.includes(ticket)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  if (!r || shipments.length === 0) return <EmptyState art="ship">{t(ticket ? 'mission.releases.noneTicket' : 'mission.releases.none')}</EmptyState>
  // The part named only when the project ships more than one.
  const parts = new Set(r.stages.map((s) => s.part)).size
  // The yes still awaited: a ticket shipped or dropped, or a stage passed since, waits on no one (shared/releases.ts).
  const settled = new Set(m.tickets.filter((x) => x.status === 'shipped' || x.status === 'dropped').map((x) => x.id))
  const waits = new Set(awaitingShipments(shipments, (id) => settled.has(id)).map((s) => s.id))
  const all = releasesOf(shipments)
  // Drawn: the latest, and any other not done whose tickets are not all shipped since (a failure redone by another release).
  const drawn = all.filter((x, k) => k === 0 || (standingOf(x, waits) !== 'done' && !x.tickets.every((id) => settled.has(id))))
  const past = all.filter((x) => !drawn.includes(x)).flatMap((x) => x.shipments)
  const waiting = waits.size
  const prsOf = (s: ShipmentWithTickets): { url: string; repo: string; number: number }[] => m.tickets.filter((x) => s.tickets.includes(x.id)).flatMap((x) => x.prs ?? [])
  return (
    <div className="flex flex-col gap-6 px-3 py-3">
      {waiting > 0 && <AwaitingYes count={waiting} asking={asking} ctx={ctx} />}
      {drawn.map((x) => (
        <ReleasePipeline key={x.key} release={x} stages={r.stages} waits={waits} withPart={parts > 1} idOf={idOf} prsOf={prsOf} />
      ))}
      {past.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="px-2 text-sm font-medium text-default">{t('mission.releases.history')}</h3>
          {byDay(past).map(({ day, shipments: list }) => (
            <div key={day} className="flex flex-col gap-1">
              <h4 className="px-2 text-xs font-medium text-subtle">{dayName(day)}</h4>
              <ol className="flex flex-col rounded-card border border-subtle bg-base-low p-1">
                {list.map((s) => (
                  <ShipmentRow
                    key={s.id}
                    s={s}
                    stage={r.stages.find((y) => y.part === s.part && y.key === s.stage)}
                    stale={s.state === 'waiting_person' && !waits.has(s.id)}
                    withPart={parts > 1}
                    idOf={idOf}
                    prs={prsOf(s)}
                    open={open === s.id}
                    onToggle={() => setOpen(open === s.id ? null : s.id)}
                  />
                ))}
              </ol>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

/**
 * The yes the releases wait for, said once over them (Theo, 2026-10-30: « il faut qu'on passe tout le temps par Jarvis »):
 * this page gives no yes — Jarvis asks it in the conversation, with what goes and its proof. Its question already
 * open, a link brings its window back; not yet asked, a link asks Jarvis to.
 */
function AwaitingYes({ count, asking, ctx }: { count: number; asking: boolean; ctx: Ctx }): React.JSX.Element {
  return (
    <div className="flex items-start gap-3 rounded-card bg-input px-3 py-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-warning/18 text-warning-text">
        <BellFill className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium text-default">{t('mission.releases.awaiting', { count })}</span>
        <span className="text-xs text-subtle">{t('mission.releases.viaJarvis')}</span>
      </span>
      {asking ? (
        <Button variant="link" size="inline" type="button" className="mt-1.5 shrink-0 text-xs" onClick={() => reopenQuestion()}>
          {t('mission.releases.seeQuestion')}
        </Button>
      ) : (
        ctx.say && (
          <Button variant="link" size="inline" type="button" className="mt-1.5 shrink-0 text-xs" onClick={() => ctx.say?.(t('mission.releases.askMe'))}>
            {t('mission.releases.askJarvis')}
          </Button>
        )
      )}
    </div>
  )
}

/**
 * One release as its pipeline, on a card as the scenes' (ui/scene.css): what it carries and when over it, then its part's stages in their order (`trackOf`: a
 * retired one only if it reached it, one reached but declared nowhere after them), each the latest shipment of the
 * release there — the last one a rocket, the others a commit —; a stage that ran opens its proof, commit and links
 * under it.
 */
function ReleasePipeline({ release: x, stages, waits, withPart, idOf, prsOf }: { release: Release; stages: ReleaseStage[]; waits: ReadonlySet<string>; withPart: boolean; idOf: (id: string) => string; prsOf: (s: ShipmentWithTickets) => { url: string; repo: string; number: number }[] }): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  const latest = (key: string): ShipmentWithTickets | undefined => latestAt(x, key)
  const track = trackOf(x, stages)
  // The rocket on the last stage release.md declares; on the last one reached when it declares none.
  const last = (track.filter((s) => s.declared && !s.retired).at(-1) ?? track.at(-1))?.key
  const nodes: PipelineNode[] = track.map((st) => {
    const s = latest(st.key)
    const tests = s ? proofTests(s.proof) : null
    // A yes no longer awaited (its stage passed since, its tickets shipped): grey, said so, never amber.
    const stale = s?.state === 'waiting_person' && !waits.has(s.id)
    const state = stale ? 'external' : s ? NODE[s.state] : 'todo'
    return {
      id: st.key,
      label: st.label,
      state,
      icon: st.key === last ? RocketLaunchFill : GitCommitFill,
      status:
        !s ? (st.gate === 'person' ? t('mission.releases.gate.person') : undefined)
        : stale ? t('mission.releases.stale')
        : s.state === 'running' ? t('mission.releases.live', { time: relativeTime(s.started_at) })
        : s.state === 'waiting_person' ? t('mission.releases.gate.person')
        : s.state === 'done' ? when(s.updated_at)
        : t(`mission.releases.state.${s.state}` as Parameters<typeof t>[0]),
      proof: s ? (tests != null ? t('mission.releases.tests', { count: tests }) : s.rollout != null && s.rollout < 100 ? `${s.rollout} %` : shortRef(s.ref) || undefined) : undefined,
      detail: s && open === st.key ? <ShipmentDetails s={s} prs={prsOf(s)} /> : undefined,
    }
  })
  // Its tickets, the numbers in the tooltip when they are counted.
  const tags = x.tickets.map(idOf).filter(Boolean)
  const carried = carriedOf(tags)
  return (
    <section className="flex flex-col gap-3 rounded-card border border-subtle bg-base-low p-3">
      <header className="flex min-w-0 items-baseline gap-2 px-1">
        <h3 className="shrink-0 text-sm font-medium text-default">{t(`mission.releases.standing.${standingOf(x, waits)}`)}</h3>
        <span className="min-w-0 truncate text-xs text-subtle">
          {tags.length > 3 ? (
            <Tooltip label={tags.join(', ')}>
              <span className="cursor-default underline decoration-dotted underline-offset-2">{carried}</span>
            </Tooltip>
          ) : (
            carried
          )}
          {[withPart ? x.part : '', when(x.updated)].filter(Boolean).map((w) => ` · ${w}`)}
        </span>
      </header>
      <Pipeline nodes={nodes} label={t('mission.releases.pipeline')} selected={open} onSelect={(id) => setOpen(open === id || !latest(id) ? null : id)} />
    </section>
  )
}

/** A shipment's mark, 20 px round: a check on green, a cross on red, a turning ring, a dot that waits. */
function StateMark({ state }: { state: ShipmentState }): React.JSX.Element {
  if (state === 'done')
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-success/22 text-success-text">
        <Check className="size-3" />
      </span>
    )
  if (state === 'failed' || state === 'rolled_back')
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-danger/22 text-danger-text">
        <X className="size-3" />
      </span>
    )
  if (state === 'running') return <span aria-hidden className="block size-5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent motion-reduce:animate-none" />
  return (
    <span className="grid size-5 shrink-0 place-items-center">
      <StateDot state={state === 'waiting_person' ? 'attention' : 'neutral'} size="md" />
    </span>
  )
}

/** A commit's hash cut to its first seven signs, as git shows it; any other reference as declared. */
const shortRef = (ref: string): string => (/^[0-9a-f]{12,40}$/.test(ref) ? ref.slice(0, 7) : ref)

const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
/** What a release carried: its tickets' numbers when a few, how many past three (« 8 tickets »). */
const carriedOf = (tags: string[]): string => (tags.length > 3 ? t('mission.releases.tickets', { count: tags.length }) : tags.join(', '))

/** A day of the past releases (`YYYY-MM-DD`, local): today, yesterday, or its date. */
function dayName(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const at = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const ago = Math.round((today.getTime() - at.getTime()) / 86_400_000)
  return ago === 0 ? t('mission.releases.today') : ago === 1 ? t('mission.releases.yesterday') : DAY.format(at)
}

/** Today's hour, or the day. */
const when = (iso: string): string => (new Date(iso).toDateString() === new Date().toDateString() ? HOUR.format(new Date(iso)) : DAY.format(new Date(iso)))

/**
 * One shipment, one row: its mark, where it went as its title, then in grey what it carried, when, the yes it took, its
 * proof in a few words — its state in words only when it isn't done —; a click unfolds the proof as declared, the commit
 * and the links.
 */
function ShipmentRow({ s, stage, stale, withPart, idOf, prs, open, onToggle }: { s: ShipmentWithTickets; stage: ReleaseStage | undefined; /** a yes no longer awaited */ stale: boolean; withPart: boolean; idOf: (id: string) => string; prs: { url: string; repo: string; number: number }[]; open: boolean; onToggle: () => void }): React.JSX.Element {
  const tests = proofTests(s.proof)
  const word = stale ? t('mission.releases.stale') : s.state === 'done' ? '' : t(`mission.releases.state.${s.state}` as Parameters<typeof t>[0])
  const meta = [
    // Its tickets of this mission: another mission's carried along has no name here.
    carriedOf(s.tickets.map(idOf).filter(Boolean)),
    // The day heads its group: the hour alone.
    HOUR.format(new Date(s.updated_at)),
    stage?.gate === 'person' ? t('mission.releases.gate.person') : '',
    tests != null ? t('mission.releases.tests', { count: tests }) : '',
    s.rollout != null && s.rollout < 100 ? `${s.rollout} %` : '',
  ].filter(Boolean)
  const more = s.proof.trim() !== '' || s.ref !== '' || linksOf(s, prs).length > 0
  return (
    <li className="flex flex-col">
      <Pressable onClick={more ? onToggle : undefined} aria-expanded={more ? open : undefined} className={cn('group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-md px-2 py-2 text-left transition-colors duration-120', more && 'hover:bg-hover', open && 'bg-hover')}>
        <StateMark state={stale ? 'waiting_external' : s.state} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-default">
            {stage?.label ?? s.stage}
            {withPart && <span className="font-normal text-subtle"> · {s.part}</span>}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-subtle">
            {word && <span className={cn('shrink-0 font-medium', stale ? '' : s.state === 'waiting_person' ? 'text-warning-text' : s.state === 'failed' || s.state === 'rolled_back' ? 'text-danger-text' : s.state === 'running' ? 'text-accent-text' : '')}>{word}</span>}
            {word && <span aria-hidden>·</span>}
            <span className="min-w-0 truncate">{meta.join(' · ')}</span>
          </span>
        </span>
        {more && <ChevronRight className={cn('size-4 shrink-0 text-muted transition-transform duration-150', open && 'rotate-90')} />}
      </Pressable>
      {open && (
        <div className="pt-1 pr-3 pb-4 pl-10">
          <ShipmentDetails s={s} prs={prs} />
        </div>
      )}
    </li>
  )
}

/** Links the shipment declared, then its tickets' PRs it didn't. */
const linksOf = (s: ShipmentWithTickets, prs: { url: string; repo: string; number: number }[]): { label: string; url: string }[] => [
  ...s.links.map((l) => ({ label: l.label, url: l.url })),
  ...prs.filter((p) => !s.links.some((l) => l.url === p.url)).map((p) => ({ label: `${p.repo.split('/').pop()}#${p.number}`, url: p.url })),
]

/** What a shipment declared, as it is: its proof, its commit (a retry said), its links — opened as the conversation's are. */
function ShipmentDetails({ s, prs }: { s: ShipmentWithTickets; prs: { url: string; repo: string; number: number }[] }): React.JSX.Element {
  const links = linksOf(s, prs)
  return (
    <div className="flex flex-col gap-2.5 text-xs">
      {s.proof.trim() && <p className="leading-relaxed whitespace-pre-wrap text-default">{s.proof.trim()}</p>}
      {s.ref && (
        <p className="text-subtle">
          {t('mission.releases.ref')} <span className="font-mono text-default">{s.ref}</span>
          {s.retries ? ` · ${t('mission.releases.retry')}` : ''}
        </p>
      )}
      {links.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {links.map((l, k) => (
            <WebLink key={`${k}:${l.url}`} href={l.url} className="inline-flex items-center gap-1 text-default underline-offset-2 hover:underline">
              {l.label}
              <ExternalLink className="size-3 text-muted" />
            </WebLink>
          ))}
        </p>
      )}
    </div>
  )
}
