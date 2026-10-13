import { useEffect, useMemo, useState } from 'react'
import type { ThreadEvent } from '../../shared/thread'
import type { SessionPhase } from '../../shared/entities'
import { structureChapters, type Chapter } from '../../shared/readable'

/** The step skills of a ticket session, and the phase each one opens. */
const TICKET_STAGE_LABELS: Record<string, string> = {
  plan: 'Plan',
  implement: 'Code',
  review: 'Relecture',
  // The foundation update is the review's closing check, not a phase of its own.
  'foundation-update': 'Relecture',
  demo: 'Démo',
}

/** The time it ticks: once a second, while something works. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

/**
 * A session's thread, read from its transcript every second and a half, laid out in chapters: what
 * a ticket's screen draws its phases from (the graph on top, the tokens gauge at the bottom).
 */
export function useSessionThread(
  ticket: string,
  phase: SessionPhase,
  working: boolean,
  enabled = true,
): { chapters: Chapter[]; now: number } {
  const [events, setEvents] = useState<ThreadEvent[]>([])
  const [stageLabels, setStageLabels] = useState<Record<string, string>>({})
  const [subagentStages, setSubagentStages] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!enabled || !ticket) return
    let alive = true
    let generation = ''
    let received = 0
    setEvents([])
    const poll = (): void => {
      void window.atelier.readThread(ticket, received, phase).then((r) => {
        if (!alive) return
        setStageLabels((e) => (JSON.stringify(e) === JSON.stringify(r.stages) ? e : r.stages))
        const sub = r.subagentStages ?? {}
        setSubagentStages((e) => (JSON.stringify(e) === JSON.stringify(sub) ? e : sub))
        if (r.generation !== generation) {
          // The thread restarted from zero (rewritten, or another session):
          // reread everything from the start on the next poll.
          const fresh = generation === '' && received === 0
          generation = r.generation
          if (!fresh) {
            received = 0
            setEvents([])
            return
          }
        }
        received = r.total
        if (r.events.length > 0) setEvents((l) => [...l, ...r.events])
      })
    }
    poll()
    const t = setInterval(poll, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [ticket, phase, enabled])

  // A ticket session's step skills name its phases, even when Jarvis gives no labels (the
  // route's stages already carry their own; a ticket carried by jarvis:ticket has none).
  const labels = useMemo(
    () => (phase === 'ticket' ? { ...TICKET_STAGE_LABELS, ...stageLabels } : stageLabels),
    [phase, stageLabels],
  )
  const chapters = useMemo(
    () =>
      structureChapters(events, {
        stageLabels: labels,
        subagentStages,
        orchestrators: phase === 'ticket' ? ['jarvis:ticket'] : [],
        busy: working,
      }),
    [events, labels, subagentStages, phase, working],
  )

  const now = useNow(chapters.some((c) => c.inProgress))
  return { chapters, now }
}
