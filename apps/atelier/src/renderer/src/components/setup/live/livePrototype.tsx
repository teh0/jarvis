// A prototype of a project's creation, alive (2026-11-02): one direction, judged on the screen before anything is wired.
import { useEffect, useRef, useState } from 'react'
import type { Step } from '../../../../../shared/flow'
import { t } from '../../../../../shared/i18n'
import type { FolderFile } from '@/components/project/files'
import { Explorer } from '@/components/project/files'
import { Button } from '@/components/ui/button'
import { FlagFill, PackageFill, PlayCircleFill, RotateCw } from '@/components/ui/icons'
import { Pipeline, type PipelineNode, type PipelineState } from '@/components/ui/pipeline'
import { ASKS, DRAFT, PROOF, SKELETON, WORDS, touched, type Ask } from './script'
import { Work, type Live } from './work'

/**
 * Creating a project as it happens, on the sample of `script.ts`: on the left the workflow itself, read from
 * `create-project/flow.yaml`, each step in its state and the brick at work opened; in the middle the step's work
 * (what you drop, the draft writing itself, the stack in cards) and what waits on you, never blocking; on the
 * right the project's files appearing as they are written. Throwaway: a script plays what a session will do.
 */
const SEEN: Live = { states: {}, domains: {}, dropped: false, findings: 0, draft: 0, asks: [], answered: {}, stack: {}, files: [], proof: 0, writing: '' }

export function LivePrototype(): React.JSX.Element {
  const [flow, setFlow] = useState<Step | null>(null)
  const [live, setLive] = useState<Live>(SEEN)
  const [run, setRun] = useState(0)
  const ref = useRef(live)
  ref.current = live
  useEffect(() => {
    void window.atelier.workflows().then((w) => setFlow(w?.flows.find((f) => f.id === 'create-project') ?? null))
  }, [])

  useEffect(() => {
    let alive = true
    const set = (f: (l: Live) => Live): void => alive ? setLive(f) : undefined
    const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
    const until = async (ok: (l: Live) => boolean): Promise<void> => {
      while (alive && !ok(ref.current)) await wait(200)
    }
    const state = (path: string, s: PipelineState): void => set((l) => ({ ...l, states: { ...l.states, [path]: s } }))
    const write = (path: string): void => set((l) => ({ ...l, files: touched(l.files, path), writing: path }))
    const human = async (path: string): Promise<void> => {
      state(path, 'waiting')
      await until((l) => l.states[path] === 'done')
    }
    const work = async (path: string, ms: number, also?: () => Promise<void> | void): Promise<void> => {
      state(path, 'running')
      await Promise.all([wait(ms), also?.()])
      state(path, 'done')
    }
    void (async () => {
      setLive(SEEN)
      state('understand', 'running')
      state('brief', 'running')
      await human('brief/sources')
      await work('brief/mockup', 3000, async () => {
        for (let i = 1; i <= 5 && alive; i++) await wait(550).then(() => set((l) => ({ ...l, findings: i })))
      })
      await work('brief/draft', 600, async () => {
        for (let i = 0; i <= DRAFT.length && alive; i += 9) {
          set((l) => ({ ...l, draft: i }))
          if (i % 90 === 0) write('.jarvis/product.md')
          await wait(40)
        }
      })
      // Every recurring domain shown, pre-selected from the sources or the studio's default, for the person's yes.
      await human('brief/domains')
      // The questions go on the list and Jarvis goes on: nothing waits for them but the brief's own yes.
      set((l) => ({ ...l, asks: ASKS }))
      state('brief/gaps', 'done')
      await human('brief/validate')
      await work('brief/write', 700, () => write('.jarvis/product.md'))
      state('brief', 'done')

      state('stack', 'running')
      await work('stack/parts', 1500)
      await work('stack/stack', 1800)
      await human('stack/stack-ok')
      await work('stack/layers', 1800)
      await human('stack/layers-ok')
      await work('stack/write', 1500, async () => {
        for (const p of ['.jarvis/architecture.md', '.jarvis/jarvis.yaml']) await wait(500).then(() => write(p))
      })
      state('stack', 'done')
      state('understand', 'done')

      state('ground-rules', 'running')

      await work('rules', 1400, () => wait(700).then(() => write('.jarvis/guardrails.md')))
      await work('sign-in', 1100, () => wait(500).then(() => write('.jarvis/sign-in.md')))
      await work('release', 1100, () => wait(500).then(() => write('.jarvis/release.md')))
      state('ground-rules', 'done')
      await human('recap')
      state('build', 'running')
      await work('scaffold', 400, async () => {
        for (const p of SKELETON) await wait(230).then(() => write(p))
      })
      await work('prove', 400, async () => {
        for (let i = 1; i <= PROOF.length && alive; i++) await wait(650).then(() => set((l) => ({ ...l, proof: i })))
      })
      state('build', 'done')
      state('deliver', 'running')
      await human('apply')
      state('ready', 'done')
      state('deliver', 'done')
      set((l) => ({ ...l, writing: '' }))
    })()
    return () => {
      alive = false
    }
  }, [run])

  const done = (path: string): void => setLive((l) => ({ ...l, states: { ...l.states, [path]: 'done' } }))
  const answer = (a: Ask, label: string): void => setLive((l) => ({ ...l, asks: l.asks.filter((x) => x.id !== a.id), answered: { ...l.answered, [a.id]: label } }))
  const choose = (domain: string, option: string): void => setLive((l) => ({ ...l, domains: { ...l.domains, [domain]: option } }))
  const pick = (part: string, stack: string): void => setLive((l) => ({ ...l, stack: { ...l.stack, [part]: stack } }))
  const waiting = Object.values(live.states).includes('waiting') || live.asks.length > 0
  // Where it stands: the phase (or the gate between two), the step at work in it, and that step's own sub-step.
  const busy = (k: string): boolean => live.states[k] === 'running' || live.states[k] === 'waiting'
  const at = flow?.steps.find((s) => busy(s.id))
  const step = at?.steps.find((c) => busy(c.id))
  const sub = step?.steps.find((s) => busy(`${step.id}/${s.id}`))
  const node = (s: Step): PipelineNode => {
    const state = (live.states[s.id] as PipelineState | undefined) ?? 'todo'
    const here = s === at && step ? [step.title, sub?.title].filter(Boolean).join(' · ') : undefined
    return {
      id: s.id,
      label: s.title,
      state,
      icon: s.steps.length > 0 ? PackageFill : s.by === 'jarvis' ? FlagFill : PlayCircleFill,
      status: here ?? (state === 'running' ? t('proto.running') : state === 'waiting' ? t('proto.waiting') : undefined),
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <span className="text-sm font-semibold text-default">{t('proto.title')}</span>
        <span className={waiting ? 'font-mono text-xs text-warning-text' : 'font-mono text-xs text-muted'}>{waiting ? t('proto.waitsOnYou') : t('proto.atWork')}</span>
        <span className="flex-1" />
        <Button variant="quiet" size="sm" onClick={() => setRun((n) => n + 1)}>
          <RotateCw />
          {t('proto.replay')}
        </Button>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="w-72 shrink-0 overflow-y-auto border-r border-subtle px-2 py-3">
          {flow && <Pipeline label={flow.title} nodes={flow.steps.map(node)} />}
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto">
          <Work live={live} step={step ? `${step.id}${sub ? `/${sub.id}` : ''}` : (at?.id ?? 'ready')} title={sub?.title ?? step?.title ?? at?.title ?? ''} onDone={done} onAnswer={answer} onPick={pick} onChoose={choose} />
        </main>
        <aside className="w-72 shrink-0 overflow-y-auto border-l border-subtle">
          <Explorer files={live.files as FolderFile[]} title={t('proto.files')} empty={t('proto.noFiles')} words={WORDS} open={live.writing || null} />
        </aside>
      </div>
    </div>
  )
}
