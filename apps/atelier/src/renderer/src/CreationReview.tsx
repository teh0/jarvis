import { useState } from 'react'
import { Check, ChevronRight, FileText, Folder, MessageSquare, PenTool } from 'lucide-react'
import { cn } from 'cn'
import { isMono, parseKey, serverOf, type CreationMode, type Decision, type TreeNode } from '../../shared/creation'
import { SHEET_FIELDS, type ProjectSheet } from '../../shared/demo'
import { visibleNodes } from '../../shared/import'
import { blockOfNode, isSeen, liveStateOf, nodeSeen, type LiveState, type ReviewBlock, type ReviewGroup } from '../../shared/review'
import type { CreationStepRow, CreationTodoRow } from '../../shared/creationPlan'
import { formatDuration } from '../../shared/format'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { Prose } from '@/components/design/prose'
import { SheetPartRow } from './CreationReady'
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
}: {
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
  const onDisk = tree.filter((n) => !n.inJarvis && n.id !== 'sheet' && n.id !== 'root')
  const shown = importing ? visibleNodes(onDisk, isOpen) : onDisk
  const inJarvis = tree.filter((n) => n.inJarvis || n.id === 'sheet')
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
    // A project being created: grey while it doesn't exist, + once it does.
    const exists = importing || n.id.startsWith('disk:') || live === 'done' || live === 'running' || (live === null && steps !== null && !n.id.startsWith('folder:'))
    const created = !importing && (n.id.startsWith('disk:') || live === 'done' || live === 'running')
    const checkable = importing && n.checked !== undefined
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
        {importing && checkable && hasChildren(n) ? (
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
        <span className={cn('w-2.5 shrink-0 text-center font-mono', created || n.inJarvis || n.id === 'sheet' ? 'text-diff-ajout-texte' : 'text-transparent')}>
          {created || ((n.inJarvis || n.id === 'sheet') && exists) ? '+' : ''}
        </span>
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
      <h3 className="flex items-center gap-1.5 px-3 pb-1 pt-3 text-note font-medium text-muted-foreground">
        <span className="shrink-0">{t('review.tree.disk')}</span>
        <span className="min-w-0 truncate font-mono font-normal">{root.replace(/^\/Users\/[^/]+/, '~') || rootNode?.name}</span>
      </h3>
      {shown.map((n) => row(n, n.depth - 1))}
      {(inJarvis.length > 0 || (rootNode?.decisions.length ?? 0) > 0) && (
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
      {rootNode && rootNode.decisions.length > 0 && row({ ...rootNode, name: t('review.block.root'), inJarvis: true }, 0)}
    </div>
  )
}

// ── The blocks, in the middle ─────────────────────────────────────────────

const GROUPS: Record<ReviewGroup, MessageKey> = {
  sheet: 'review.group.sheet',
  parts: 'review.group.parts',
  project: 'review.group.project',
  tools: 'review.group.tools',
  settings: 'review.group.settings',
}

/** A block's name and where it comes from. */
function titleOf(b: ReviewBlock, tree: TreeNode[]): { title: string; mono: boolean; source: string; stack?: string } {
  const first = b.decisions[0]
  if (b.id.startsWith('sheet.')) {
    const f = SHEET_FIELDS.find((x) => `sheet.${x.id}` === b.id)
    return { title: f?.name ?? b.id, mono: false, source: first?.why ?? '' }
  }
  if (b.id.startsWith('part:')) {
    const n = tree.find((x) => x.id === b.id)
    return { title: first?.value ?? b.id, mono: true, source: [first?.label, n?.stack].filter(Boolean).join(' · '), stack: n?.stack }
  }
  switch (b.id) {
    case 'parts':
      return { title: t('review.block.parts'), mono: false, source: String(b.decisions.filter((d) => parseKey(d.key)?.kind === 'part').length) }
    case 'manifest':
      return { title: t('review.block.manifest'), mono: false, source: 'AGENTS.md' }
    case 'choices':
      return { title: t('review.block.choices'), mono: false, source: String(b.decisions.length) }
    case 'mcp':
      return { title: t('review.block.mcp'), mono: false, source: `.mcp.json · ${b.decisions.map((d) => d.value).join(', ')}` }
    case 'figma':
      return { title: t('review.block.figma'), mono: false, source: t('review.inJarvis') }
    default:
      return { title: t('review.block.root'), mono: false, source: t('review.inJarvis') }
  }
}

export function ReviewColumn({
  blocks,
  tree,
  mode,
  sheet,
  flash,
  opened,
  onToggle,
  onTalk,
  steps,
  run,
  empty,
  created = false,
  sheetTab,
  onSheetTab,
}: {
  /** the project exists: nothing left to mark « Vu » */
  created?: boolean
  /** the part of the sheet shown in its tabs; null: the first left to read */
  sheetTab: string | null
  onSheetTab: (id: string) => void
  blocks: ReviewBlock[]
  tree: TreeNode[]
  mode: CreationMode
  sheet: ProjectSheet | null
  flash: Set<string>
  opened: Record<string, boolean>
  onToggle: (id: string, open: boolean) => void
  onTalk: (title: string) => void
  steps: CreationStepRow[] | null
  /** while Jarvis creates the project, or once it did: the run, first */
  run: React.ReactNode
  empty: string
}): React.JSX.Element {
  let group: ReviewGroup | null = null
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-3">
      {run}
      {blocks.length === 0 && !run && <p className="pt-2 text-ui text-muted-foreground">{empty}</p>}
      {blocks.map((b) => {
        const heading = b.group !== group
        group = b.group
        // The sheet's parts: one block, a tab each.
        if (b.id.startsWith('sheet.') && !heading) return null
        if (b.id.startsWith('sheet.'))
          return (
            <div key="sheet" className="flex flex-col gap-3">
              <h3 className="pt-2 text-note font-medium text-muted-foreground">{t(GROUPS.sheet)}</h3>
              <SheetTabs
                parts={blocks.filter((x) => x.id.startsWith('sheet.'))}
                current={sheetTab}
                onCurrent={onSheetTab}
                mode={mode}
                sheet={sheet}
                flash={flash}
                onTalk={onTalk}
                created={created}
              />
            </div>
          )
        return (
          <div key={b.id} className="flex flex-col gap-3">
            {heading && <h3 className="pt-2 text-note font-medium text-muted-foreground">{t(GROUPS[b.group])}</h3>}
            <Block
              block={b}
              head={titleOf(b, tree)}
              tree={tree}
              mode={mode}
              sheet={sheet}
              flash={flash}
              open={opened[b.id] ?? !isSeen(b)}
              onToggle={(o) => onToggle(b.id, o)}
              onTalk={onTalk}
              step={steps?.find((x) => x.id === b.id) ?? null}
              created={created}
            />
          </div>
        )
      })}
    </div>
  )
}

/**
 * The sheet in one block, a tab per part (Lancer, Voir…): a check on the
 * parts read; « Vu » accepts the part shown and goes to the next one left.
 */
function SheetTabs({
  parts,
  current,
  onCurrent,
  mode,
  sheet,
  flash,
  onTalk,
  created,
}: {
  parts: ReviewBlock[]
  current: string | null
  onCurrent: (id: string) => void
  mode: CreationMode
  sheet: ProjectSheet | null
  flash: Set<string>
  onTalk: (title: string) => void
  created: boolean
}): React.JSX.Element {
  const shown = parts.find((p) => p.id === current) ?? parts.find((p) => !isSeen(p)) ?? parts[0]
  const name = (b: ReviewBlock): string => SHEET_FIELDS.find((f) => `sheet.${f.id}` === b.id)?.name ?? b.id
  const seen = isSeen(shown)
  const proposal = shown.decisions[0] ?? null
  const accept = (): void => {
    for (const d of shown.decisions) if (d.state === 'proposed') void window.atelier.creationAccept(d.key, mode)
    // On to the next part left to read, as « Viewed » moves on to the next file.
    const at = parts.indexOf(shown)
    const next = [...parts.slice(at + 1), ...parts.slice(0, at)].find((p) => !isSeen(p))
    if (next) onCurrent(next.id)
  }
  const done = parts.filter(isSeen).length
  return (
    <section id="block-sheet" className={cn('scroll-mt-4 rounded-md border bg-card', shown.decisions.some((d) => flash.has(d.key)) && 'ring-2 ring-ring/30')}>
      <div className="flex h-9 items-stretch gap-0.5 rounded-t-md border-b bg-surface-panneau px-1.5">
        {parts.map((p) => (
          <div key={p.id} className={cn('-mb-px flex items-center border-b-2', p === shown ? 'border-foreground' : 'border-transparent')}>
            <button
              type="button"
              aria-current={p === shown}
              onClick={() => onCurrent(p.id)}
              className={cn('flex h-7 items-center gap-1.5 rounded px-2 text-ui hover:bg-accent', p === shown ? 'font-medium text-foreground' : 'text-muted-foreground')}
            >
              {name(p)}
              {isSeen(p) && <Check className="size-3 text-muted-foreground" aria-label={t('review.seen')} />}
            </button>
          </div>
        ))}
        <span className="ml-auto flex items-center pr-1 font-mono text-note text-muted-foreground">
          {t('review.seenCount', { seen: done, total: parts.length })}
        </span>
      </div>
      <div className="flex min-h-9 items-center gap-2 px-4 pt-2">
        <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">{proposal?.why}</span>
        {proposal?.by === 'you' && (
          <span className="flex shrink-0 items-center gap-1 text-note text-etat-succes-texte">
            <Check className="size-3" /> {t('review.corrected')}
          </span>
        )}
        <Button variant="outline" size="sm" className="h-6 shrink-0 gap-1 px-2 text-note" onClick={() => onTalk(name(shown))}>
          <MessageSquare className="size-3" /> {t('review.talk')}
        </Button>
        {!created && (
          <button
            type="button"
            onClick={accept}
            disabled={seen}
            title={seen ? t('review.seenHint') : t('review.markSeen')}
            className="flex h-6 shrink-0 items-center gap-1.5 rounded-md border bg-card px-2 text-note text-secondary-foreground enabled:hover:bg-accent/60"
          >
            <span className={cn('flex size-3.5 items-center justify-center rounded-[4px] border', seen ? 'border-secondary-foreground bg-secondary-foreground text-card' : 'border-trait')}>
              {seen && <Check className="size-2.5" strokeWidth={3} />}
            </span>
            {t('review.seen')}
          </button>
        )}
      </div>
      <div className="px-4 pb-3 pt-1">
        <SheetPartRow
          key={shown.id}
          bare
          name=""
          current={sheet?.[shown.id.slice('sheet.'.length) as keyof ProjectSheet]?.trim() ?? ''}
          proposal={proposal}
          mode={mode}
          lit={false}
        />
      </div>
    </section>
  )
}

function Block({
  block,
  head,
  tree,
  mode,
  sheet,
  flash,
  open,
  onToggle,
  onTalk,
  step,
  created,
}: {
  created: boolean
  block: ReviewBlock
  head: ReturnType<typeof titleOf>
  tree: TreeNode[]
  mode: CreationMode
  sheet: ProjectSheet | null
  flash: Set<string>
  open: boolean
  onToggle: (open: boolean) => void
  onTalk: (title: string) => void
  step: CreationStepRow | null
}): React.JSX.Element {
  const seen = isSeen(block)
  const lit = block.decisions.some((d) => flash.has(d.key))
  // The folder you chose is yours from the start: not a correction.
  const byYou = block.decisions.some((d) => d.by === 'you' && d.key !== 'project.location')
  const accept = (): void => {
    for (const d of block.decisions) if (d.state === 'proposed') void window.atelier.creationAccept(d.key, mode)
    onToggle(false)
  }
  return (
    <section id={`block-${block.id}`} className={cn('scroll-mt-4 rounded-md border bg-card transition-colors', lit && 'ring-2 ring-ring/30')}>
      <div className={cn('flex h-9 items-center gap-2 rounded-md bg-surface-panneau pl-2 pr-2', open && 'rounded-b-none border-b')}>
        <button type="button" aria-expanded={open} onClick={() => onToggle(!open)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <ChevronRight className={cn('size-3.5 shrink-0 text-trait transition-transform', open && 'rotate-90')} />
          {head.stack && <StackLogo stack={head.stack} size={13} />}
          <span className={cn('shrink-0 text-ui', seen ? 'font-medium text-muted-foreground' : 'font-semibold', head.mono && 'font-mono text-note')}>{head.title}</span>
          <span className="min-w-0 truncate font-mono text-note text-muted-foreground">{head.source}</span>
        </button>
        {step && step.state !== 'todo' && (
          <span className="flex shrink-0 items-center gap-1 font-mono text-note text-muted-foreground">
            <StateIcon state={LIVE_STATE[step.state]} muted={step.state !== 'failed'} size={12} />
            {(durationOf(step) ?? 0) >= 1000 && formatDuration(durationOf(step)!)}
          </span>
        )}
        {byYou && (
          <span className="flex shrink-0 items-center gap-1 text-note text-etat-succes-texte">
            <Check className="size-3" /> {t('review.corrected')}
          </span>
        )}
        <Button variant="outline" size="sm" className="h-6 shrink-0 gap-1 px-2 text-note" onClick={() => onTalk(head.title)}>
          <MessageSquare className="size-3" /> {t('review.talk')}
        </Button>
        {!created && <button
          type="button"
          onClick={accept}
          disabled={seen}
          title={seen ? t('review.seenHint') : t('review.markSeen')}
          className="flex h-6 shrink-0 items-center gap-1.5 rounded-md border bg-card px-2 text-note text-secondary-foreground enabled:hover:bg-accent/60"
        >
          <span className={cn('flex size-3.5 items-center justify-center rounded-[4px] border', seen ? 'border-secondary-foreground bg-secondary-foreground text-card' : 'border-trait')}>
            {seen && <Check className="size-2.5" strokeWidth={3} />}
          </span>
          {t('review.seen')}
        </button>}
      </div>
      {open && (
        <div className="px-4 py-3">
          {block.id.startsWith('sheet.') ? (
            <SheetPartRow
              bare
              name=""
              current={sheet?.[block.id.slice('sheet.'.length) as keyof ProjectSheet]?.trim() ?? ''}
              proposal={block.decisions[0] ?? null}
              mode={mode}
              lit={false}
            />
          ) : block.id === 'parts' ? (
            <PartsList tree={tree} nodes={block.nodes} mode={mode} />
          ) : (
            <div className="-mx-1 divide-y">
              {block.decisions.map((d) => (
                <DecisionRow key={d.key} d={d} lit={flash.has(d.key)} mode={mode} />
              ))}
            </div>
          )}
          {step && step.state !== 'todo' && (
            <div className="-mx-4 -mb-3 mt-3 border-t">
              <StepLine step={step} opened={step.state === 'running' || step.state === 'failed'} />
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/** Many sub-projects, one line each: logo, name, folder, stack, architecture. */
function PartsList({ tree, nodes, mode }: { tree: TreeNode[]; nodes: string[]; mode: CreationMode }): React.JSX.Element {
  const parts = nodes.map((id) => tree.find((n) => n.id === id)).filter((n): n is TreeNode => n !== undefined)
  return (
    <div className="-mx-1 flex flex-col">
      {parts.map((n) => {
        const part = n.decisions[0]
        const arch = n.decisions.find((d) => d.key.endsWith('.architecture'))
        return (
          <div key={n.id} className={cn('grid grid-cols-[16px_minmax(0,180px)_minmax(0,1fr)] items-baseline gap-x-2 rounded-[4px] px-1 py-1', mode === 'import' && n.checked === false && 'opacity-50')}>
            <span className="self-center">{n.stack ? <StackLogo stack={n.stack} size={13} /> : <Folder className="size-3 text-trait" />}</span>
            <span className="min-w-0">
              <span className="block truncate text-ui">{part?.label || n.name}</span>
              <span className="block truncate font-mono text-micro text-muted-foreground">{part?.value}</span>
            </span>
            <span className="min-w-0 text-note text-muted-foreground">
              {[n.stack, arch?.value].filter(Boolean).join(' · ') || part?.why}
            </span>
          </div>
        )
      })}
    </div>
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
