import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import type { HomeData, HomeMission } from '../../../../shared/home'
import { t } from '../../../../shared/i18n'
import { formatTokens } from '../../../../shared/format'
import { usePlan } from '../../lib/plan'
import type { Talk } from './lists'
import { Card } from '@/components/ui/card'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { SectionHeader } from '@/components/ui/section-header'
import { Scene, SceneBlock, SceneTitle, stillMotion } from '@/components/ui/scene'
import { AddProjectCard, FortnightCard, MissionRow, PlanCard, ProjectCard, WaitingCard, type MissionState, type Waiting } from './homeBlocks'
import { daySentence, greetingWord } from './homeSay'

const DAY = 86_400_000

/** What waits on you and what I am doing, every project at once. */
function recapOf(home: HomeData | null, talks: Talk[]): { waiting: Waiting[]; working: number } {
  const declared = home?.waiting ?? []
  const waiting: Waiting[] = [
    ...declared.map((w) => ({ key: `${w.mission}:${w.kind}:${w.detail}`, project: w.project, projectName: w.projectName, session: w.session, verb: t(`desktop.verb.${w.kind}`), title: w.label, detail: w.detail })),
    // A mission's brain asking without a declared wait: its question all the same.
    ...(home?.missions ?? []).filter((m) => m.status !== 'done' && m.state === 'asks' && !declared.some((w) => w.session === m.session)).map((m) => ({ key: m.id, project: m.project, projectName: m.projectName, session: m.session, verb: t('shell.recap.answer'), title: m.title || t('shell.untitled'), detail: '' })),
    ...talks.filter((d) => d.state === 'asks').map((d) => ({ key: d.session, project: d.project, projectName: d.projectName, session: d.session, verb: t('shell.recap.answer'), title: d.title || t('shell.untitled'), detail: '' })),
  ]
  const busy = (home?.missions ?? []).filter((m) => m.status !== 'done' && m.state !== 'asks' && (m.state === 'working' || m.status === 'running') && !declared.some((w) => w.session === m.session))
  return { waiting, working: busy.length + talks.filter((d) => d.state === 'working').length }
}

/** '2026-10-27': a local day, as the main process keys the tokens (home.ts, `dayOf`). */
const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const RANK: Record<MissionState, number> = { waiting: 0, working: 1, discussion: 2 }

/**
 * Home (GLOSSARY.md, 'The screen'), Jarvis's room, every project at once, as a scene (Theo, 2026-11-18, after the
 * add-project scene: « ça donne envie d'appliquer cette DA de partout »; the life from motion, not colours). Under a
 * second: I appear and look at you, then follow the pointer; « Bonjour <you> » writes itself; the day in one sentence;
 * then the blocks rise one after the other — what waits on you in living cards, the missions with their rings filling,
 * the fourteen days drawing themselves beside the plan's ring, your projects and adding one. A calm day keeps the scene,
 * the sentence that asks where to start and your projects to open. Nothing said at zero; nothing moves under reduced motion.
 */
export function HomeScene({
  home,
  talks,
  projects,
  you,
  onOpen,
  onProject,
  onAddProject,
  now = Date.now(),
}: {
  home: HomeData | null
  talks: Talk[]
  projects: { path: string; name: string }[]
  /** the name I greet you by */
  you: string
  onOpen: (project: string, session: string) => void
  onProject: (project: string) => void
  onAddProject: () => void
  now?: number
}): React.JSX.Element {
  const { waiting, working } = recapOf(home, talks)
  const plan = usePlan()
  // Open once the entrance is over: what starts waiting on you after it rises on its own.
  const [open, setOpen] = useState(false)
  const read = home !== null
  useEffect(() => {
    if (!read) return
    const timer = setTimeout(() => setOpen(true), 1200)
    return () => clearTimeout(timer)
  }, [read])
  const week = plan?.windows.find((w) => w.kind === 'weekly_all') ?? null

  // The fourteen days, oldest first, today last.
  const today = Math.floor(now / DAY)
  const days = useMemo(() => {
    const d = new Date(now)
    return Array.from({ length: 14 }, (_, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 13 + k))
  }, [today])
  const shippedTickets = (home?.tickets ?? []).filter((x) => x.shipped && x.shippedAt)
  const shippedByDay = days.map((d) => shippedTickets.filter((x) => new Date(x.shippedAt as string).toDateString() === d.toDateString()).length)
  const tokensByDay = days.map((d) => home?.tokens[dayKey(d)] ?? 0)
  const anyTokens = tokensByDay.some((n) => n > 0)

  const missions = (home?.missions ?? []).filter((m) => m.status !== 'done')
  const stateOf = (m: HomeMission): MissionState =>
    waiting.some((w) => w.session === m.session) ? 'waiting' : m.state === 'working' || m.status === 'running' ? 'working' : 'discussion'
  const sorted = [...missions].sort((a, b) => RANK[stateOf(a)] - RANK[stateOf(b)])
  const shown = projectsOf(home, waiting, projects, days[0].getTime())

  const greet = greetingWord(new Date(now).getHours())
  // Each block takes the next place in the entrance, whichever are there.
  let at = 0
  // A calm day — nothing waits, no mission — leads with your projects, the way to start.
  const calm = waiting.length === 0 && sorted.length === 0
  const usage = (): React.ReactNode =>
    (anyTokens || week) && (
      <SceneBlock key="usage" index={at++} className="flex flex-col gap-space-sm">
        <SectionHeader>{t(anyTokens ? 'shell.recap.fortnight' : 'shell.recap.plan.title')}</SectionHeader>
        <div className="grid grid-cols-1 gap-space-sm @2xl:grid-cols-3">
          {anyTokens && <FortnightCard days={days} tokens={tokensByDay} shipped={shippedByDay} />}
          {week && <PlanCard percent={week.percent} resetsAt={week.resetsAt} alone={!anyTokens} />}
        </div>
      </SceneBlock>
    )
  const yours = (): React.ReactNode => (
    <SceneBlock key="projects" index={at++} className="flex flex-col gap-space-sm">
      <SectionHeader>{t('shell.recap.projects')}</SectionHeader>
      <div className="grid grid-cols-1 gap-space-sm @xl:grid-cols-2 @3xl:grid-cols-3">
        {shown.map((p) => (
          <ProjectCard key={p.path} path={p.path} name={p.name} facts={p.facts} waits={p.waits > 0} onOpen={() => onProject(p.path)} />
        ))}
        <AddProjectCard onAdd={onAddProject} />
      </div>
    </SceneBlock>
  )

  return (
    <Scene entrance className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="@container flex min-h-0 flex-1 flex-col overflow-y-auto">
        {home && (
          // A short page — a calm day — stands in the middle, as the add-project scene; a long one starts at the top.
          <div className="mx-auto my-auto flex w-full max-w-4xl flex-col gap-space-xxl px-space-xxl pt-14 pb-space-xxl">
            <header className="flex flex-col items-center gap-4 text-center">
              <JarvisMark size={56} working={working > 0} className="scene-mascot" />
              <div className="flex flex-col items-center gap-2">
                <SceneTitle text={you ? t('shell.recap.hello', { greet, name: you }) : greet} typing={!stillMotion()} />
                <p className="scene-lead text-md text-muted">{daySentence({ waiting: waiting.length, working, projects: projects.length })}</p>
              </div>
            </header>

            {waiting.length > 0 && (
              <SceneBlock index={at++} className="flex flex-col gap-space-sm">
                <SectionHeader count={waiting.length > 1 ? waiting.length : undefined}>{t('shell.recap.waiting')}</SectionHeader>
                <div className={cn('grid grid-cols-1 gap-space-sm @xl:grid-cols-2', waiting.length > 2 && '@3xl:grid-cols-3')}>
                  {waiting.map((w) => (
                    <WaitingCard key={w.key} w={w} late={open} onOpen={() => onOpen(w.project, w.session)} />
                  ))}
                </div>
              </SceneBlock>
            )}

            {sorted.length > 0 && (
              <SceneBlock index={at++} className="flex flex-col gap-space-sm">
                <SectionHeader count={sorted.length}>{t('shell.recap.missions')}</SectionHeader>
                <Card tone="sunken" className="flex flex-col gap-0.5 p-1.5">
                  {sorted.map((m) => (
                    <MissionRow key={m.id} mission={m} state={stateOf(m)} onClick={() => onOpen(m.project, m.session)} />
                  ))}
                </Card>
              </SceneBlock>
            )}

            {calm ? [yours(), usage()] : [usage(), yours()]}
          </div>
        )}
      </div>
    </Scene>
  )
}

/**
 * Your projects to open: those that moved in fourteen days, each with one or two facts in words; on a calm day, when
 * none moved, every one of them, to start from.
 */
function projectsOf(home: HomeData | null, waiting: Waiting[], projects: { path: string; name: string }[], since: number): { path: string; name: string; waits: number; facts: string[] }[] {
  const all = projects.map((p) => {
    const waits = waiting.filter((w) => w.project === p.path).length
    const active = (home?.missions ?? []).filter((m) => m.project === p.path && m.status !== 'done').length
    const shipped = (home?.tickets ?? []).filter((x) => x.project === p.path && x.shipped && x.shippedAt && Date.parse(x.shippedAt) >= since).length
    const tokens = home?.projectTokens?.[p.path] ?? 0
    const facts = [
      waits > 0 && t('shell.recap.fact.waiting', { count: waits }),
      active > 0 && t('shell.recap.fact.missions', { count: active }),
      shipped > 0 && t('shell.recap.fact.shipped', { count: shipped }),
      tokens > 0 && t('shell.recap.fact.tokens', { tokens: formatTokens(tokens) }),
    ].filter((f): f is string => Boolean(f))
    return { ...p, waits, facts: facts.slice(0, 2) }
  })
  const moved = all.filter((p) => p.facts.length > 0)
  return moved.length > 0 ? moved : all.map((p) => ({ ...p, facts: [t('shell.recap.open')] }))
}
