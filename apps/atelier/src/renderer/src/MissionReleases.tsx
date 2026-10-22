import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import type { MissionReleases as Releases, ReleaseCell, ReleaseStage, ShipmentWithTickets } from '../../shared/releases'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { glassClass } from '@/components/ui/card'
import { Ident } from '@/components/design/misc'
import type { Ctx } from './MissionDashboard'

/**
 * A mission's releases, as paths (Theo, 2026-10-22: « l'affichage en graph », « que ce soit flexible »): one lane per
 * part of the project, its stages as the project's release.md declares them, a row per ticket that walks them — done,
 * running, waiting on you, waiting on the outside, failed, pulled back —, and under it every shipment with its proof.
 * Only what the release agent declared (release_stages, release_record): nothing guessed from git. With `ticket`,
 * that ticket alone (its window's Livraison tab).
 */
export default function MissionReleases({ mission: m, ctx, ticket = null }: { mission: MissionView; ctx: Ctx; ticket?: string | null }): React.JSX.Element | null {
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
  const titleOf = (id: string): string => m.tickets.find((y) => y.id === id)?.title ?? ''
  const cells = (r?.cells ?? []).filter((c) => !ticket || c.ticket === ticket)
  const shipments = (r?.shipments ?? []).filter((s) => !ticket || s.tickets.includes(ticket)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  if (!r || cells.length === 0)
    return <p className="px-6 py-5 text-ui text-muted-foreground">{t(ticket ? 'mission.releases.noneTicket' : 'mission.releases.none')}</p>
  const parts = [...new Set(r.stages.map((s) => s.part))].filter((p) => cells.some((c) => c.part === p))
  const stagesOf = (part: string): ReleaseStage[] => r.stages.filter((x) => x.part === part).sort((a, b) => a.position - b.position)
  const labelOf = (part: string, key: string): string => r.stages.find((x) => x.part === part && x.key === key)?.label ?? key
  // What waits on you, first and in words: a shipment waiting for your yes, where, for which tickets, with its proof.
  const yours = shipments.filter((x) => x.state === 'waiting_person')
  const ticketIds = [...new Set(cells.map((c) => c.ticket))].sort((a, b) => (m.tickets.find((x) => x.id === a)?.position ?? 0) - (m.tickets.find((x) => x.id === b)?.position ?? 0))
  const shown = all ? shipments : shipments.slice(0, 5)
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      {yours.length > 0 && (
        <section className="flex flex-col gap-1.5 border border-etat-attention/40 bg-etat-attention/[0.06] px-3.5 py-3">
          {yours.map((x) => (
            <span key={x.id} className="flex flex-wrap items-baseline gap-x-2 text-ui">
              <span className={cn(MARK.waiting_person, 'size-2.5 translate-y-[1px]')} />
              <span className="font-medium">{t('mission.releases.yours', { stage: labelOf(x.part, x.stage), part: x.part, tickets: x.tickets.map(idOf).join(', ') })}</span>
              {x.proof && <span className="text-muted-foreground">· {x.proof}</span>}
            </span>
          ))}
        </section>
      )}
      {ticketIds.map((id) => (
        <section key={id} className={cn('flex flex-col gap-3 border border-white/[0.07] px-3.5 py-3', glassClass)}>
          {!ticket && (
            <span className="flex min-w-0 items-baseline gap-2">
              <Ident>{idOf(id)}</Ident>
              <span className="min-w-0 truncate text-ui font-medium">{titleOf(id)}</span>
            </span>
          )}
          {parts
            .filter((part) => cells.some((c) => c.ticket === id && c.part === part))
            .map((part) => (
              <Path key={part} part={part} multi={parts.length > 1} stages={stagesOf(part)} cells={cells.find((c) => c.ticket === id && c.part === part)?.cells ?? []} />
            ))}
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <span className="font-mono text-note text-muted-foreground">{t('mission.releases.history')}</span>
        <div className={cn('flex flex-col border border-white/[0.07]', glassClass)}>
          {shown.map((x) => (
            <Shipment key={x.id} s={x} stage={r.stages.find((y) => y.part === x.part && y.key === x.stage)} idOf={idOf} ctx={ctx} />
          ))}
        </div>
        {shipments.length > 5 && (
          <button type="button" onClick={() => setAll((a) => !a)} className="self-start text-note text-muted-foreground underline decoration-white/20 underline-offset-2 hover:text-foreground">
            {all ? t('mission.releases.less') : t('mission.releases.all', { count: shipments.length })}
          </button>
        )}
      </section>
    </div>
  )
}

const MARK: Record<string, string> = {
  done: 'size-3 bg-etat-succes',
  running: 'size-3 bg-etat-actif pouls-interne',
  waiting_person: 'size-3 bg-etat-attention',
  waiting_external: 'size-3 bg-transparent shadow-[inset_0_0_0_2px_var(--etat-actif)]',
  failed: 'size-3 bg-etat-danger',
  rolled_back: 'size-3 bg-transparent shadow-[inset_0_0_0_2px_var(--etat-danger)]',
  todo: 'size-2 bg-white/[0.12]',
}

const TONE: Record<string, string> = {
  done: 'text-etat-succes-texte',
  running: 'text-etat-actif-texte',
  waiting_person: 'text-etat-attention-texte',
  waiting_external: 'text-etat-actif-texte',
  failed: 'text-etat-danger-texte',
  rolled_back: 'text-etat-danger-texte',
}

/**
 * A ticket's way through one part, read left to right, each stage named beside its mark (Theo, 2026-10-22: « assez
 * illisible »): the way behind it plain, where it stands framed in its state's colour with a word, the way ahead
 * faint. It wraps when narrow; no column to match against a header.
 */
function Path({ part, multi, stages, cells }: { part: string; multi: boolean; stages: ReleaseStage[]; cells: ReleaseCell[] }): React.JSX.Element {
  const at = stages
    .map((st) => ({ st, c: cells.find((x) => x.stage === st.key) ?? { stage: st.key, state: 'todo' as const, shipment: null, rollout: null, ref: '' } }))
    // A retired stage shows only where the ticket went through it.
    .filter(({ st, c }) => !st.retired || c.state !== 'todo')
  const last = at.reduce((n, x, k) => (x.c.state !== 'todo' ? k : n), -1)
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {multi && <span className="font-mono text-micro text-muted-foreground">{part}</span>}
      <div className="flex flex-wrap items-center gap-y-2">
        {at.map(({ st, c }, k) => {
          const here = k === last && c.state !== 'done'
          const note = k === last ? noteOf(c) : ''
          return (
            <span key={st.key} className="flex items-center">
              {k > 0 && <span className={cn('h-[2px] w-5', k <= last ? 'bg-etat-succes/60' : 'bg-white/[0.1]')} />}
              <span
                title={c.ref || undefined}
                className={cn(
                  'flex h-7 items-center gap-1.5 px-2 text-note whitespace-nowrap',
                  here ? cn('border', BORDER[c.state]) : 'border border-transparent',
                  c.state === 'todo' ? 'text-muted-foreground/50' : 'text-foreground/90',
                  st.retired && 'line-through opacity-60',
                )}
              >
                <span className={cn(MARK[c.state], 'size-2.5', st.irreversible === 1 && c.state !== 'todo' && 'outline outline-1 outline-offset-2 outline-dashed outline-white/40')} />
                {st.label}
                {st.irreversible === 1 && <span className="font-mono text-micro text-muted-foreground">{t('mission.releases.irreversible')}</span>}
                {note && <span className={cn('font-mono text-micro', TONE[c.state])}>· {note}</span>}
              </span>
            </span>
          )
        })}
      </div>
    </div>
  )
}

const BORDER: Record<string, string> = {
  running: 'border-etat-actif/50',
  waiting_person: 'border-etat-attention/60',
  waiting_external: 'border-etat-actif/40 border-dashed',
  failed: 'border-etat-danger/60',
  rolled_back: 'border-etat-danger/60 border-dashed',
  todo: 'border-transparent',
  done: 'border-etat-succes/50',
}

/** The word beside where a ticket stands. */
function noteOf(c: ReleaseCell): string {
  if (c.state === 'waiting_person') return t('mission.releases.cell.waitingPerson')
  if (c.state === 'waiting_external') return t('mission.releases.cell.waitingExternal')
  if (c.state === 'failed') return t('mission.releases.cell.failed')
  if (c.state === 'rolled_back') return t('mission.releases.cell.rolledBack')
  if (c.state === 'running') return c.rollout != null ? `${c.rollout} %` : t('mission.releases.cell.running')
  if (c.state === 'done' && c.rollout != null && c.rollout < 100) return `${c.rollout} %`
  return ''
}

/** One shipment of the history: when, where, carrying what, and its proof. */
function Shipment({ s, stage, idOf, ctx }: { s: ShipmentWithTickets; stage: ReleaseStage | undefined; idOf: (id: string) => string; ctx: Ctx }): React.JSX.Element {
  const at = new Date(s.updated_at)
  const today = at.toDateString() === new Date().toDateString()
  const when = today ? at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : at.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
  return (
    <div className="grid grid-cols-[52px_14px_minmax(0,1fr)_auto] items-baseline gap-2.5 border-t border-white/[0.06] px-3 py-2.5 first:border-t-0">
      <span className="font-mono text-micro text-muted-foreground tabular-nums">{when}</span>
      <span className={cn('translate-y-[1px]', MARK[s.state])} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ui">
          {s.part} · {stage?.label ?? s.stage}
          <span className="text-muted-foreground"> · {s.tickets.map(idOf).join(', ')}</span>
          {s.rollout != null && <span className="text-muted-foreground"> · {s.rollout} %</span>}
        </span>
        <span className="font-mono text-micro break-words text-muted-foreground">
          {[s.ref, s.proof].filter(Boolean).join(' · ')}
          {s.link && (
            <>
              {(s.ref || s.proof) && ' · '}
              <button type="button" onClick={() => ctx.openInside(s.link)} className="underline decoration-white/20 underline-offset-2 hover:text-foreground">
                {s.link.replace(/^https?:\/\//, '')}
              </button>
            </>
          )}
          {s.retries && ` · ${t('mission.releases.retry')}`}
        </span>
      </span>
      <span className={cn('font-mono text-micro whitespace-nowrap', TONE[s.state] ?? 'text-muted-foreground')}>{t(`mission.releases.state.${s.state}` as Parameters<typeof t>[0])}</span>
    </div>
  )
}
