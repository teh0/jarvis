// The skills page's Workflows view: the workflows one can start, then one read top to bottom as a pipeline.
import { cn } from 'cn'
import { bricks, type AgentFacts, type Step, type StepPath } from '../../../../shared/flow'
import { t } from '../../../../shared/i18n'
import { Chip } from '@/components/settings/skillParts'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { ArrowLeft, ChevronRight, FlagFill, PackageFill, PlayCircleFill, type LucideIcon } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pipeline, type PipelineNode } from '@/components/ui/pipeline'

/**
 * A workflow as the settings show a release (langage.md, 'Settings'; docs/manifeste-des-workflows.md): the
 * workflows in a frame of rows, then the one opened as a pipeline, top to bottom — a step a row, its disc, its name,
 * who does it and with which skills in grey; a human's step on the amber bell, as everywhere something waits on you.
 * A choice or a way back is a line of words, not an arrow. A composed step opens its own steps under it, in place.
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
        <div className="max-w-[78ch]">
          <FlowSteps steps={flow.steps} prefix={[flow.id]} path={path} onPath={onPath} agents={agents} onAgent={onAgent} onSkill={onSkill} />
        </div>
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

/** The disc's glyph: a human's is the state's bell; a composed step, a package of steps; Jarvis, its flag; an agent, a play. */
function glyph(s: Step): LucideIcon {
  if (s.steps.length > 0) return PackageFill
  if (s.by === 'jarvis') return FlagFill
  return PlayCircleFill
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

function FlowSteps({
  steps,
  prefix,
  path,
  onPath,
  agents,
  onAgent,
  onSkill,
}: {
  steps: Step[]
  prefix: StepPath
  path: StepPath
  onPath: (p: StepPath) => void
  agents: AgentFacts[]
  onAgent: (name: string) => void
  onSkill: (name: string) => void
}): React.JSX.Element {
  const here = path.slice(0, prefix.length).join('/') === prefix.join('/') ? (path[prefix.length] ?? null) : null
  const nodes: PipelineNode[] = steps.map((s) => {
    const who = [s.flow ? t('settings.skills.brick') : actor(s), s.steps.length > 0 ? t('settings.skills.stepCount', { count: s.steps.length }) : s.uses.join(', ')].filter(Boolean)
    const said = notes(s, steps)
    const agent = agents.find((a) => a.name === s.by)
    return {
      id: s.id,
      label: s.title,
      state: s.by === 'human' ? 'waiting' : 'step',
      icon: glyph(s),
      status: who.join(' · '),
      proof: said.length ? said.join(' · ') : undefined,
      detail: (
        <div className="flex flex-col gap-3 pb-2">
          {s.by === 'human' && <p className="text-sm text-muted">{t('settings.skills.humanHelp')}</p>}
          {s.by === 'jarvis' && <p className="text-sm text-muted">{t('settings.skills.jarvisHelp')}</p>}
          {agent && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted">{agent.description}</p>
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
          {s.steps.length > 0 && (
            <div className={cn('border-l border-subtle pl-2')}>
              <FlowSteps steps={s.steps} prefix={[...prefix, s.id]} path={path} onPath={onPath} agents={agents} onAgent={onAgent} onSkill={onSkill} />
            </div>
          )}
        </div>
      ),
    }
  })
  return (
    <Pipeline
      nodes={nodes}
      label={t('settings.skills.tab.workflows')}
      selected={here}
      onSelect={(id) => onPath(here === id ? prefix : [...prefix, id])}
    />
  )
}
