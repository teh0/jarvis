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
  const s = r.summary
  return (
    <div className="flex flex-col gap-5 px-4 py-4">
      {!ticket && (
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-ui">
          {s.waitingPerson > 0 && <Chip tone="wait" text={t('mission.releases.waitingPerson', { count: s.waitingPerson })} />}
          {s.waitingExternal > 0 && <Chip tone="ext" text={t('mission.releases.waitingExternal', { count: s.waitingExternal })} />}
          {s.running > 0 && <Chip tone="active" text={t('mission.releases.running', { count: s.running })} />}
          {s.failed > 0 && <Chip tone="fail" text={t('mission.releases.failed', { count: s.failed })} />}
          <Chip tone="done" text={t('mission.releases.shipped', { count: s.shipped.length, total: m.tickets.filter((x) => x.status !== 'dropped').length })} />
        </div>
      )}
      {parts.map((part) => {
        const all = r.stages.filter((x) => x.part === part).sort((a, b) => a.position - b.position)
        const rows = cells.filter((c) => c.part === part)
        // A retired stage shows only where a ticket went through it: history, not the way ahead.
        const columns = all.filter((x) => !x.retired || rows.some((c) => c.cells.some((y) => y.stage === x.key && y.state !== 'todo')))
        return (
          <section key={part} className={cn('flex flex-col border border-white/[0.07]', glassClass)}>
            <div className="flex h-9 items-center gap-2 border-b border-white/[0.07] px-3">
              <span className="text-ui font-medium">{part}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-[2] w-[220px] min-w-[220px] bg-[var(--surface-panneau)] px-3 py-2 text-left font-mono text-micro font-normal text-muted-foreground" />
                    {columns.map((c) => (
                      <th key={c.key} className="min-w-[96px] px-1 py-2 text-center font-mono text-micro font-normal whitespace-nowrap text-muted-foreground">
                        <span className={cn(c.retired && 'line-through opacity-60')}>{c.label}</span>
                        {(c.irreversible === 1 || c.gate !== 'auto') && (
                          <span className="block text-[10px] text-muted-foreground/60">{c.irreversible === 1 ? t('mission.releases.irreversible') : t(`mission.releases.gate.${c.gate}` as Parameters<typeof t>[0])}</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <Path key={row.ticket} id={idOf(row.ticket)} title={titleOf(row.ticket)} columns={columns} cells={row.cells} bare={!!ticket} />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )
      })}
      <section className="flex flex-col gap-2">
        <span className="font-mono text-note text-muted-foreground">{t('mission.releases.history')}</span>
        <div className={cn('flex flex-col border border-white/[0.07]', glassClass)}>
          {shipments.map((x) => (
            <Shipment key={x.id} s={x} stage={r.stages.find((y) => y.part === x.part && y.key === x.stage)} idOf={idOf} ctx={ctx} />
          ))}
        </div>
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

/** A ticket's way through a part's stages: a line from where it started to where it is, a mark per stage, a word where it stands. */
function Path({ id, title, columns, cells, bare }: { id: string; title: string; columns: ReleaseStage[]; cells: ReleaseCell[]; bare: boolean }): React.JSX.Element {
  const at = columns.map((c) => cells.find((x) => x.stage === c.key) ?? { stage: c.key, state: 'todo' as const, shipment: null, rollout: null, ref: '' })
  const last = at.reduce((n, x, k) => (x.state !== 'todo' ? k : n), -1)
  return (
    <tr className="border-t border-white/[0.06]">
      <td className="sticky left-0 z-[2] w-[220px] max-w-[220px] bg-[var(--surface-panneau)] px-3 py-2.5">
        {bare ? (
          <span className="text-note text-muted-foreground">{t('mission.releases.thisTicket')}</span>
        ) : (
          <span className="flex min-w-0 items-baseline gap-2">
            <Ident>{id}</Ident>
            <span className="min-w-0 truncate text-ui">{title}</span>
          </span>
        )}
      </td>
      {at.map((c, k) => {
        const note = k === last ? noteOf(c) : ''
        return (
          <td key={c.stage} className="relative h-10 p-0">
            {/* The way so far: the line reaches the furthest stage the ticket got to. */}
            {k > 0 && k <= last && <span className="absolute top-1/2 left-0 h-[2px] w-1/2 -translate-y-1/2 bg-etat-succes/60" />}
            {k < last && <span className="absolute top-1/2 right-0 h-[2px] w-1/2 -translate-y-1/2 bg-etat-succes/60" />}
            <span className="relative flex h-full items-center justify-center">
              <span className={cn('relative z-[1]', MARK[c.state], columns[k].irreversible === 1 && c.state !== 'todo' && 'outline outline-1 outline-offset-2 outline-dashed outline-white/40')} title={c.ref || undefined} />
              {note && <span className={cn('absolute left-[calc(50%+12px)] z-[1] font-mono text-micro whitespace-nowrap', TONE[c.state])}>{note}</span>}
            </span>
          </td>
        )
      })}
    </tr>
  )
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

function Chip({ tone, text }: { tone: 'wait' | 'ext' | 'active' | 'fail' | 'done'; text: string }): React.JSX.Element {
  const mark = { wait: MARK.waiting_person, ext: MARK.waiting_external, active: MARK.running, fail: MARK.failed, done: MARK.done }[tone]
  return (
    <span className="flex items-center gap-2">
      <span className={cn(mark, 'size-2.5')} />
      {text}
    </span>
  )
}
