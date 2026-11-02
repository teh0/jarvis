// The settings' section 'Skills': Jarvis's workflows, its agents and its skills, read from their files.
import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import type { Components } from 'react-markdown'
import { usages, type Step, type StepPath, type Workflows } from '../../../../shared/flow'
import { t } from '../../../../shared/i18n'
import { Chip, Field, PathLink } from '@/components/settings/skillParts'
import { WorkflowsView } from '@/components/settings/workflowsView'
import { Prose } from '@/components/content/prose'
import { EmptyState } from '@/components/ui/empty-state'
import { Idea } from '@/components/ui/icons'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'
import { Tabs } from '@/components/ui/tabs'

/**
 * Three views of one map (docs/manifeste-des-workflows.md): the workflows as a tree of steps, from brain's
 * flow.yaml; who does them, the agents; how, the skills. Nothing is guessed from a skill's text: where an
 * agent or a skill serves is read from the steps that name it. A doc, not a setting.
 */
type View = 'workflows' | 'agents' | 'skills'

export function SkillsSection(): React.JSX.Element {
  const [data, setData] = useState<Workflows | null | undefined>(undefined)
  const [view, setView] = useState<View>('workflows')
  const [path, setPath] = useState<StepPath | null>(null)
  const [agent, setAgent] = useState<string | null>(null)
  const [skill, setSkill] = useState<string | null>(null)
  useEffect(() => {
    void window.atelier.workflows().then(setData)
  }, [])
  const goStep = (p: StepPath): void => {
    setPath(p)
    setView('workflows')
  }
  const goAgent = (name: string): void => {
    setAgent(name)
    setView('agents')
  }
  const goSkill = (name: string): void => {
    setSkill(name)
    setView('skills')
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-4 border-b border-subtle px-5">
        <h2 className="flex items-center gap-2.5 heading-md text-default">
          <Idea className="size-5 text-muted" aria-hidden />
          {t('settings.skills.mapTitle')}
        </h2>
        <Tabs
          label={t('settings.skills.views')}
          value={view}
          onChange={setView}
          tabs={[
            { id: 'workflows', name: t('settings.skills.tab.workflows') },
            { id: 'agents', name: t('settings.skills.tab.agents'), count: data?.agents.length },
            { id: 'skills', name: t('settings.skills.tab.skills'), count: data?.skills.length },
          ]}
        />
      </div>
      {data === undefined ? (
        <EmptyState inline>{t('settings.reading')}</EmptyState>
      ) : data === null ? (
        <EmptyState inline>{t('settings.skills.mapNone')}</EmptyState>
      ) : view === 'workflows' ? (
        data.root ? (
          <WorkflowsView root={data.root} agents={data.agents} path={path ?? [data.root.id]} onPath={setPath} onAgent={goAgent} onSkill={goSkill} />
        ) : (
          <EmptyState inline>{t('settings.skills.noFlow')}</EmptyState>
        )
      ) : view === 'agents' ? (
        <AgentsView data={data} picked={agent ?? data.agents[0]?.name ?? null} onPick={setAgent} onStep={goStep} onSkill={goSkill} />
      ) : (
        <SkillsView data={data} picked={skill ?? data.skills[0]?.name ?? null} onPick={setSkill} onStep={goStep} onAgent={goAgent} />
      )}
    </div>
  )
}

// ---------- Agents and skills: a list, and the one picked ----------

function ListPane({ items, picked, onPick, groups }: { items: { name: string; description: string }[]; picked: string | null; onPick: (n: string) => void; groups?: { label: string; names: string[] }[] }): React.JSX.Element {
  const row = (it: { name: string; description: string }): React.JSX.Element => (
    <Pressable
      key={it.name}
      onClick={() => onPick(it.name)}
      className={cn('flex w-full flex-col gap-0.5 px-4 py-2 text-left', picked === it.name ? 'bg-surface-higher' : 'hover:bg-surface-high')}
    >
      <span className="font-mono text-sm text-default">{it.name}</span>
      <span className="line-clamp-1 text-xs text-muted">{it.description}</span>
    </Pressable>
  )
  return (
    <nav className="w-72 shrink-0 overflow-y-auto border-r border-subtle py-2">
      {groups
        ? groups.map((g) => (
            <div key={g.label} className="mb-3">
              <h3 className="px-4 py-1.5 text-xs font-medium text-faint">{g.label}</h3>
              {items.filter((i) => g.names.includes(i.name)).map(row)}
            </div>
          ))
        : items.map(row)}
    </nav>
  )
}

function Serves({ root, paths, onStep }: { root: Step | null; paths: StepPath[]; onStep: (p: StepPath) => void }): React.JSX.Element {
  return (
    <Field label={t('settings.skills.serves')}>
      {root && paths.length > 0 ? (
        paths.map((p) => <PathLink key={p.join('/')} root={root} path={p} onClick={() => onStep(p)} />)
      ) : (
        <p className="text-sm text-faint">{t('settings.skills.servesNone')}</p>
      )}
    </Field>
  )
}

function AgentsView({ data, picked, onPick, onStep, onSkill }: { data: Workflows; picked: string | null; onPick: (n: string) => void; onStep: (p: StepPath) => void; onSkill: (n: string) => void }): React.JSX.Element {
  const used = useMemo(() => (data.root ? usages(data.root) : null), [data.root])
  const agent = data.agents.find((a) => a.name === picked)
  return (
    <div className="flex min-h-0 flex-1">
      <ListPane items={data.agents} picked={picked} onPick={onPick} />
      {agent ? (
        <div className="min-w-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="flex max-w-[70ch] flex-col gap-5">
            <div className="flex items-center gap-2">
              <h3 className="font-mono heading-md text-default">{agent.name}</h3>
              {agent.model && <Pill tone="plain" size="sm">{agent.model}</Pill>}
            </div>
            <p className="text-sm text-muted">{agent.description}</p>
            {agent.skills.length > 0 && (
              <Field label={t('settings.skills.loads')}>
                <div className="flex flex-wrap gap-1.5">
                  {agent.skills.map((s) => (
                    <Chip key={s} onClick={() => onSkill(s)}>
                      {s}
                    </Chip>
                  ))}
                </div>
              </Field>
            )}
            <Serves root={data.root} paths={used?.agents.get(agent.name) ?? []} onStep={onStep} />
            <Prose text={agent.text} wrapped />
          </div>
        </div>
      ) : (
        <EmptyState inline>{t('settings.skills.pick')}</EmptyState>
      )}
    </div>
  )
}

function SkillsView({ data, picked, onPick, onStep, onAgent }: { data: Workflows; picked: string | null; onPick: (n: string) => void; onStep: (p: StepPath) => void; onAgent: (n: string) => void }): React.JSX.Element {
  const used = useMemo(() => (data.root ? usages(data.root) : null), [data.root])
  const inFlows = data.skills.filter((s) => used?.skills.has(s.name)).map((s) => s.name)
  const outside = data.skills.filter((s) => !used?.skills.has(s.name)).map((s) => s.name)
  const skill = data.skills.find((s) => s.name === picked)
  const loadedBy = data.agents.filter((a) => skill && a.skills.includes(skill.name))
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    setText(null)
    if (picked) void window.atelier.skillText(picked).then((x) => setText(x ?? ''))
  }, [picked])
  // A skill named in the text opens on a click, as before.
  const names = new Set(data.skills.map((s) => s.name))
  const links: Components = {
    code: ({ children }) => {
      const said = String(children).replace(/^jarvis:/, '')
      if (!names.has(said)) return <code>{children}</code>
      return <Chip onClick={() => onPick(said)}>{String(children)}</Chip>
    },
  }
  return (
    <div className="flex min-h-0 flex-1">
      <ListPane
        items={data.skills}
        picked={picked}
        onPick={onPick}
        groups={[
          { label: t('settings.skills.inFlows'), names: inFlows },
          { label: t('settings.skills.outside'), names: outside },
        ]}
      />
      {skill ? (
        <div className="min-w-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="flex max-w-[70ch] flex-col gap-5">
            <h3 className="font-mono heading-md text-default">{skill.name}</h3>
            <p className="text-sm text-muted">{skill.description}</p>
            <Serves root={data.root} paths={used?.skills.get(skill.name) ?? []} onStep={onStep} />
            {loadedBy.length > 0 && (
              <Field label={t('settings.skills.loadedBy')}>
                <div className="flex flex-wrap gap-1.5">
                  {loadedBy.map((a) => (
                    <Chip key={a.name} onClick={() => onAgent(a.name)}>
                      {a.name}
                    </Chip>
                  ))}
                </div>
              </Field>
            )}
            {text === null ? <p className="text-sm text-muted">…</p> : <Prose text={text} components={links} wrapped />}
          </div>
        </div>
      ) : (
        <EmptyState inline>{t('settings.skills.pick')}</EmptyState>
      )}
    </div>
  )
}
