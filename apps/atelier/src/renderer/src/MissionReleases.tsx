import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { MissionReleases as Releases, ReleaseStage, ShipmentState, ShipmentWithTickets } from '../../shared/releases'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import type { Ctx } from './MissionDashboard'
import { PaneEmpty } from './MissionDashboard'
import { proofTests } from './releaseProof'
import { Check, ChevronRight, ExternalLink, X } from '@/components/design/icons'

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

/** The releases as one list, on what was read (see MissionReleases); the System page gives it a sample. */
export function ReleaseList({ r, mission: m, ctx, ticket = null, asking = false }: { r: Releases | null; mission: MissionView; ctx: Ctx; ticket?: string | null; asking?: boolean }): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  const idOf = (id: string): string => {
    const x = m.tickets.find((y) => y.id === id)
    return x ? shortId(ctx.projectName, x.number) : ''
  }
  const shipments = (r?.shipments ?? []).filter((s) => !ticket || s.tickets.includes(ticket)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  if (!r || shipments.length === 0) return <PaneEmpty text={t(ticket ? 'mission.releases.noneTicket' : 'mission.releases.none')} />
  // The part named only when the project ships more than one.
  const parts = new Set(r.stages.map((s) => s.part)).size
  return (
    <ol className="flex flex-col px-3 py-1">
      {shipments.map((s) => (
        <ShipmentRow
          key={s.id}
          s={s}
          stage={r.stages.find((y) => y.part === s.part && y.key === s.stage)}
          withPart={parts > 1}
          idOf={idOf}
          prs={m.tickets.filter((x) => s.tickets.includes(x.id)).flatMap((x) => x.prs ?? [])}
          open={open === s.id}
          onToggle={() => setOpen(open === s.id ? null : s.id)}
          ctx={ctx}
          ask={!asking && s.state === 'waiting_person' && !!ctx.say}
        />
      ))}
    </ol>
  )
}

/** A shipment's mark, 20 px round: a check on green, a cross on red, a turning ring, a dot that waits. */
function StateMark({ state }: { state: ShipmentState }): React.JSX.Element {
  if (state === 'done')
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--state-success)_22%,transparent)] text-state-success-text">
        <Check className="size-3" />
      </span>
    )
  if (state === 'failed' || state === 'rolled_back')
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--state-danger)_22%,transparent)] text-state-danger-text">
        <X className="size-3" />
      </span>
    )
  if (state === 'running') return <span aria-hidden className="block size-5 shrink-0 animate-spin rounded-full border-2 border-[color-mix(in_oklab,var(--state-active)_25%,transparent)] border-t-[var(--state-active)] motion-reduce:animate-none" />
  return (
    <span className="grid size-5 shrink-0 place-items-center">
      <i aria-hidden className="block size-2 rounded-full" style={{ background: state === 'waiting_person' ? 'var(--state-attention)' : 'var(--shell-card-line-strong)' }} />
    </span>
  )
}

const DAY = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const HOUR = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
/** Today's hour, or the day. */
const when = (iso: string): string => (new Date(iso).toDateString() === new Date().toDateString() ? HOUR.format(new Date(iso)) : DAY.format(new Date(iso)))

/**
 * One shipment, one row: its mark, where it went as its title, then in grey what it carried, when, the yes it took, its
 * proof in a few words — its state in words only when it isn't done —; a click unfolds the proof as declared, the commit
 * and the links.
 */
function ShipmentRow({ s, stage, withPart, idOf, prs, open, onToggle, ctx, ask }: { s: ShipmentWithTickets; stage: ReleaseStage | undefined; withPart: boolean; idOf: (id: string) => string; prs: { url: string; repo: string; number: number }[]; open: boolean; onToggle: () => void; ctx: Ctx; ask: boolean }): React.JSX.Element {
  const tests = proofTests(s.proof)
  const word = s.state === 'done' ? '' : t(`mission.releases.state.${s.state}` as Parameters<typeof t>[0])
  const meta = [
    // Its tickets of this mission: another mission's carried along has no name here.
    s.tickets.map(idOf).filter(Boolean).join(', '),
    when(s.updated_at),
    stage?.gate === 'person' ? t('mission.releases.gate.person') : '',
    tests != null ? t('mission.releases.tests', { count: tests }) : '',
    s.rollout != null && s.rollout < 100 ? `${s.rollout} %` : '',
  ].filter(Boolean)
  // Links the shipment declared, then its tickets' PRs it didn't.
  const links = [...s.links.map((l) => ({ label: l.label, url: l.url })), ...prs.filter((p) => !s.links.some((l) => l.url === p.url)).map((p) => ({ label: `${p.repo.split('/').pop()}#${p.number}`, url: p.url }))]
  const more = s.proof.trim() !== '' || s.ref !== '' || links.length > 0
  return (
    <li className="flex flex-col">
      <button type="button" onClick={more ? onToggle : undefined} aria-expanded={more ? open : undefined} className={cn('group flex min-h-14 w-full min-w-0 items-center gap-3 rounded-[8px] px-2 py-2 text-left transition-colors duration-120', more && 'hover:bg-shell-hover', open && 'bg-shell-hover')}>
        <StateMark state={s.state} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-row font-medium text-[var(--strong-foreground)]">
            {stage?.label ?? s.stage}
            {withPart && <span className="font-normal text-[var(--shell-card-meta)]"> · {s.part}</span>}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-small text-[var(--shell-card-meta)]">
            {word && <span className={cn('shrink-0 font-medium', s.state === 'waiting_person' ? 'text-state-attention-text' : s.state === 'failed' || s.state === 'rolled_back' ? 'text-state-danger-text' : s.state === 'running' ? 'text-state-active-text' : '')}>{word}</span>}
            {word && <span aria-hidden>·</span>}
            <span className="min-w-0 truncate">{meta.join(' · ')}</span>
          </span>
        </span>
        {more && <ChevronRight className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-150', open && 'rotate-90')} />}
      </button>
      {ask && (
        <button type="button" onClick={() => ctx.say?.(t('mission.releases.askMe'))} className="mb-1 ml-10 self-start rounded-[6px] px-1.5 py-0.5 text-small font-medium text-state-attention-text transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--state-attention)_14%,transparent)]">
          {t('mission.releases.askBrain')}
        </button>
      )}
      {open && (
        <div className="flex flex-col gap-2.5 pt-1 pr-3 pb-4 pl-10 text-small">
          {s.proof.trim() && <p className="leading-relaxed whitespace-pre-wrap text-[var(--reading-foreground)]">{s.proof.trim()}</p>}
          {s.ref && (
            <p className="text-[var(--shell-card-meta)]">
              {t('mission.releases.ref')} <span className="font-mono text-[var(--reading-foreground)]">{s.ref}</span>
              {s.retries ? ` · ${t('mission.releases.retry')}` : ''}
            </p>
          )}
          {links.length > 0 && (
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              {links.map((l, k) => (
                <button key={`${k}:${l.url}`} type="button" title={l.url} onClick={() => ctx.openInside(l.url)} className="inline-flex items-center gap-1 text-[var(--reading-foreground)] underline-offset-2 hover:text-[var(--strong-foreground)] hover:underline">
                  {l.label}
                  <ExternalLink className="size-3 text-muted-foreground" />
                </button>
              ))}
            </p>
          )}
        </div>
      )}
    </li>
  )
}
