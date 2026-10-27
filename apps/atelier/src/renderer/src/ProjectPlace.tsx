import { useEffect, useState } from 'react'
import { t, type MessageKey } from '../../shared/i18n'
import type { Project } from '../../shared/types'
import type { HomeData } from '../../shared/home'
import type { Mission } from './lib/missions'
import type { ProjectTool } from '@/components/bureau/windows'
import { ProjectSquare } from '@/components/bureau/projectSquare'
import { CrewAvatar, crewName, crewOf } from '@/components/design/crew'
import { OverviewArt, type Illustration } from '@/components/design/illustrations'
import { FolderOpen } from '@/components/design/icons'
import { ProjectSide, type ProjectView } from './ProjectSide'
import { ProjectOverview } from './ProjectOverview'
import Chat from './Chat'

/**
 * A project, as a Discord server is shown: its column (ProjectSide) under its name, and in the middle what you chose
 * in it — its overview with its team on the right, a mission's or a discussion's own page (Chat, the one a window
 * held), or one of its tools. Nothing floats: you go from one to the other in the column.
 */

export function ProjectPlace({
  projects,
  project,
  home,
  view,
  onView,
  renderTool,
}: {
  projects: Project[]
  project: Project
  home: HomeData | null
  view: ProjectView
  onView: (v: ProjectView) => void
  renderTool: (tool: ProjectTool | 'setup', project: Project, close: () => void) => React.ReactNode
}): React.JSX.Element {
  const [missions, setMissions] = useState<Mission[] | null>(null)
  useEffect(() => {
    const read = (): void => void window.atelier.mission.list(project.path).then(setMissions).catch(() => undefined)
    read()
    const timer = setInterval(read, 2000)
    return () => clearInterval(timer)
  }, [project.path])
  const start = (): void => onView({ kind: 'fresh', n: Date.now() })
  return (
    <>
      <aside className="flex w-[248px] shrink-0 flex-col bg-[var(--bureau-cadre)]">
        <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-[var(--bureau-filet)] px-4">
          <ProjectSquare project={project.path} name={project.name} size={20} className="salon-round" />
          <span className="min-w-0 flex-1 truncate text-body font-semibold text-[var(--bureau-ink-strong)]">{project.name}</span>
          <button type="button" onClick={() => window.atelier.revealInFinder(project.path)} aria-label={t('projectPage.reveal')} title={t('projectPage.reveal')} className="grid size-7 place-items-center rounded-md text-[var(--bureau-ink-faint)] transition-colors duration-120 hover:bg-[var(--bureau-highlight)] hover:text-[var(--bureau-ink-strong)]">
            <FolderOpen className="size-4" />
          </button>
        </header>
        <ProjectSide project={project} missions={missions} home={home} view={view} onView={onView} onStart={start} />
      </aside>
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden border-l border-[var(--bureau-filet)] bg-[var(--bureau-fenetre)]">
        {view.kind === 'session' || view.kind === 'fresh' ? (
          <Chat
            key={view.kind === 'session' ? view.session : `fresh${view.n}`}
            projects={projects}
            target={{ project: project.path, session: view.kind === 'session' ? view.session : null, fresh: view.kind === 'fresh', n: view.kind === 'fresh' ? view.n : 0 }}
            onSession={() => undefined}
          />
        ) : view.kind === 'tool' ? (
          // A tool has its own head (its pane's): drawn as it is, nothing over it.
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{renderTool(view.tool, project, () => onView({ kind: 'overview' }))}</div>
        ) : (
          <>
            <Head art={OverviewArt} title={t('salon.project.overview')} lead={project.slug} />
            <div className="flex min-h-0 flex-1">
              <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
                <ProjectOverview project={project} missions={missions} onOpen={(session) => onView({ kind: 'session', session })} onStart={start} onEntry={() => undefined} />
              </div>
              <Team missions={missions} />
            </div>
          </>
        )}
      </main>
    </>
  )
}

/** The page's head, as a channel's: its drawing, its name, a word after the rule. */
function Head({ art: Art, title, lead }: { art: Illustration; title: string; lead?: string }): React.JSX.Element {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-[var(--bureau-filet)] px-5">
      <Art className="size-5" />
      <span className="text-body font-semibold text-[var(--bureau-ink-strong)]">{title}</span>
      {lead && (
        <>
          <span className="h-5 w-px bg-[var(--bureau-filet)]" />
          <span className="truncate font-mono text-small text-[var(--bureau-ink-muted)]">{lead}</span>
        </>
      )}
    </header>
  )
}

/**
 * The project's team, as Discord's member list: who works right now — each agent on its ticket, its face, its name, what
 * it does —, then the rest of the crew resting, greyed. Jarvis first.
 */
function Team({ missions }: { missions: Mission[] | null }): React.JSX.Element {
  const runs = (missions ?? []).flatMap((m) => m.runs.filter((r) => !r.ended_at).map((r) => ({ r, m })))
  const thinking = (missions ?? []).some((m) => m.state === 'working')
  const busy = new Set(runs.map(({ r }) => crewOf(r.agent).id))
  const resting = ['researcher', 'planner', 'implementer', 'reviewer', 'demo', 'release'].map(crewOf).filter((m) => !busy.has(m.id))
  return (
    <aside className="flex w-[240px] shrink-0 flex-col gap-1 overflow-y-auto border-l border-[var(--bureau-filet)] px-3 py-4">
      <span className="px-1 pb-1 text-small font-medium text-[var(--bureau-ink-muted)]">{t('salon.team.working', { count: runs.length + (thinking ? 1 : 0) })}</span>
      {thinking && <Member member={crewOf('brain')} line={t('salon.brainWorks')} working />}
      {runs.map(({ r }) => (
        <Member key={r.id} member={crewOf(r.agent)} line={r.description || r.step} working />
      ))}
      <span className="mt-4 px-1 pb-1 text-small font-medium text-[var(--bureau-ink-muted)]">{t('salon.team.resting', { count: resting.length + (thinking ? 0 : 1) })}</span>
      {!thinking && <Member member={crewOf('brain')} line={t('crew.jarvis.trade')} />}
      {resting.map((m) => (
        <Member key={m.id} member={m} line={t(`crew.${m.id}.trade` as MessageKey)} />
      ))}
    </aside>
  )
}

function Member({ member, line, working = false }: { member: ReturnType<typeof crewOf>; line: string; working?: boolean }): React.JSX.Element {
  return (
    <div className={working ? 'flex h-11 items-center gap-2.5 rounded-lg px-1 hover:bg-[var(--bureau-highlight)]' : 'flex h-11 items-center gap-2.5 rounded-lg px-1 opacity-45 hover:bg-[var(--bureau-highlight)] hover:opacity-100'}>
      <CrewAvatar member={member} size={32} state={working ? 'working' : 'idle'} className="salon-round" />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-medium text-[var(--bureau-ink-strong)]">{crewName(member)}</span>
        <span className="truncate text-small text-[var(--bureau-ink-muted)]">{line}</span>
      </span>
    </div>
  )
}
