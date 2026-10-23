import { useEffect, useState } from 'react'
import type { MissionView } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { TicketSheet, type Ctx, type PeekTab } from './MissionDashboard'
import { PaneEmpty } from './MissionDashboard'
import { desktopSurface } from '@/components/bureau/windows'
import { useNow } from './useSessionThread'

/**
 * A mission's ticket in a desktop window of its own (langage.md, « Les fenêtres »: one window per thing): its property
 * sheet, read live from its mission — the board's state, its steps, its plan, its test, its release.
 */
export default function TicketWindow({ project, session, ticket }: { project: Project; session: string; ticket: string }): React.JSX.Element {
  const [mission, setMission] = useState<MissionView | null>(null)
  const [d, setD] = useState<{ key: string; cwd: string } | null>(null)
  const [tab, setTab] = useState<PeekTab>('ticket')
  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.mission.ofSession(session).then((m) => alive && setMission(m)).catch(() => undefined)
    read()
    void window.atelier.discussionSession(project.path, session).then((x) => alive && x && setD({ key: x.key, cwd: x.cwd }))
    const timer = setInterval(read, 2000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [project.path, session])
  const now = useNow(!!mission?.runs.some((r) => !r.ended_at))
  const x = mission?.tickets.find((y) => y.id === ticket)
  if (!mission || !x) return <PaneEmpty icon="ticket" text={mission ? t('mission.ticketGone') : t('common.loading')} />
  const ctx: Ctx = {
    chatKey: d?.key ?? '',
    project: project.path,
    projectName: project.name,
    cwd: mission.folder || d?.cwd || project.path,
    openInside: (u) => desktopSurface.current?.openUrl(u, project.path),
    say: d ? (text) => void window.atelier.chat.send(d.key, text) : undefined,
  }
  return <TicketSheet mission={mission} ticket={x} ctx={ctx} now={now} tab={tab} onTab={setTab} />
}
