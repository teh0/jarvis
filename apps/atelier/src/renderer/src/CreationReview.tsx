import { useState } from 'react'
import { Check, ChevronRight, FileText, Folder, PenTool } from 'lucide-react'
import { cn } from 'cn'
import { isMono, parseKey, serverOf, type CreationMode, type Decision, type TreeNode } from '../../shared/creation'
import { SHEET_FIELDS } from '../../shared/demo'
import { visibleNodes } from '../../shared/import'
import { blockOfNode, isSeen, liveStateOf, nodeSeen, type LiveState, type ReviewBlock } from '../../shared/review'
import type { CreationStepRow, CreationTodoRow } from '../../shared/creationPlan'
import { formatDuration } from '../../shared/format'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { Prose } from '@/components/design/prose'
import StackLogo from './StackLogo'

/**
 * « Mise en place », read as a review (docs/design/maquettes/mise-en-place.html):
 * on the left the project's structure, live; in the middle what the session
 * wrote, in blocks you read and mark « Vu », as files in a pull request. The
 * same screen for a project imported and one created; only the run, while
 * Jarvis creates, is the creation's own.
 */

// ── The structure, on the left ────────────────────────────────────────────

const LIVE_STATE: Record<LiveState, StateName> = { todo: 'pending', running: 'active', done: 'done', failed: 'error', skipped: 'stopped' }

const durationOf = (x: { started_at: string | null; ended_at: string | null }): number | null =>
  x.started_at && x.ended_at ? Date.parse(x.ended_at) - Date.parse(x.started_at) : null

export function StructureTree({
  tree,
  blocks,
  mode,
  steps,
  root,
  selected,
  flash,
  onSelect,
  diskOnly = false,
}: {
  /** only « Dans le dépôt »: the steps show the rest on their own */
  diskOnly?: boolean
  tree: TreeNode[]
  blocks: ReviewBlock[]
  mode: CreationMode
  /** while Jarvis creates the project: its steps, for the state of each node */
  steps: CreationStepRow[] | null
  /** the folder, shown under « Dans le dépôt » */
  root: string
  /** the block in view */
  selected: string | null
  flash: Set<string>
  onSelect: (block: string) => void
}): React.JSX.Element {
  const importing = mode === 'import'
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  // Many sub-projects: the folders start closed, each saying what it holds.
  const many = tree.filter((n) => n.id.startsWith('part:')).length > 6
  const isOpen = (n: TreeNode): boolean => opened[n.id] ?? (!many && (n.open ?? false))
  const inside = (n: TreeNode): TreeNode[] => {
    const at = tree.indexOf(n)
    const end = tree.findIndex((x, i) => i > at && x.depth <= n.depth)
    return tree.slice(at + 1, end === -1 ? undefined : end).filter((x) => x.id.startsWith('part:'))
  }
  // In a step, only what matters: the sub-projects and the folders holding one — all, on demand.
  const [all, setAll] = useState(false)
  const scopes = tree.flatMap((n) => (n.id.startsWith('part:') && n.path ? [n.path] : []))
  const matters = (n: TreeNode): boolean =>
    n.id.startsWith('part:') || n.id.startsWith('disk:') || n.id.startsWith('group:') || n.file === true || (n.path !== undefined && scopes.some((p) => p !== n.path && p.startsWith(n.path!)))
  const onDisk = tree.filter((n) => !n.inJarvis && n.id !== 'sheet' && n.id !== 'root' && (all || !importing || matters(n)))
  const shown = importing ? visibleNodes(onDisk, isOpen) : onDisk
  const inJarvis = diskOnly ? [] : tree.filter((n) => n.inJarvis || n.id === 'sheet')
  const hasChildren = (n: TreeNode): boolean => {
    const at = tree.indexOf(n)
    return tree[at + 1] !== undefined && tree[at + 1].depth > n.depth && tree[at + 1].path !== undefined
  }
  const check = (n: TreeNode, on: boolean): void => {
    const part = n.decisions[0]
    if (n.id.startsWith('part:') && part) void window.atelier.importKeepPart(part.key, on)
    else if (on && n.path) void window.atelier.importAddFolder(n.path)
  }

  const row = (n: TreeNode, depth: number): React.JSX.Element => {
    const block = blockOfNode(blocks, n.id)
    const live = steps ? liveStateOf(n, steps) : null
    const step = live && steps ? steps.find((x) => x.id === n.id || (n.id === 'root' && x.id === 'folder')) : null
    const ms = step ? durationOf(step) : null
    // A project being created: grey while it doesn't exist.
    const exists = importing || n.id.startsWith('disk:') || live === 'done' || live === 'running' || (live === null && steps !== null && !n.id.startsWith('folder:'))
    const checkable = importing && n.checked !== undefined && (all || n.id.startsWith('part:'))
    const lit = n.decisions.some((d) => flash.has(d.key))
    return (
      <div
        key={n.id}
        className={cn(
          'flex h-[26px] items-center gap-1.5 rounded-[4px] pr-2 text-note',
          block && selected === block ? 'bg-accent text-foreground' : block && 'hover:bg-accent/50',
          lit && 'bg-accent/40',
          !exists && 'text-muted-foreground/70',
          checkable && !n.checked && 'text-muted-foreground',
        )}
        style={{ paddingLeft: 6 + depth * 14 }}
      >
        {importing && n.path !== undefined && hasChildren(n) ? (
          <button
            type="button"
            aria-label={n.name}
            aria-expanded={isOpen(n)}
            onClick={() => setOpened((o) => ({ ...o, [n.id]: !isOpen(n) }))}
            className="flex size-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className={cn('size-3 transition-transform', isOpen(n) && 'rotate-90')} />
          </button>
        ) : (
          <span className="size-4 shrink-0" />
        )}
        {checkable && <Checkbox checked={n.checked} onCheckedChange={(c) => check(n, c === true)} aria-label={n.path ?? n.name} className="size-3.5" />}
        <button type="button" disabled={!block} onClick={() => block && onSelect(block)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
          {n.stack ? (
            <StackLogo stack={n.stack} size={12} />
          ) : (
            <span className="flex size-3 shrink-0 items-center justify-center text-trait">
              {n.inJarvis || n.id === 'sheet' ? <PenTool className="size-3" /> : n.file ? <FileText className="size-3" /> : <Folder className="size-3" />}
            </span>
          )}
          <span className={cn('min-w-0 truncate', !n.inJarvis && n.id !== 'sheet' && 'font-mono')}>{n.name || t('creation.tree.unnamed')}</span>
          {n.stack && <span className="min-w-0 shrink truncate text-muted-foreground">{n.stack}</span>}
        </button>
        <span className="ml-auto flex shrink-0 items-center gap-1 font-mono text-micro text-muted-foreground">
          {importing && n.path !== undefined && !isOpen(n) && inside(n).length > 0 && (
            <>
              {[...new Set(inside(n).flatMap((x) => (x.stack ? [x.stack] : [])))].slice(0, 4).map((x) => (
                <StackLogo key={x} stack={x} size={11} />
              ))}
              <span className="ml-0.5">{inside(n).length}</span>
            </>
          )}
          {live && live !== 'todo' ? (
            <>
              <StateIcon state={LIVE_STATE[live]} muted={live !== 'failed'} size={11} />
              {ms !== null && ms >= 1000 && formatDuration(ms)}
            </>
          ) : live === 'todo' ? (
            <StateIcon state="pending" muted size={11} />
          ) : (
            nodeSeen(blocks, n.id) && <Check className="size-3" aria-label={t('review.seen')} />
          )}
        </span>
      </div>
    )
  }

  const rootNode = tree.find((n) => n.id === 'root')
  return (
    <div className="flex flex-col py-1">
      {!diskOnly && (
        <h3 className="flex items-center gap-1.5 px-3 pb-1 pt-3 text-note font-medium text-muted-foreground">
          <span className="shrink-0">{t('review.tree.disk')}</span>
          <span className="min-w-0 truncate font-mono font-normal">{root.replace(/^\/Users\/[^/]+/, '~') || rootNode?.name}</span>
        </h3>
      )}
      {shown.map((n) => row(n, n.depth - 1))}
      {importing && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mx-3 mt-1 self-start text-left text-note text-muted-foreground underline decoration-border underline-offset-[3px] hover:text-foreground">
          {all ? t('review.tree.lessFolders') : t('review.tree.allFolders')}
        </button>
      )}
      {!diskOnly && (inJarvis.length > 0 || (rootNode?.decisions.length ?? 0) > 0) && (
        <h3 className="px-3 pb-1 pt-4 text-note font-medium text-muted-foreground">{t('review.tree.jarvis')}</h3>
      )}
      {inJarvis.flatMap((n) => [
        row(n, 0),
        // The sheet's parts under it, one line each.
        ...(n.id === 'sheet'
          ? blocks
              .filter((b) => b.id.startsWith('sheet.'))
              .map((b) => row({ id: b.id, name: SHEET_FIELDS.find((f) => `sheet.${f.id}` === b.id)?.name ?? b.id, depth: 1, inJarvis: true, decisions: b.decisions }, 1))
          : []),
      ])}
      {!diskOnly && rootNode && rootNode.decisions.length > 0 && row({ ...rootNode, name: t('review.block.root'), inJarvis: true }, 0)}
    </div>
  )
}

// ── The blocks, in the middle ─────────────────────────────────────────────


/**
 * The sub-projects of an imported project, as a data table: a group per top
 * folder (sticky 32 px header on `muted`, its count), a 32 px row per
 * sub-project — kept or not, logo, name, folder in mono, stack, architecture.
 */
export function PartTable({ tree }: { tree: TreeNode[] }): React.JSX.Element {
  const parts = tree.filter((n) => n.id.startsWith('part:'))
  const groups = [...new Set(parts.map((n) => (n.path ?? '').split('/')[0] || '.'))]
  return (
    <>
      {groups.map((g) => {
        const mine = parts.filter((n) => ((n.path ?? '').split('/')[0] || '.') === g)
        return (
          <div key={g}>
            <div className="sticky top-0 flex h-8 items-center gap-2 border-b bg-muted px-3 text-note text-muted-foreground">
              <span className="font-mono">{g === '.' ? './' : `${g}/`}</span>
              <span className="font-mono">{mine.length}</span>
            </div>
            {mine.map((n) => {
              const part = n.decisions[0]
              const arch = n.decisions.find((d) => d.key.endsWith('.architecture'))
              return (
                <div key={n.id} className={cn('grid h-8 grid-cols-[16px_16px_minmax(0,160px)_minmax(0,200px)_minmax(0,1fr)] items-center gap-2 border-b px-3 last:border-b-0', n.checked === false && 'text-muted-foreground')}>
                  <Checkbox
                    checked={n.checked}
                    onCheckedChange={(c) => part && void window.atelier.importKeepPart(part.key, c === true)}
                    aria-label={n.path}
                    className="size-3.5"
                  />
                  {n.stack ? <StackLogo stack={n.stack} size={13} /> : <Folder className="size-3 text-trait" />}
                  <span className="truncate text-ui">{part?.label || n.name}</span>
                  <span className="truncate font-mono text-note text-muted-foreground">{part?.value}</span>
                  <span className="truncate text-note text-muted-foreground" title={arch?.value}>
                    {[n.stack, arch?.value].filter(Boolean).join(' · ')}
                  </span>
                </div>
              )
            })}
          </div>
        )
      })}
    </>
  )
}

/**
 * Where the review stands, as the « Progression » of a ticket but wide: a
 * column per big step — its name and count —, a segment per point, gray
 * (validated, shown, left), never a state color. A click goes to the point.
 */
export function ReviewProgress({
  columns,
  current,
  onGo,
}: {
  columns: { id: string; name: string; points: { id: string; done: boolean; name: string }[] }[]
  current: string
  onGo: (id: string) => void
}): React.JSX.Element {
  return (
    <div className="flex gap-3">
      {columns.map((c) => {
        const on = c.points.some((p) => p.id === current) || c.id === current
        return (
          <div key={c.id} className="flex min-w-0 flex-col gap-1.5" style={{ flex: Math.max(c.points.length, 1) }}>
            <button
              type="button"
              onClick={() => onGo(c.points.find((p) => !p.done)?.id ?? c.points[0]?.id ?? c.id)}
              className={cn('flex items-baseline gap-1.5 text-left text-note hover:text-foreground', on ? 'font-medium text-foreground' : 'text-muted-foreground')}
            >
              <span className="truncate">{c.name}</span>
              {c.points.length > 0 && (
                <span className="font-mono font-normal text-muted-foreground">
                  {c.points.filter((p) => p.done).length}/{c.points.length}
                </span>
              )}
            </button>
            <div className="flex gap-[3px]">
              {(c.points.length > 0 ? c.points : [{ id: c.id, done: false, name: c.name }]).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.name}
                  aria-label={p.name}
                  aria-current={p.id === current}
                  onClick={() => onGo(p.id)}
                  className={cn(
                    'h-1.5 min-w-2 flex-1 rounded-[1.5px] transition-colors',
                    p.done ? 'bg-muted-foreground/70' : 'bg-muted-foreground/15 hover:bg-muted-foreground/30',
                    p.id === current && 'outline outline-1 outline-offset-2 outline-foreground/60',
                  )}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * The parts of a project being created, one row each — logo, folder in mono,
 * name, stack — that opens on its decisions, editable in place.
 */
export function PartRows({ blocks, tree, mode, flash }: { blocks: ReviewBlock[]; tree: TreeNode[]; mode: CreationMode; flash: Set<string> }): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <>
      {blocks.map((b) => {
        const n = tree.find((x) => x.id === b.id)
        const part = b.decisions[0]
        const on = open === b.id
        return (
          <div key={b.id} id={`block-${b.id}`}>
            <button type="button" onClick={() => setOpen(on ? null : b.id)} aria-expanded={on} className="flex h-8 w-full items-center gap-2 px-3 text-left hover:bg-accent/40">
              <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', on && 'rotate-90')} />
              {n?.stack ? <StackLogo stack={n.stack} size={14} /> : <Folder className="size-3.5 text-trait" />}
              <span className="shrink-0 font-mono text-note">{part?.value}</span>
              <span className="truncate text-ui">{part?.label}</span>
              <span className="ml-auto truncate text-note text-muted-foreground">{n?.stack}</span>
              {isSeen(b) && <StateIcon state="done" muted size={12} />}
            </button>
            {on && (
              <div className="divide-y border-t px-2">
                {b.decisions.map((d) => (
                  <DecisionRow key={d.key} d={d} lit={flash.has(d.key)} mode={mode} />
                ))}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}

/** A decision's name on screen: the fixed fields by their word, the others by their own label. */
function labelOf(d: Decision): string {
  const k = parseKey(d.key)
  if (!k) return d.key
  switch (k.kind) {
    case 'project':
      return t(`creation.field.${k.field}`)
    case 'stack':
    case 'architecture':
      return t(`creation.field.${k.kind}`)
    case 'manifest':
      return t(`creation.field.${k.part}`)
    case 'mcp':
      return d.value
    case 'figma':
      return k.id === 'none' ? t('creation.field.noDesign') : d.label || t('creation.field.figma')
    case 'part':
      return t('review.field.folder')
    default:
      return d.label || d.key
  }
}

/** One decision: its name, its value — a click edits it —, its why. */
export function DecisionRow({ d, lit, mode }: { d: Decision; lit: boolean; mode: CreationMode }): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(d.value)
  const [error, setError] = useState('')
  const k = parseKey(d.key)
  const long = k?.kind === 'manifest'
  // An imported project is described as it is: its folders and its place don't move.
  const fixed = (k?.kind === 'figma' && k.id === 'none') || (mode === 'import' && (k?.kind === 'part' || d.key === 'project.location'))
  const server = serverOf(d)
  const mono = isMono(d.key) && k?.kind !== 'mcp'
  const value = k?.kind === 'mcp' ? server?.usage || d.why : d.value

  const save = (): void => {
    const v = draft.trim()
    if (!v || v === d.value) {
      setEditing(false)
      return
    }
    void window.atelier.creationEdit(d.key, v, mode).then((r) => {
      if (r.ok) {
        setEditing(false)
        setError('')
      } else setError(t(`creation.invalid.${r.reason}` as MessageKey))
    })
  }

  return (
    <div id={`decision-${d.key}`} className={cn('px-1 py-1.5 transition-colors', lit && 'bg-accent/40')}>
      <div className="flex min-h-7 items-start gap-3">
        <span className={cn('w-32 shrink-0 truncate pt-1 text-note text-muted-foreground', k?.kind === 'mcp' && 'font-mono')}>{labelOf(d)}</span>
        {editing && k?.kind !== 'mcp' ? (
          long ? (
            <Textarea
              autoFocus
              rows={8}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                submitOnCmdEnter(save)(e)
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(false)
                }
              }}
              onBlur={() => setEditing(false)}
              className="min-w-0 flex-1 text-ui"
            />
          ) : (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save()
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setEditing(false)
                }
              }}
              className={cn('h-6 min-w-0 flex-1 rounded-[4px] border bg-background px-1.5 outline-none focus:ring-2 focus:ring-ring/50', mono ? 'font-mono text-note' : 'text-ui')}
            />
          )
        ) : (
          <button
            type="button"
            disabled={fixed || k?.kind === 'mcp'}
            onClick={() => {
              setDraft(d.value)
              setError('')
              setEditing(true)
            }}
            title={fixed ? undefined : t('creation.detail.edit')}
            className={cn(
              '-mx-1 flex min-h-7 min-w-0 flex-1 items-center gap-1.5 rounded-[4px] px-1 text-left enabled:hover:bg-accent/60',
              mono ? 'font-mono text-note' : 'text-lecture',
              long && 'py-1',
            )}
          >
            {k?.kind === 'stack' && <StackLogo stack={d.value} size={13} />}
            {long ? (
              <Prose text={value} className="min-w-0" />
            ) : (
              <span className="min-w-0">{k?.kind === 'figma' && fixed ? t('creation.tree.noDesign') : value}</span>
            )}
          </button>
        )}
        {d.state === 'created' && (
          <span className="flex shrink-0 pt-1.5" title={t('creation.decision.created')}>
            <StateIcon state="done" size={13} />
          </span>
        )}
      </div>
      {error && <div className="pb-0.5 pl-[140px] text-note text-etat-danger-texte">{error}</div>}
      {d.state === 'created' && d.proof && <div className="break-all pb-0.5 pl-[140px] font-mono text-note text-etat-succes-texte">{d.proof}</div>}
      {k?.kind !== 'mcp' && (d.why || (d.by === 'you' && d.key !== 'project.location')) && (
        <div className="pb-0.5 pl-[140px] text-note text-muted-foreground">{d.by === 'you' ? t('creation.detail.byYou') : d.why}</div>
      )}
      {server && server.vars.length > 0 && (
        <div className="flex flex-col gap-0.5 pb-1 pl-[140px] text-note text-muted-foreground">
          {server.vars.map((v) => (
            <span key={v} className="font-mono">
              {v}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ── The run, while Jarvis creates the project ─────────────────────────────

/**
 * Once you said « Créer »: the steps, GitHub Actions style — the running one
 * and the failed one open —, then what is left to you.
 */
export function RunBlock({
  steps,
  todos,
  state,
  onResume,
}: {
  steps: CreationStepRow[]
  todos: CreationTodoRow[]
  state: 'open' | 'creating' | 'created' | string
  onResume: () => void
}): React.JSX.Element {
  const failed = steps.find((x) => x.state === 'failed') ?? null
  const outcome: { state: StateName; title: MessageKey } =
    state === 'created'
      ? { state: 'done', title: 'creation.run.created' }
      : state === 'creating'
        ? { state: 'active', title: 'creation.run.running' }
        : { state: 'error', title: 'creation.run.failed' }
  const [open, setOpen] = useState<boolean | null>(null)
  const shown = open ?? state !== 'created'
  return (
    <section className="rounded-md border bg-card">
      <button
        type="button"
        onClick={() => setOpen(!shown)}
        className={cn('flex h-9 w-full items-center gap-2 rounded-md bg-surface-panneau px-2 text-left', shown && 'rounded-b-none border-b')}
      >
        <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', shown && 'rotate-90')} />
        <StateLabel state={outcome.state} label={t(outcome.title)} />
        <span className="font-mono text-note text-muted-foreground">
          {t('review.steps', { done: steps.filter((x) => x.state === 'done' || x.state === 'skipped').length, total: steps.length })}
        </span>
        <span className="flex-1" />
        {failed && state === 'open' && (
          <Button
            size="sm"
            className="h-6 px-2 text-note"
            onClick={(e) => {
              e.stopPropagation()
              onResume()
            }}
          >
            {t('creation.run.resume')}
          </Button>
        )}
      </button>
      {shown && steps.map((x) => <StepLine key={x.position} step={x} opened={x.state === 'failed'} />)}
      {state === 'created' && todos.length > 0 && (
        <div className="border-t px-3 py-2">
          <h4 className="mb-1 text-note font-medium text-muted-foreground">{t('creation.confirm.todos')}</h4>
          <ul className="flex flex-col gap-1">
            {todos.map((x) => (
              <li key={x.id}>
                <label className="flex items-start gap-2 text-ui">
                  <Checkbox className="mt-0.5" checked={x.done} onCheckedChange={(v) => void window.atelier.creationTodo(x.id, v === true)} />
                  <span className={cn(x.done && 'text-muted-foreground line-through')}>
                    {x.label}
                    {x.command && <span className="block break-all font-mono text-note text-muted-foreground">{x.command}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

/** A step's line: chevron, state, name, command in mono, exit code and duration at the right; its output inside. */
function StepLine({ step, opened }: { step: CreationStepRow; opened: boolean }): React.JSX.Element {
  // The failed step opens of its own; a choice by hand wins.
  const [choice, setChoice] = useState<boolean | null>(null)
  const open = choice ?? opened
  const duration = durationOf(step)
  return (
    <div className="border-b last:border-b-0">
      <button type="button" onClick={() => setChoice(!open)} aria-expanded={open} className="flex h-8 w-full items-center gap-2 px-3 text-left hover:bg-accent/40">
        <StateIcon state={LIVE_STATE[step.state]} muted size={13} />
        <span className="shrink-0 text-ui">{step.label}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">{step.command}</span>
        <span className="shrink-0 font-mono text-note tabular-nums text-muted-foreground">
          {step.state === 'skipped' ? t('creation.run.skipped') : step.code !== null ? t('creation.run.code', { code: step.code }) : ''}
          {duration !== null && duration >= 1000 ? ` · ${formatDuration(duration)}` : ''}
        </span>
      </button>
      {open && (
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all bg-muted px-3 py-2 pl-9 font-mono text-note text-muted-foreground">
          {step.output.trim() || t('creation.run.noOutput')}
        </pre>
      )}
    </div>
  )
}
