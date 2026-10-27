import { useState } from 'react'
import { cn } from 'cn'
import { t, type MessageKey } from '../../shared/i18n'
import { shortId } from '../../shared/format'
import type { Project } from '../../shared/types'
import type { HomeData } from '../../shared/home'
import { groupOf, type Mission } from './lib/missions'
import { PROJECT_TOOLS, type ProjectTool } from '@/components/bureau/windows'
import { FigmaArt, FoundationArt, McpArt, MemoryArt, OverviewArt, SecretsArt, type Illustration } from '@/components/design/illustrations'
import { CrewAvatar, crewOf } from '@/components/design/crew'
import { Plus } from '@/components/design/icons'

/**
 * A project's column, as a Discord server's (Theo, 2026-10-27: « on reprend la structure de Discord mais on l'adapte
 * pour notre outil, qu'on ne l'oriente pas en app de chat »): not channels to talk in, Jarvis's own things — its
 * overview on top; its missions, each with its tickets under it as a server shows a channel's threads, each with
 * where it stands; the free discussions; the tools. A category folds on its chevron and starts a new one on its « + ».
 */

/** What the project shows in the middle. */
export type ProjectView = { kind: 'overview' } | { kind: 'session'; session: string } | { kind: 'fresh'; n: number } | { kind: 'tool'; tool: ProjectTool | 'setup' }

const TOOL_ART: Record<ProjectTool, Illustration> = { foundation: FoundationArt, memory: MemoryArt, figma: FigmaArt, secrets: SecretsArt, mcp: McpArt }

export function ProjectSide({
  project,
  missions,
  home,
  view,
  onView,
  onStart,
}: {
  project: Project
  missions: Mission[] | null
  home: HomeData | null
  view: ProjectView
  onView: (v: ProjectView) => void
  onStart: () => void
}): React.JSX.Element {
  const [folded, setFolded] = useState<Record<string, boolean>>({})
  const fold = (k: string): void => setFolded((f) => ({ ...f, [k]: !f[k] }))
  const all = missions ?? []
  const live = all.filter((m) => m.status !== 'done').sort((a, b) => rank(a) - rank(b))
  const done = all.filter((m) => m.status === 'done')
  const missionSessions = new Set(all.map((m) => m.session))
  const discussions = (home?.discussions ?? []).filter((d) => d.project === project.path && !missionSessions.has(d.session)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 10)
  const on = (s: string): boolean => view.kind === 'session' && view.session === s
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pt-2 pb-[72px]">
      <Entry art={OverviewArt} label={t('salon.project.overview')} active={view.kind === 'overview'} onClick={() => onView({ kind: 'overview' })} />
      <button type="button" onClick={onStart} className="flex h-9 items-center gap-2.5 rounded-lg px-2 text-body text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)]">
        <span className="grid size-5 place-items-center rounded-full bg-[var(--bureau-secondaire)]">
          <Plus className="size-3.5" />
        </span>
        {t('salon.project.start')}
      </button>
      <span className="mx-2 my-2 h-px bg-[var(--bureau-filet)]" />

      <Category label={t('salon.project.missions')} folded={!!folded.missions} onFold={() => fold('missions')} onAdd={onStart} />
      {!folded.missions &&
        live.map((m) => (
          <div key={m.id} className="flex flex-col">
            <Channel mark={<MissionMark m={m} />} label={m.title} active={on(m.session)} unread={groupOf(m) === 'waiting'} onClick={() => onView({ kind: 'session', session: m.session })} />
            {m.tickets
              .filter((x) => x.status !== 'dropped' && x.status !== 'shipped')
              .slice(0, 6)
              .map((x, k, list) => (
                <Thread key={x.id} last={k === list.length - 1} label={`${shortId(project.name, x.number)} · ${x.title}`} step={x.step ? t(`mission.step.${x.step}` as MessageKey) : ''} status={x.status ?? ''} agent={runningAgent(m, x.id) ?? ''} onClick={() => onView({ kind: 'session', session: m.session })} />
              ))}
          </div>
        ))}
      {!folded.missions && live.length === 0 && <Quiet>{t('salon.project.noMission')}</Quiet>}

      <Category label={t('salon.project.discussions')} folded={!!folded.discussions} onFold={() => fold('discussions')} onAdd={onStart} />
      {!folded.discussions &&
        discussions.map((d) => <Channel key={d.session} mark={<span className={cn('salon-dot', d.alive ? 'bg-[var(--bureau-succes)]' : 'bg-[var(--bureau-ink-faint)]')} />} label={d.title || t('salon.untitled')} active={on(d.session)} onClick={() => onView({ kind: 'session', session: d.session })} />)}
      {!folded.discussions && discussions.length === 0 && <Quiet>{t('salon.project.noDiscussion')}</Quiet>}

      <Category label={t('salon.project.tools')} folded={!!folded.tools} onFold={() => fold('tools')} />
      {!folded.tools && PROJECT_TOOLS.map((k) => <Entry key={k} art={TOOL_ART[k]} label={t(`appSidebar.${k}`)} active={view.kind === 'tool' && view.tool === k} onClick={() => onView({ kind: 'tool', tool: k })} small />)}

      {done.length > 0 && (
        <>
          <Category label={t('salon.project.done', { count: done.length })} folded={folded.done !== false} onFold={() => setFolded((f) => ({ ...f, done: f.done === false }))} />
          {folded.done === false && done.map((m) => <Channel key={m.id} mark={<span className="salon-dot bg-[var(--bureau-ink-faint)]" />} label={m.title} active={on(m.session)} muted onClick={() => onView({ kind: 'session', session: m.session })} />)}
        </>
      )}
    </div>
  )
}

/** What asks of you first, then what moves, then what is talked. */
const rank = (m: Mission): number => ['waiting', 'working', 'discussion', 'paused', 'done'].indexOf(groupOf(m))

/** The agent at work on a ticket now, if one is. */
function runningAgent(m: Mission, ticket: string): string {
  return m.runs.filter((r) => r.ticket === ticket && !r.ended_at).at(-1)?.agent ?? ''
}

/** A mission's mark: amber when it waits on you, blue and breathing when it works, grey otherwise. */
function MissionMark({ m }: { m: Mission }): React.JSX.Element {
  const g = groupOf(m)
  return <span className={cn('salon-dot', g === 'waiting' ? 'bg-[var(--bureau-attention)]' : g === 'working' ? 'salon-dot-live bg-[var(--bureau-actif)]' : 'bg-[var(--bureau-ink-faint)]')} />
}

function Category({ label, folded, onFold, onAdd }: { label: string; folded: boolean; onFold: () => void; onAdd?: () => void }): React.JSX.Element {
  return (
    <div className="group/cat mt-4 mb-0.5 flex h-6 items-center pr-1 pl-1">
      <button type="button" onClick={onFold} className="flex min-w-0 flex-1 items-center gap-1 text-small font-medium text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:text-[var(--bureau-ink-muted)]">
        <span className="truncate">{label}</span>
        <span aria-hidden className={cn('text-[10px] transition-transform duration-150', folded && '-rotate-90')}>⌄</span>
      </button>
      {onAdd && (
        <button type="button" onClick={onAdd} aria-label={t('salon.project.start')} className="grid size-5 place-items-center rounded text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:text-[var(--bureau-ink-strong)]">
          <Plus className="size-3.5" />
        </button>
      )}
    </div>
  )
}

function Entry({ art: Art, label, active, onClick, small = false }: { art: Illustration; label: string; active: boolean; onClick: () => void; small?: boolean }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} data-on={active || undefined} className={cn('flex shrink-0 items-center gap-2.5 rounded-lg px-2 text-body text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)] data-[on]:bg-[var(--bureau-secondaire)] data-[on]:text-[var(--bureau-ink-strong)]', small ? 'h-8' : 'h-9')}>
      <Art className="size-5" />
      {label}
    </button>
  )
}

/** A channel: its mark, its name; unread in the strong ink with Discord's white dot at the column's edge. */
function Channel({ mark, label, active, unread = false, muted = false, onClick }: { mark: React.ReactNode; label: string; active: boolean; unread?: boolean; muted?: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} data-on={active || undefined} className={cn('relative flex h-8 min-w-0 shrink-0 items-center gap-2.5 rounded-lg px-2 text-left text-body transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)] data-[on]:bg-[var(--bureau-secondaire)] data-[on]:text-[var(--bureau-ink-strong)]', unread ? 'font-medium text-[var(--bureau-ink-strong)]' : muted ? 'text-[var(--bureau-ink-faint)]' : 'text-[var(--bureau-ink-muted)]')}>
      {unread && <span aria-hidden className="absolute top-1/2 -left-2 h-2 w-1 -translate-y-1/2 rounded-r bg-[var(--bureau-ink-strong)]" />}
      <span className="grid size-5 shrink-0 place-items-center">{mark}</span>
      <span className="min-w-0 truncate">{label}</span>
    </button>
  )
}

/** A ticket under its mission, as a thread under its channel: the angle, its id and title, its step; the agent on it. */
function Thread({ label, step, status, agent, last, onClick }: { label: string; step: string; status: string; agent: string; last: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="group/th relative flex h-7 min-w-0 shrink-0 items-center gap-2 rounded-lg pr-2 pl-[30px] text-left text-small text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)]">
      <span aria-hidden className={cn('absolute top-0 left-[17px] w-[9px] rounded-bl-md border-b border-l border-[var(--bureau-filet-fort)]', last ? 'h-1/2' : 'h-full')} />
      {last ? null : <span aria-hidden className="absolute top-1/2 left-[17px] h-px w-[9px] bg-[var(--bureau-filet-fort)]" />}
      <span className={cn('min-w-0 flex-1 truncate', status === 'waiting' && 'text-[var(--state-attention-text)]', status === 'running' && 'text-[var(--bureau-ink-muted)]')}>{label}</span>
      {agent ? <CrewAvatar member={crewOf(agent)} size={16} state="working" className="salon-round" /> : step && <span className="shrink-0 font-mono text-[11px] opacity-70">{step}</span>}
    </button>
  )
}

function Quiet({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="px-2 py-1 text-small text-[var(--bureau-ink-faint)]">{children}</p>
}
