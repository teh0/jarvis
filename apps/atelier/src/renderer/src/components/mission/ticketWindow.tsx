import { useEffect, useState } from 'react'
import { poll, steady } from '@/lib/poll'
import type { MissionView } from '../../../../shared/entities'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { TicketSheet } from '@/components/mission/ticketSheet'
import type { Ctx, PeekTab } from '@/components/mission/types'
import { navigation } from '@/lib/navigation'
import { useNow } from '../../lib/useNow'
import { EmptyState } from '@/components/ui/empty-state'

/**
 * A mission's ticket in a desktop window of its own (langage.md, 'Jarvis OS': one window per thing): its sheet, read
 * live from its mission — its title, its facts, its state once, its plan, its test, its release.
 */
export default function TicketWindow({ project, session, ticket }: { project: Project; session: string; ticket: string }): React.JSX.Element {
  const [mission, setMission] = useState<MissionView | null>(null)
  const [d, setD] = useState<{ key: string; cwd: string } | null>(null)
  const [tab, setTab] = useState<PeekTab>('ticket')
  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.mission.ofSession(session).then((m) => alive && setMission(steady(m))).catch(() => undefined)
    void window.atelier.discussionSession(project.path, session).then((x) => alive && x && setD({ key: x.key, cwd: x.cwd }))
    const stop = poll(read, 2000)
    return () => {
      alive = false
      stop()
    }
  }, [project.path, session])
  const now = useNow(!!mission?.runs.some((r) => !r.ended_at))
  const x = mission?.tickets.find((y) => y.id === ticket)
  if (!mission || !x) return <EmptyState inline className="px-4">{mission ? t('mission.ticketGone') : t('common.loading')}</EmptyState>
  const ctx: Ctx = {
    chatKey: d?.key ?? '',
    project: project.path,
    projectName: project.name,
    cwd: mission.folder || d?.cwd || project.path,
    openInside: (u) => navigation.current?.openUrl(u, project.path),
    say: d ? (text) => void window.atelier.chat.send(d.key, text) : undefined,
  }
  return <TicketSheet mission={mission} ticket={x} ctx={ctx} now={now} tab={tab} onTab={setTab} />
}
