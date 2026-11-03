// A prototype of a project's creation as a conversation (2026-11-03): one direction, judged on the screen before anything is wired.
import { useEffect, useRef, useState } from 'react'
import { chatOf, type ChatRecord } from '../../../../../shared/chat'
import { attachedFiles } from '@/components/conversation/attachments'
import type { Ask as AskCard } from '../../../../../shared/entities'
import type { Step } from '../../../../../shared/flow'
import { t } from '../../../../../shared/i18n'
import { ConversationPreview } from '@/components/conversation/preview'
import type { FolderFile } from '@/components/project/files'
import { Explorer } from '@/components/project/files'
import { Button } from '@/components/ui/button'
import { FlagFill, PackageFill, PlayCircleFill, RotateCw } from '@/components/ui/icons'
import { Pipeline, type PipelineNode, type PipelineState } from '@/components/ui/pipeline'
import { DOMAINS, DRAFT, GAPS, PARTS, PROOF, SKELETON, TALK, WORDS, touched } from './script'

/**
 * Creating a project as a conversation with Jarvis (Theo, 2026-11-03: « une conversation classique avec Jarvis »),
 * on the sample of `script.ts`: in the middle the very conversation of a discussion — Jarvis says what he reads and
 * why he proposes what he proposes, works in tool calls; what is told or joined goes through the composer (its « + »,
 * a drop), and only a choice among options is a question card, rounds of a few at a time; on the
 * left the workflow's phases from `create-project/flow.yaml`, the step at work under its phase; on the right the files
 * appearing as they are written. The records go through the chat's own reducer, as a real session's would.
 */
type Question = AskCard['questions'][number]

const ROUNDS = [
  ['round1', ['onboarding', 'payment', 'sign-in']],
  ['round2', ['analytics', 'attribution', 'notifications', 'languages']],
  ['round3', ['deep-links', 'support', 'remote-config', 'utility-pages']],
] as const

/** A domain as a question card: the option seen or the studio's default first, recommended, with where it came from. */
function domainQuestion(id: string): Question {
  const d = DOMAINS.find((x) => x.id === id)!
  const source = t(`proto.source.${d.source}`)
  return {
    header: d.name,
    question: d.question,
    lead: [source, d.where, d.note].filter(Boolean).join(' · '),
    options: d.options.map((o, k) => ({ label: o, recommended: k === 0, why: k === 0 ? source : undefined, preview: d.previews?.[k] })),
  }
}

export function LivePrototype(): React.JSX.Element {
  const [flow, setFlow] = useState<Step | null>(null)
  const [records, setRecords] = useState<ChatRecord[]>([])
  const [ask, setAsk] = useState<AskCard | null>(null)
  const [states, setStates] = useState<Record<string, string>>({})
  const [files, setFiles] = useState<FolderFile[]>([])
  const [writing, setWriting] = useState('')
  const [run, setRun] = useState(0)
  const answer = useRef<((text: string) => void) | null>(null)
  // What is written in the composer, when no card waits: the line the script listens to, if it listens.
  const heard = useRef<((text: string) => void) | null>(null)
  const sent = useRef<(text: string) => void>(() => undefined)
  useEffect(() => {
    void window.atelier.workflows().then((w) => setFlow(w?.flows.find((f) => f.id === 'create-project') ?? null))
  }, [])

  useEffect(() => {
    let alive = true
    let n = 0
    const id = (): string => `p${run}-${++n}`
    const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
    const push = (r: ChatRecord): void => void (alive && setRecords((l) => [...l, r]))
    const state = (k: string, s: PipelineState): void => void (alive && setStates((x) => ({ ...x, [k]: s })))
    const say = async (text: string, ms = 900): Promise<void> => {
      await wait(ms)
      push({ type: 'assistant', uuid: id(), timestamp: new Date().toISOString(), message: { role: 'assistant', content: [{ type: 'text', text }] } })
    }
    const tool = async (name: string, input: Record<string, unknown>, result: string, ms = 500): Promise<void> => {
      const call = id()
      push({ type: 'assistant', uuid: id(), message: { role: 'assistant', content: [{ type: 'tool_use', id: call, name, input }] } })
      await wait(ms)
      push({ type: 'user', uuid: id(), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: call, content: result }] } })
    }
    const write = async (path: string, ms = 260): Promise<void> => {
      if (!alive) return
      setFiles((f) => touched(f, path))
      setWriting(path)
      await tool('Write', { file_path: path, content: '' }, `Wrote ${path}`, ms)
    }
    // A round of questions: its call in the stream, its card under it; the answer lands as the call's result.
    const asked = async (questions: Question[]): Promise<string> => {
      const call = id()
      push({ type: 'assistant', uuid: id(), message: { role: 'assistant', content: [{ type: 'tool_use', id: call, name: 'mcp__atelier__ask', input: { questions } }] } })
      const text = await new Promise<string>((r) => {
        answer.current = r
        setAsk({ qid: call, session: '', questions })
      })
      setAsk(null)
      push({ type: 'user', uuid: id(), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: call, content: text }] } })
      return text
    }
    // Every message written lands in the conversation; the script waits on one only where the flow waits on the human.
    sent.current = (text) => {
      push({ type: 'user', uuid: id(), timestamp: new Date().toISOString(), message: { role: 'user', content: text } })
      heard.current?.(text)
      heard.current = null
    }
    const human = async (k: string): Promise<string> => {
      state(k, 'waiting')
      const text = await new Promise<string>((r) => (heard.current = r))
      state(k, 'done')
      return text
    }

    void (async () => {
      setRecords([])
      setStates({})
      setFiles([])
      setWriting('')
      state('understand', 'running')
      state('brief', 'running')
      await say(TALK.hello, 300)
      const given = attachedFiles(await human('brief/sources'))
      state('brief/mockup', 'running')
      const figma = /figma\.com\/(?:design|file)\/([\w-]+)/.exec(given.text)
      await say(given.files.length > 0 || figma ? TALK.reading : TALK.listening)
      for (const f of given.files) await tool('Read', { file_path: f }, 'read', 700)
      if (figma) await tool('mcp__framelink__get_figma_data', { fileKey: figma[1] }, '14 frames', 1200)
      state('brief/mockup', 'done')
      state('brief/draft', 'running')
      await say(TALK.findings, 1200)
      for (let i = 0; i < 4; i++) await write('.jarvis/product.md', 700)
      state('brief/draft', 'done')
      state('brief/domains', 'running')
      await say(TALK.domainsIntro)
      for (const [intro, ids] of ROUNDS) {
        await say(TALK[intro])
        state('brief/domains', 'waiting')
        await asked(ids.map(domainQuestion))
        state('brief/domains', 'running')
      }
      state('brief/domains', 'done')
      state('brief/gaps', 'running')
      await say(TALK.gaps)
      state('brief/gaps', 'waiting')
      await asked(GAPS.map((g) => ({ header: g.question, question: g.question, options: g.options.map(([label, why, recommended]) => ({ label, why, recommended })) })))
      state('brief/gaps', 'done')
      await write('.jarvis/product.md')
      await say(`${TALK.brief}\n\n${DRAFT}\n\n${TALK.briefQ}`)
      await human('brief/validate')
      state('brief', 'done')

      state('stack', 'running')
      await say(TALK.stackIntro)
      state('stack/stack', 'waiting')
      await asked(
        PARTS.map((p) => ({
          header: p.name,
          question: TALK.stackQ.replace('{part}', p.name.toLowerCase()),
          options: p.choices.map((c) => ({ label: c.stack, why: c.why, recommended: c.reco, stacks: [c.stack] })),
        })),
      )
      state('stack/stack', 'done')
      await say(`${TALK.layers}\n\n${TALK.layersQ}`)
      await human('stack/layers-ok')
      for (const p of ['.jarvis/architecture.md', '.jarvis/jarvis.yaml']) await write(p, 500)
      state('stack', 'done')
      state('understand', 'done')

      state('ground-rules', 'running')
      await say(TALK.rules)
      for (const [k, p] of [['rules', '.jarvis/guardrails.md'], ['sign-in', '.jarvis/sign-in.md'], ['release', '.jarvis/release.md']]) {
        state(k, 'running')
        await write(p, 900)
        state(k, 'done')
      }
      state('ground-rules', 'done')
      await say(TALK.recapQ)
      await human('recap')

      state('build', 'running')
      state('scaffold', 'running')
      await say(TALK.scaffold)
      for (const p of SKELETON) await write(p, 200)
      state('scaffold', 'done')
      state('prove', 'running')
      await say(TALK.prove)
      for (const c of PROOF) await tool('Bash', { command: c.split(' · ')[0] }, c.split(' · ')[1] ?? 'ok', 900)
      await say(TALK.proveDone)
      state('prove', 'done')
      state('build', 'done')

      state('deliver', 'running')
      await say(TALK.applyQ)
      await human('apply')
      state('ready', 'done')
      state('deliver', 'done')
      setWriting('')
      await say(TALK.done)
    })()
    return () => {
      alive = false
      answer.current = null
      heard.current = null
    }
  }, [run])

  // Where it stands: the phase (or the gate between two), the step at work in it, and that step's own sub-step.
  const busy = (k: string): boolean => states[k] === 'running' || states[k] === 'waiting'
  const at = flow?.steps.find((s) => busy(s.id))
  const step = at?.steps.find((c) => busy(c.id))
  const sub = step?.steps.find((s) => busy(`${step.id}/${s.id}`))
  const node = (s: Step): PipelineNode => {
    const state = (states[s.id] as PipelineState | undefined) ?? 'todo'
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
    <div className="flex h-full min-h-0">
      <nav className="flex w-64 shrink-0 flex-col border-r border-subtle">
        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3">{flow && <Pipeline label={flow.title} nodes={flow.steps.map(node)} />}</div>
        <div className="border-t border-subtle p-2">
          <Button variant="quiet" size="sm" onClick={() => setRun((n) => n + 1)}>
            <RotateCw />
            {t('proto.replay')}
          </Button>
        </div>
      </nav>
      <main className="min-w-0 flex-1">
        <ConversationPreview key={run} s={chatOf(records)} ask={ask} onReply={(text) => answer.current?.(text)} onSend={(text) => sent.current(text)} />
      </main>
      {/* The project's files, once there is one: until then the conversation has the room. */}
      {files.length > 0 && (
        <aside className="anim-appear w-72 shrink-0 overflow-y-auto border-l border-subtle">
          <Explorer files={files} title={t('proto.files')} empty="" words={WORDS} open={writing || null} />
        </aside>
      )}
    </div>
  )
}
