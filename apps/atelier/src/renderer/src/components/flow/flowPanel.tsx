// The flow's side panel (shell/sidePanel.tsx): its context read from the source's comment block, then the source,
// editable — the drawing beside follows each change, the file saved to the project.
import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import type { MessageKey } from '../../../../shared/i18n'
import { t } from '../../../../shared/i18n'
import { flowContext, flowCounts, flowNodes, linesOf, nodeAt, STEP_KINDS, type FlowField } from '../../../../shared/flowSource'
import { Loader2, TriangleAlert } from '@/components/ui/icons'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import { useGitWatch } from '@/lib/gitWatch'
import { FlowEditor } from './flowEditor'
import { editFlow, flowKey, readFlow, setFlow, useFlowState } from './flowStore'

/** The context's keys Jarvis names; any other is shown under its own key. */
const NAMED = ['task', 'who', 'success', 'about', 'decided', 'deferred'] as const
type Named = (typeof NAMED)[number]
const isNamed = (k: string): k is Named => (NAMED as readonly string[]).includes(k)

/** The fields grouped by key, in their first order: a key written several times is one list. */
const grouped = (fields: FlowField[]): { key: string; values: string[] }[] => {
  const out: { key: string; values: string[] }[] = []
  for (const f of fields) {
    const known = out.find((g) => g.key === f.key)
    if (known) known.values.push(f.value)
    else out.push({ key: f.key, values: [f.value] })
  }
  return out
}

export function FlowPanel({ project, slug, file }: { project: string; slug: string; file: string }): React.JSX.Element {
  const key = flowKey(project, file)
  const state = useFlowState(key)
  const [save, setSave] = useState<'idle' | 'saving' | 'saved' | 'refused'>('idle')
  useGitWatch(project, () => void readFlow(key, slug, file))
  useEffect(() => {
    setFlow(key, { panel: true })
    return () => setFlow(key, { panel: false })
  }, [key])

  const text = state.text
  const nodes = useMemo(() => (text === null ? [] : flowNodes(text)), [text])
  const context = useMemo(() => (text === null ? { fields: [] } : flowContext(text)), [text])
  const counts = useMemo(() => (text === null ? null : flowCounts(text)), [text])
  const current = state.cursor ?? state.focus?.id ?? null
  const marked = useMemo(() => (current ? linesOf(nodes, current) : []), [nodes, current])
  // A node chosen on the drawing, or the error's line asked for: brought in view, once per ask.
  const [jump, setJump] = useState<{ line: number; n: number } | null>(null)
  const chosen = useMemo(() => (state.focus ? { line: linesOf(nodes, state.focus.id)[0] ?? 0, n: state.focus.n } : null), [state.focus]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setJump(null), [state.focus])
  const reveal = jump ?? chosen

  if (text === null) return <EmptyState icon={Loader2}>{t('canvas.flow.drawing')}</EmptyState>
  const tally = counts ? STEP_KINDS.filter((k) => counts[k] > 0).map((k) => t(`canvas.flow.count.${k}`, { count: counts[k] })) : []
  const status = state.text !== state.saved ? (save === 'refused' ? 'refused' : 'saving') : save === 'idle' ? null : 'saved'
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {(context.fields.length > 0 || tally.length > 0) && (
        <section className="flex max-h-[45%] shrink-0 flex-col gap-4 overflow-y-auto border-b border-region px-4 pt-3.5 pb-4">
          {grouped(context.fields).map((g) => (
            <div key={g.key} className="flex flex-col gap-1">
              <h3 className="text-xs text-muted">{isNamed(g.key) ? t(`canvas.flow.field.${g.key}`) : g.key}</h3>
              {g.values.length === 1 ? (
                <p className={cn(g.key === 'task' ? 'text-md font-medium text-strong' : 'text-sm text-default')}>{g.values[0]}</p>
              ) : (
                <ol className="flex flex-col gap-1.5">
                  {g.values.map((v, i) => (
                    <li key={i} className="grid grid-cols-[1.25rem_1fr] text-sm text-default">
                      <span className="font-mono text-xs leading-5 text-faint">{i + 1}</span>
                      {v}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
          {tally.length > 0 && (
            <div className="flex flex-col gap-1">
              <h3 className="text-xs text-muted">{t('canvas.flow.counts')}</h3>
              <p className="text-sm text-default tabular-nums">{tally.join(' · ')}</p>
            </div>
          )}
        </section>
      )}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-region px-4">
        <span className="text-xs font-medium text-default">{t('canvas.flow.source')}</span>
        <code className="min-w-0 truncate font-mono text-xs text-faint">{file}</code>
        {status && <span className={cn('ml-auto shrink-0 text-xs', status === 'refused' ? 'text-danger-text' : 'text-muted')}>{t(`canvas.flow.${status}` satisfies MessageKey)}</span>}
      </div>
      <FlowEditor
        text={text}
        marked={marked}
        error={state.error?.line}
        reveal={reveal}
        onChange={(next) => {
          setSave('saving')
          editFlow(key, next, (body) =>
            window.atelier.designWrite(project, file, body).then((ok) => {
              setSave(ok ? 'saved' : 'refused')
              return ok
            }),
          )
        }}
        onCursor={(line, column) => setFlow(key, { cursor: nodeAt(nodes, line, column) })}
      />
      {state.error && (
        <Pressable
          role="alert"
          title={state.error.line ? t('canvas.flow.goToLine', { line: state.error.line }) : undefined}
          onClick={() => state.error?.line && setJump({ line: state.error.line, n: (jump?.n ?? 0) + 1 })}
          className="flex shrink-0 items-start gap-2 border-t border-region px-4 py-2.5 text-left transition-colors duration-120 hover:bg-interactive-hover"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger-text" />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm text-default">
              {state.error.line ? t(state.drawn ? 'canvas.flow.broken' : 'canvas.flow.brokenFirst', { line: state.error.line }) : t('canvas.flow.brokenNoLine')}
            </span>
            <code className="font-mono text-xs break-words whitespace-pre-wrap text-muted">{state.error.message}</code>
          </span>
        </Pressable>
      )}
    </div>
  )
}
