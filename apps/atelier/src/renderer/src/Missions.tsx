import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { MissionView } from '../../shared/entities'
import { StepStrip } from './MissionMap'
import { missionLead } from './MissionDashboard'
import { Inline } from './AskView'
import type { DiscussionState } from '../../shared/discussion'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Plus } from '@/components/design/icons'
import { StateLabel, type StateName } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'

type Mission = MissionView & { state: DiscussionState }

/** At least this many squares: the grid always shows room to start one. */
const SLOTS = 8

/**
 * A project's missions as a grid of squares (Theo, 2026-10-22: « une grosse grille de carrés, chaque
 * carré est un emplacement libre pour démarrer une mission »): each square is a mission — its number,
 * what it is, where it stands —, the free ones start a new one. The grid is the screen's one living
 * place: a square whose brain works breathes, one that waits on you says so in amber.
 */
export default function Missions({
  project,
  onOpen,
  onStart,
}: {
  project: Project
  onOpen: (session: string) => void
  onStart: () => void
}): React.JSX.Element {
  const [missions, setMissions] = useState<Mission[] | null>(null)
  useEffect(() => {
    setMissions(null)
    const read = (): void => void window.atelier.mission.list(project.path).then(setMissions).catch(() => undefined)
    read()
    const timer = setInterval(read, 2000)
    return () => clearInterval(timer)
  }, [project.path])

  const list = missions ?? []
  const free = Math.max(SLOTS - list.length, 4 - (list.length % 4 || 4) + 4)
  return (
    <div className="flex h-full flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]">
        <span className="px-1 text-page font-medium">{t('missions.title')}</span>
        <span className="font-mono text-note text-muted-foreground tabular-nums">{list.length}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
          {list.map((m) => (
            <MissionSquare key={m.id} mission={m} onOpen={() => onOpen(m.session)} />
          ))}
          {missions &&
            Array.from({ length: free }, (_, i) => <FreeSquare key={`free-${i}`} first={i === 0} onStart={onStart} />)}
        </div>
      </div>
    </div>
  )
}

/** What the square says of its mission: what its brain does now, else where the mission is. */
function stateOf(m: Mission): { state: StateName; label?: string } {
  if (m.state === 'asks') return { state: 'waitingOnYou' }
  if (m.state === 'working') return { state: 'active' }
  if (m.status === 'done') return { state: 'done', label: t('mission.status.done') }
  return { state: 'pending', label: t(`mission.status.${m.status}`) }
}

function MissionSquare({ mission: m, onOpen }: { mission: Mission; onOpen: () => void }): React.JSX.Element {
  const s = stateOf(m)
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group relative flex aspect-square min-w-0 flex-col overflow-hidden border border-white/12 bg-white/[0.025] p-4 text-left backdrop-blur-sm transition-colors hover:bg-white/[0.05]',
        m.state === 'asks' && 'border-etat-attention/60',
      )}
    >
      {m.state === 'working' && <Cells breathing />}
      <span className="relative flex items-center gap-2">
        <span className="font-mono text-note text-muted-foreground">{t('mission.number', { n: m.number })}</span>
        <span className="flex-1" />
        <StateLabel state={s.state} label={s.label} muted={s.state === 'pending' || s.state === 'done'} />
      </span>
      <span className="relative mt-auto flex min-w-0 flex-col gap-1.5">
        <span className="line-clamp-2 text-[17px] leading-snug font-medium">{m.title || t('mission.untitled')}</span>
        {missionLead(m) && <span className="line-clamp-3 text-ui text-muted-foreground"><Inline text={missionLead(m)} /></span>}
      </span>
      {/* Its tickets, a strip of steps each: where the whole mission stands, at a glance. */}
      {m.tickets.length > 0 && (
        <span className="relative mt-3 flex flex-col gap-[5px]">
          {m.tickets.map((x) => (
            <StepStrip key={x.id} ticket={x} small />
          ))}
        </span>
      )}
      <span className="relative mt-3 font-mono text-note text-muted-foreground/70">
        <RelativeTime date={m.updated_at} />
      </span>
    </button>
  )
}

function FreeSquare({ first, onStart }: { first: boolean; onStart: () => void }): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onStart}
      className="group relative grid aspect-square place-items-center overflow-hidden border border-white/[0.06] text-muted-foreground transition-colors hover:border-white/15 hover:text-foreground"
    >
      <Cells />
      <span className={cn('relative flex items-center gap-2 text-ui transition-opacity', first ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>
        <Plus className="size-3.5" />
        {t('missions.start')}
      </span>
    </button>
  )
}

/** The square's ground: small cells in the text's ink, barely there; breathing while its brain works. */
function Cells({ breathing = false }: { breathing?: boolean }): React.JSX.Element {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 text-foreground', breathing ? 'opacity-[0.16] motion-safe:animate-[mission-breath_2.4s_ease-in-out_infinite]' : 'opacity-[0.05]')}
      style={{
        backgroundColor: 'currentColor',
        // Cells on a grid, fading out before the text: never behind what is read (langage.md).
        maskImage: 'linear-gradient(to right, #000 3px, transparent 3px), linear-gradient(#000 3px, transparent 3px), linear-gradient(#000 0%, transparent 45%)',
        maskSize: '8px 8px, 8px 8px, 100% 100%',
        maskComposite: 'intersect',
      }}
    />
  )
}
