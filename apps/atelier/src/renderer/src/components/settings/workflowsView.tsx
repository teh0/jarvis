// The skills page's Workflows view: the workflows one can start, then one read top to bottom as a pipeline.
import { ACTORS, bricks, type AgentFacts, type Step, type StepPath } from '../../../../shared/flow'
import { flowStages } from '../../../../shared/flowTimeline'
import { t } from '../../../../shared/i18n'
import { Chip } from '@/components/settings/skillParts'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { ArrowLeft, ChevronRight } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { StepTimeline } from '@/components/ui/step-timeline'

/**
 * The workflows in the settings (langage.md, 'Settings'; docs/manifeste-des-workflows.md): in a frame of rows, then the
 * one opened on the step timeline every place shares (langage.md, 'The step timeline'), described rather than run —
 * every phase open, its steps on the rail, the agent who does each in mono, a person's step with its person mark. A
 * click on a step opens its card: who does it, with which skills, a choice or a way back in words.
 */
export function WorkflowsView({
  flows,
  skills,
  agents,
  path,
  onPath,
  onAgent,
  onSkill,
}: {
  flows: Step[]
  /** the skills written, to say which workflow has none yet */
  skills: string[]
  agents: AgentFacts[]
  /** the workflow open and the step picked in it, from the workflow's id; empty: the list */
  path: StepPath
  onPath: (p: StepPath) => void
  onAgent: (name: string) => void
  onSkill: (name: string) => void
}): React.JSX.Element {
  const flow = flows.find((f) => f.id === path[0])
  if (!flow) {
    const used = bricks(flows)
    const title = (id: string): string => flows.find((f) => f.id === id)?.title ?? id
    const row = (f: Step): React.JSX.Element => (
      <SettingsRow
        key={f.id}
        label={f.title}
        description={[f.id, !skills.includes(f.id) && t('settings.skills.noSkill'), used.has(f.id) && t('settings.skills.usedIn', { flows: used.get(f.id)!.map(title).join(', ') })].filter(Boolean).join(' · ')}
      >
        <Button variant="quiet" size="sm" onClick={() => onPath([f.id])}>
          {t('settings.skills.stepCount', { count: f.steps.length })}
          <ChevronRight />
        </Button>
      </SettingsRow>
    )
    return (
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-8">
        <SettingsSection title={t('settings.skills.tab.workflows')} lead={t('settings.skills.flowsLead')}>
          {flows.length === 0 ? <p className="text-sm text-muted">{t('settings.skills.noFlows')}</p> : <RowGroup>{flows.filter((f) => !used.has(f.id)).map(row)}</RowGroup>}
        </SettingsSection>
        {used.size > 0 && (
          <SettingsSection title={t('settings.skills.bricks')} lead={t('settings.skills.bricksLead')}>
            <RowGroup>{flows.filter((f) => used.has(f.id)).map(row)}</RowGroup>
          </SettingsSection>
        )}
      </div>
    )
  }
  const stages = flowStages(flow, { map: true, fact: (s) => (s.flow ? t('settings.skills.brick') : s.by && !(ACTORS as readonly string[]).includes(s.by) ? s.by : undefined) })
  // The step picked, from the path: a step, a phase, or the first step inside a composed one picked elsewhere.
  const sel = path.slice(1).join('/')
  const ids = stages.flatMap((s) => [s.id, ...s.steps.map((l) => l.id)])
  const picked = sel ? (ids.find((id) => id === sel) ?? ids.find((id) => id.startsWith(`${sel}/`)) ?? null) : null
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-subtle px-3">
        <Button variant="quiet" size="sm" onClick={() => onPath([])}>
          <ArrowLeft />
          {t('settings.skills.tab.workflows')}
        </Button>
        <ChevronRight className="size-3.5 text-faint" aria-hidden />
        <span className="text-sm font-medium text-default">{flow.title}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <StepTimeline
          className="max-w-[78ch]"
          stages={stages}
          label={flow.title}
          map
          selected={picked}
          onSelect={(id) => onPath(id ? [flow.id, ...id.split('/')] : [flow.id])}
          detail={(id) => <WorkflowStepDetail flow={flow} id={id} agents={agents} onAgent={onAgent} onSkill={onSkill} />}
        />
      </div>
    </div>
  )
}

/** Who does a step, in a word: the agent's name, Jarvis, or a human. */
function actor(s: Step): string {
  if (s.by === 'human') return t('settings.skills.human')
  if (s.by === 'jarvis') return t('settings.skills.jarvis')
  return s.by ?? ''
}

/** A step by its path in the flow, with the steps beside it. */
function stepAt(flow: Step, id: string): { step: Step; siblings: Step[] } | null {
  const parts = id.split('/')
  let siblings = flow.steps
  for (const part of parts.slice(0, -1)) siblings = siblings.find((s) => s.id === part)?.steps ?? []
  const step = siblings.find((s) => s.id === parts.at(-1))
  return step ? { step, siblings } : null
}

/** What the step's order alone doesn't say, in words: a choice's ways out, a way back, a repetition, a condition. */
function notes(s: Step, siblings: Step[]): string[] {
  const title = (id: string): string => siblings.find((x) => x.id === id)?.title ?? id
  const after = siblings[siblings.indexOf(s) + 1]?.id
  const out: string[] = []
  if (s.each) out.push(t('settings.skills.each', { each: s.each }))
  if (s.when) out.push(t('settings.skills.when', { when: s.when }))
  for (const n of s.next) {
    if (n.label) out.push(t('settings.skills.choice', { label: n.label, to: title(n.to) }))
    else if (n.to !== after) out.push(t('settings.skills.goesTo', { to: title(n.to) }))
  }
  return out
}

/** A step's card: who does it and how, its skills to open, what its order doesn't say. */
function WorkflowStepDetail({ flow, id, agents, onAgent, onSkill }: { flow: Step; id: string; agents: AgentFacts[]; onAgent: (name: string) => void; onSkill: (name: string) => void }): React.JSX.Element | null {
  const found = stepAt(flow, id)
  if (!found) return null
  const { step: s, siblings } = found
  const agent = agents.find((a) => a.name === s.by)
  const said = notes(s, siblings)
  return (
    <div className="flex flex-col gap-2 pl-5.5">
      <p className="text-xs text-muted">
        {actor(s)}
        {s.by === 'human' && ` · ${t('settings.skills.humanHelp')}`}
        {s.by === 'jarvis' && ` · ${t('settings.skills.jarvisHelp')}`}
      </p>
      {said.length > 0 && <p className="text-xs text-subtle">{said.join(' · ')}</p>}
      {agent && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted">{agent.description}</p>
          <Button variant="quiet" size="sm" onClick={() => onAgent(agent.name)}>
            {t('settings.skills.seeAgent')}
          </Button>
        </div>
      )}
      {s.uses.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-faint">{t('settings.skills.uses')}</span>
          {s.uses.map((u) => (
            <Chip key={u} onClick={() => onSkill(u)}>
              {u}
            </Chip>
          ))}
        </div>
      )}
    </div>
  )
}
