import { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from 'cn'
import { Checkbox } from '@/components/ui/checkbox'
import { SettingsSection, RowGroup, EmptyRow, Segments } from '@/components/design/settings'
import StackLogo from '../StackLogo'
import { choicesOf, type FoundRow } from '../../../shared/setup'
import type { FolderNode } from '../../../shared/types'
import { t } from '../../../shared/i18n'

/**
 * « Ce qu'on a trouvé »: the project's folders as a tree, with the detected
 * sub-projects checked in it — checkbox, stack and its evidence, App /
 * Librairie / Outil. Every other folder is there too, in gray: checking it
 * makes it a sub-project, so one the detection missed (pol's services/*) is
 * seen and added in place. Every change is stored at once.
 */
export default function FoundStep({
  project,
  onChanged,
}: {
  project: string
  /** the project's sub-projects changed */
  onChanged: () => void
}): React.JSX.Element {
  const [rows, setRows] = useState<FoundRow[] | null>(null)
  const [tree, setTree] = useState<FolderNode[] | null>(null)

  useEffect(() => {
    void window.atelier.setup.found(project).then(setRows)
    void window.atelier.setup.tree(project).then(setTree)
  }, [project])

  const byPath = useMemo(() => new Map((rows ?? []).map((r) => [r.path, r])), [rows])

  const save = (next: FoundRow[]): void => {
    setRows(next)
    void window.atelier.setup.setChoices(project, choicesOf(next)).then(onChanged)
  }
  const patch = (path: string, p: Partial<FoundRow>): void => {
    if (rows) save(rows.map((r) => (r.path === path ? { ...r, ...p } : r)))
  }
  const add = async (path: string): Promise<void> => {
    setRows(await window.atelier.setup.addPath(project, path))
    onChanged()
  }

  const root = rows?.find((r) => r.path === '.')
  const loading = rows === null || tree === null

  return (
    <SettingsSection title={t('setup.found.title', { count: rows?.filter((r) => r.kept).length ?? 0 })}>
      <RowGroup>
        {loading && <EmptyRow>{t('setup.found.reading')}</EmptyRow>}
        {!loading && root && <ScopeRow row={root} name="." depth={0} onPatch={patch} />}
        {!loading &&
          tree.map((n) => <Folder key={n.path} node={n} depth={0} byPath={byPath} onPatch={patch} onAdd={add} />)}
        {!loading && tree.length === 0 && !root && <EmptyRow>{t('setup.found.none')}</EmptyRow>}
        {!loading && <EmptyRow>{t('setup.found.treeHint')}</EmptyRow>}
      </RowGroup>
    </SettingsSection>
  )
}

/** A folder, open when a sub-project hides below it; a sub-project starts closed. */
function Folder({
  node,
  depth,
  byPath,
  onPatch,
  onAdd,
}: {
  node: FolderNode
  depth: number
  byPath: Map<string, FoundRow>
  onPatch: (path: string, p: Partial<FoundRow>) => void
  onAdd: (path: string) => void
}): React.JSX.Element {
  const row = byPath.get(node.path)
  const holdsScope = useMemo(
    () => [...byPath.keys()].some((p) => p !== node.path && p.startsWith(node.path)),
    [byPath, node.path],
  )
  const [open, setOpen] = useState(!row && holdsScope)
  const toggle =
    node.children.length > 0 ? (
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={node.path}
        aria-expanded={open}
        className="flex size-4 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
      >
        <ChevronRight className={cn('size-3.5 transition-transform', open && 'rotate-90')} />
      </button>
    ) : (
      <span className="size-4 shrink-0" />
    )

  return (
    <>
      {row ? (
        <ScopeRow row={row} name={node.name} depth={depth} toggle={toggle} onPatch={onPatch} />
      ) : (
        <div className="flex h-9 items-center gap-2 pr-3 text-muted-foreground" style={{ paddingLeft: 12 + depth * 16 }}>
          {toggle}
          <Checkbox checked={false} onCheckedChange={(c) => c === true && onAdd(node.path)} aria-label={node.path} />
          <span className="truncate font-mono text-note">{node.name}/</span>
        </div>
      )}
      {open &&
        node.children.map((c) => (
          <Folder key={c.path} node={c} depth={depth + 1} byPath={byPath} onPatch={onPatch} onAdd={onAdd} />
        ))}
    </>
  )
}

/** A sub-project: what the detection found, and what was decided about it. */
function ScopeRow({
  row,
  name,
  depth,
  toggle,
  onPatch,
}: {
  row: FoundRow
  name: string
  depth: number
  toggle?: React.ReactNode
  onPatch: (path: string, p: Partial<FoundRow>) => void
}): React.JSX.Element {
  return (
    <div
      className={cn('flex h-11 items-center gap-2 pr-3', !row.kept && 'text-muted-foreground')}
      style={{ paddingLeft: 12 + depth * 16 }}
    >
      {toggle ?? <span className="size-4 shrink-0" />}
      <Checkbox checked={row.kept} onCheckedChange={(c) => onPatch(row.path, { kept: c === true })} aria-label={row.path} />
      <span className="w-[150px] shrink-0 truncate font-mono text-note text-foreground">{name === '.' ? '.' : `${name}/`}</span>
      <span className="flex w-[150px] min-w-0 shrink-0 items-center gap-1.5 text-ui">
        {row.stacks.map((h) => (
          <StackLogo key={h.stack} stack={h.stack} size={14} />
        ))}
        <span className="truncate">{row.stacks.map((h) => h.stack).join(' · ')}</span>
      </span>
      <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">
        {[row.kindEvidence, ...row.stacks.map((h) => h.evidence)].filter(Boolean).join(' · ')}
      </span>
      <Segments
        label={t('setup.found.role')}
        value={row.kind}
        onChoose={(v) => onPatch(row.path, { kind: v })}
        options={[
          { id: 'app' as const, name: t('setup.found.app') },
          { id: 'library' as const, name: t('setup.found.library') },
          { id: 'tool' as const, name: t('setup.found.tool') },
          ...(row.kind === 'example' ? [{ id: 'example' as const, name: t('setup.found.example') }] : []),
        ]}
      />
    </div>
  )
}
