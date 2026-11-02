// The skills page's Workflows view: the tree of steps, the level drawn, the picked step's detail.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import type { AgentFacts, Step, StepPath } from '../../../../shared/flow'
import { t } from '../../../../shared/i18n'
import { actor, FlowDiagram } from '@/components/settings/flowDiagram'
import { Chip, Field, stepAt } from '@/components/settings/skillParts'
import { ChevronDown, ChevronRight, Layers } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/pill'
import { Pressable } from '@/components/ui/pressable'

// ---------- Workflows: the tree, the level drawn, the step's detail ----------

export function WorkflowsView({
  root,
  agents,
  path,
  onPath,
  onAgent,
  onSkill,
}: {
  root: Step
  agents: AgentFacts[]
  path: StepPath
  onPath: (p: StepPath) => void
  onAgent: (name: string) => void
  onSkill: (name: string) => void
}): React.JSX.Element {
  // The level drawn is the composed step holding the one picked; picking a composed step from the tree keeps its parent drawn.
  const chain = stepAt(root, path)
  const picked = chain[chain.length - 1]
  const [level, setLevel] = useState<StepPath>(() => (path.length > 1 ? path.slice(0, -1) : [root.id]))
  useEffect(() => {
    if (path.length > 1 && path.slice(0, -1).join('/') !== level.join('/') && path.join('/') !== level.join('/')) setLevel(path.slice(0, -1))
  }, [path.join('/')]) // eslint-disable-line react-hooks/exhaustive-deps
  const levelChain = stepAt(root, level)
  const shown = levelChain[levelChain.length - 1]
  const enter = (p: StepPath): void => {
    const s = stepAt(root, p).at(-1)
    if (!s?.steps.length) return
    setLevel(p)
    onPath([...p, s.steps[0].id])
  }
  return (
    <div className="flex min-h-0 flex-1">
      <nav aria-label={t('settings.skills.steps')} className="w-52 shrink-0 overflow-y-auto border-r border-subtle py-2">
        <TreeRow step={root} path={[root.id]} depth={0} picked={path} onPick={onPath} />
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-base-low">
        <div className="flex h-10 shrink-0 items-center gap-1 border-b border-subtle px-3 text-sm" aria-label={t('settings.skills.level')}>
          {levelChain.map((s, i) => (
            <span key={s.id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-faint" aria-hidden />}
              <Pressable
                onClick={() => setLevel(level.slice(0, i + 1))}
                className={cn('rounded-xs px-1.5 py-0.5 hover:bg-surface-higher', i === levelChain.length - 1 ? 'font-medium text-default' : 'text-muted')}
              >
                {s.title}
              </Pressable>
            </span>
          ))}
        </div>
        <FlowDiagram
          key={level.join('/')}
          steps={shown.steps}
          selected={path.slice(0, -1).join('/') === level.join('/') ? picked.id : null}
          onSelect={(id) => onPath([...level, id])}
          onEnter={(id) => enter([...level, id])}
        />
      </div>
      <aside className="w-72 shrink-0 overflow-y-auto border-l border-subtle">
        <StepDetail step={picked} siblings={chain.at(-2)?.steps ?? []} agents={agents} onAgent={onAgent} onSkill={onSkill} onNext={(id) => onPath([...path.slice(0, -1), id])} onEnter={() => enter(path)} />
      </aside>
    </div>
  )
}

function TreeRow({ step, path, depth, picked, onPick }: { step: Step; path: StepPath; depth: number; picked: StepPath; onPick: (p: StepPath) => void }): React.JSX.Element {
  const inside = picked.join('/').startsWith(path.join('/'))
  const [open, setOpen] = useState(depth < 1 || inside)
  useEffect(() => {
    if (inside) setOpen(true)
  }, [inside])
  const on = picked.join('/') === path.join('/')
  const Chevron = open ? ChevronDown : ChevronRight
  return (
    <div>
      <div className={cn('flex h-8 items-center gap-1 pr-2 text-sm', on ? 'bg-surface-higher text-default' : 'text-muted hover:text-default')} style={{ paddingLeft: 8 + depth * 14 }}>
        {step.steps.length > 0 ? (
          <Pressable onClick={() => setOpen(!open)} className="flex size-5 shrink-0 items-center justify-center rounded-xs hover:bg-surface-higher" aria-label={step.title} aria-expanded={open}>
            <Chevron className="size-3.5" />
          </Pressable>
        ) : (
          <span className="size-5 shrink-0" />
        )}
        <Pressable onClick={() => onPick(path)} className="min-w-0 flex-1 truncate text-left">
          {step.title}
        </Pressable>
        {step.each && <span className="font-mono text-xs text-faint">{t('settings.skills.repeatMark')}</span>}
      </div>
      {open && step.steps.map((c) => <TreeRow key={c.id} step={c} path={[...path, c.id]} depth={depth + 1} picked={picked} onPick={onPick} />)}
    </div>
  )
}

function StepDetail({
  step,
  siblings,
  agents,
  onAgent,
  onSkill,
  onNext,
  onEnter,
}: {
  step: Step
  /** The steps beside it, to name where it goes by their titles. */
  siblings: Step[]
  agents: AgentFacts[]
  onAgent: (name: string) => void
  onSkill: (name: string) => void
  onNext: (id: string) => void
  onEnter: () => void
}): React.JSX.Element {
  const agent = agents.find((a) => a.name === step.by)
  return (
    <div className="flex flex-col gap-5 px-5 py-5">
      <div className="flex flex-col gap-1">
        <h3 className="heading-md text-default">{step.title}</h3>
        <span className="font-mono text-xs text-faint">{step.id}</span>
      </div>
      <Field label={t('settings.skills.by')}>
        {step.by === 'human' ? (
          <div className="flex flex-col items-start gap-1.5">
            <Pill tone="attention" size="sm">{t('settings.skills.human')}</Pill>
            <p className="text-sm text-muted">{t('settings.skills.humanHelp')}</p>
          </div>
        ) : step.by === 'jarvis' ? (
          <div className="flex flex-col items-start gap-1.5">
            <Pill tone="neutral" size="sm">{t('settings.skills.jarvis')}</Pill>
            <p className="text-sm text-muted">{t('settings.skills.jarvisHelp')}</p>
          </div>
        ) : step.by ? (
          <div className="flex flex-col items-start gap-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm text-default">{actor(step)}</span>
              {agent?.model && <Pill tone="plain" size="sm">{agent.model}</Pill>}
            </div>
            {agent?.description && <p className="text-sm text-muted">{agent.description}</p>}
            <Button variant="quiet" size="sm" onClick={() => onAgent(step.by!)}>
              {t('settings.skills.seeAgent')}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-faint">{t('settings.skills.nobody')}</p>
        )}
      </Field>
      {step.uses.length > 0 && (
        <Field label={t('settings.skills.uses')}>
          <div className="flex flex-wrap gap-1.5">
            {step.uses.map((s) => (
              <Chip key={s} onClick={() => onSkill(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </Field>
      )}
      {step.each && (
        <Field label={t('settings.skills.each')}>
          <p className="text-sm text-default">{t('settings.skills.eachValue', { each: step.each })}</p>
        </Field>
      )}
      {step.when && (
        <Field label={t('settings.skills.when')}>
          <p className="text-sm text-default">{step.when}</p>
        </Field>
      )}
      {step.steps.length > 0 && (
        <Field label={step.flow ? `${t('settings.skills.flow')} · ${step.flow}` : t('settings.skills.composite')}>
          <div className="flex items-center gap-3">
            <Layers className="size-4 text-muted" aria-hidden />
            <span className="text-sm text-default">{t('settings.skills.contains', { count: step.steps.length })}</span>
            <Button variant="secondary" size="sm" onClick={onEnter}>
              {t('settings.skills.enter')}
            </Button>
          </div>
        </Field>
      )}
      <Field label={t('settings.skills.next')}>
        {step.next.length === 0 ? (
          <p className="text-sm text-faint">{t('settings.skills.end')}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {step.next.map((n) => (
              <li key={`${n.label}>${n.to}`}>
                <Pressable onClick={() => onNext(n.to)} className="flex items-center gap-2 rounded-xs py-0.5 text-sm text-default hover:text-accent-text">
                  {n.label && <span className="font-mono text-xs text-muted">{n.label}</span>}
                  <ChevronRight className="size-3.5 text-faint" aria-hidden />
                  <span>{siblings.find((x) => x.id === n.to)?.title ?? n.to}</span>
                </Pressable>
              </li>
            ))}
          </ul>
        )}
      </Field>
    </div>
  )
}

