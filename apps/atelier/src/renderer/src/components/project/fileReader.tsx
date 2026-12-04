import { useEffect, useRef, useState } from 'react'
import { onGitChange } from '@/lib/gitWatch'
import { t } from '../../../../shared/i18n'
import { parseDiff, type DiffLine } from '../../lib/diff'
import { DiffView, FileHead, contentLines } from '@/components/ui/diff-view'
import { openAtLine, useEditors } from '../../lib/editors'
import type { DiffRange, FileContent } from '../../../../shared/types'
import { Button } from '@/components/ui/button'
import { Tabs } from '@/components/ui/tabs'
import { ExternalLink } from '@/components/ui/icons'
import { cn } from 'cn'
import { MediaViewer } from '@/components/ui/media-viewer'
import type { FolderFile } from './files'

type Row = DiffLine & { at: number }
/** What the reader shows of a file: as it is on the disk, or its changes. */
type View = 'content' | 'changes'

/**
 * A file of the project, read as an editor shows it (Theo, 2026-10-17: files should read better). Two readings, one
 * head: « Contenu », the file as it is on the disk — all of it, coloured, numbered, a quiet bar where it changed —, an
 * image as itself; « Modifs », its diff — green added, red removed and kept faint in place, long unchanged stretches
 * folded. `view` says which comes first: the file as it is from a tree (Theo, 2026-11-23: « je ne peux pas consulter un
 * fichier librement pour voir son contenu »), its changes from a list of changes. The switch between them shows only
 * when the file has changes to show. `against`: its changes since its last commit (`worktree`), or since the branch
 * left its base (`branch`).
 */
export function FileReader({
  cwd,
  path,
  against = 'worktree',
  mark,
  onBack,
  range,
  local,
  live = false,
  view: first = 'changes',
  extra,
}: {
  cwd: string
  path: string
  against?: 'branch' | 'worktree'
  /** two commits compared (a release) */
  range?: DiffRange
  /** the project's folder: only what isn't committed */
  local?: boolean
  /** its git mark, when known (the Files tool): an unchanged file reads as itself, not as 'new' */
  mark?: FolderFile['mark']
  /** back to the tree: an arrow before its name */
  onBack?: () => void
  /** being written now: read often, each line that just arrived lights up and comes into view (Theo, 2026-10-20: the wow effect) */
  live?: boolean
  /** the reading it opens on: the file as it is (from a tree), or its changes (from a list of changes) */
  view?: View
  /** at the head's far right, after its actions: the wide reader's × */
  extra?: React.ReactNode
}): React.JSX.Element {
  const [view, setView] = useState<View>(first)
  const [content, setContent] = useState<FileContent | null>(null)
  const { defaultEditor } = useEditors()
  const wantsContent = first === 'content' || view === 'content'
  useEffect(() => {
    if (!wantsContent) return
    const read = (): void => void window.atelier.repoFileContent(cwd, path).then(setContent).catch(() => setContent({ kind: 'missing' }))
    read()
    // Written by a session, by the person in their editor: read again each time the folder's git moves.
    return onGitChange(cwd, read)
  }, [cwd, path, wantsContent])

  const changedLines = content?.kind === 'text' ? [...content.added, ...content.modified] : []
  // From a list of changes it has some by being there; from a tree, git says so — its mark, or the lines it changed.
  const switchable = first === 'changes' || mark === 'M' || changedLines.length > 0
  // Beside the switch in a narrow head (a side panel), « Open in » becomes its icon: the file's name keeps the room.
  const editorAt = (line: number): React.ReactNode =>
    defaultEditor && (
      <Button
        variant="link"
        size="inline"
        type="button"
        onClick={() => void openAtLine(`${cwd}/${path}`, line)}
        title={t('changes.openIn', { editor: defaultEditor.name })}
        className="shrink-0"
      >
        <span className={cn(switchable && '@max-lg:hidden')}>{t('changes.openIn', { editor: defaultEditor.name })}</span>
        {switchable && <ExternalLink aria-label={t('changes.openIn', { editor: defaultEditor.name })} className="size-3.5 @lg:hidden" />}
      </Button>
    )
  const actions = (line: number): React.ReactNode => (
    <>
      {switchable && (
        <Tabs
          role="radio"
          className="shrink-0"
          label={t('fileReader.view')}
          value={view}
          onChange={setView}
          tabs={[
            { id: 'content', name: t('fileReader.content') },
            { id: 'changes', name: t('fileReader.changes') },
          ]}
        />
      )}
      {editorAt(line)}
      {extra}
    </>
  )

  if (view === 'changes')
    return <Changes cwd={cwd} path={path} against={against} range={range} local={local} mark={mark} onBack={onBack} live={live} actions={actions} />
  const said = (text: string): React.JSX.Element => (
    <div className="flex min-h-0 flex-1 flex-col">
      <FileHead path={path} onBack={onBack} actions={actions(1)} />
      <p className="p-4 text-sm text-muted">{text}</p>
    </div>
  )
  if (!content) return said(t('setupView.reading'))
  if (content.kind === 'image') return <Picture cwd={cwd} path={path} src={content.src} onBack={onBack} actions={actions(1)} />
  if (content.kind !== 'text') return said(t(`fileReader.${content.kind}`))
  if (content.text === '') return said(t('fileReader.empty'))
  return (
    <DiffView
      path={path}
      lines={contentLines(content.text)}
      changed={content}
      truncated={content.truncated}
      onBack={onBack}
      actions={actions(changedLines.length > 0 ? Math.min(...changedLines) : 1)}
    />
  )
}

/** An image of the folder as itself, whole in the reader, never grown past its size; a click shows it large. */
function Picture({ cwd, path, src, onBack, actions }: { cwd: string; path: string; src: string; onBack?: () => void; actions: React.ReactNode }): React.JSX.Element {
  const [big, setBig] = useState(false)
  const name = path.split('/').pop() ?? path
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FileHead path={path} onBack={onBack} actions={actions} />
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
        <img src={src} alt={name} onClick={() => setBig(true)} className="max-h-full max-w-full cursor-zoom-in rounded-control object-contain" />
      </div>
      <MediaViewer items={[{ kind: 'image', src, alt: name, path: `${cwd}/${path}` }]} index={big ? 0 : null} onIndex={(k) => setBig(k !== null)} />
    </div>
  )
}

/** The file's changes, the whole file around them; read again when the folder's git moves, what just arrived glowing when `live`. */
function Changes({
  cwd,
  path,
  against,
  range,
  local,
  mark,
  onBack,
  live,
  actions,
}: {
  cwd: string
  path: string
  against: 'branch' | 'worktree'
  range?: DiffRange
  local?: boolean
  mark?: FolderFile['mark']
  onBack?: () => void
  live: boolean
  actions: (line: number) => React.ReactNode
}): React.JSX.Element {
  const [d, setD] = useState<{ text: string; truncated: boolean } | null>(null)
  useEffect(() => {
    const read = (): void =>
      void window.atelier.repoFileDiff(cwd, path, against, range, true, local).then(setD).catch(() => setD({ text: '', truncated: false }))
    read()
    // The session may still be writing it: read again each time the folder's git moves.
    return onGitChange(cwd, read)
  }, [cwd, path, against, range?.from, range?.to, local])

  const parsed = d && d.text.startsWith('@@') ? parseDiff(d.text) : []
  const rows: Row[] = parsed.filter((l) => l.kind !== '@').map((l, at) => ({ ...l, at }))
  // Live: the changed lines not seen at the last reading, and when they came — they glow a moment.
  const known = useRef<Set<string> | null>(null)
  const cameAt = useRef(new Map<string, number>())
  const body = useRef<HTMLDivElement>(null)
  const changeKey = (r: DiffLine): string => `${r.kind}${r.text}`
  useEffect(() => {
    if (!live || !d) return
    const now = new Set(rows.filter((r) => r.kind !== ' ').map(changeKey))
    if (known.current) {
      const t0 = Date.now()
      let first: number | null = null
      for (const r of rows)
        if (r.kind !== ' ' && !known.current.has(changeKey(r))) {
          cameAt.current.set(changeKey(r), t0)
          if (first === null) first = r.at
        }
      if (first !== null) body.current?.querySelector(`[data-at="${first}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    known.current = now
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d?.text])
  useEffect(() => {
    known.current = null
    cameAt.current.clear()
  }, [path])
  const glowing = (r: DiffLine): boolean => live && Date.now() - (cameAt.current.get(changeKey(r)) ?? 0) < 3000
  if (!d || !d.text.startsWith('@@'))
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <FileHead path={path} onBack={onBack} actions={actions(1)} />
        <p className="p-4 text-sm text-muted">{!d ? t('setupView.reading') : d.text || t('changes.noTextDiff')}</p>
      </div>
    )
  const firstChange = rows.find((r) => r.kind !== ' ')?.newLine ?? 1
  return <DiffView path={path} lines={parsed} truncated={d.truncated} mark={mark} onBack={onBack} glow={glowing} bodyRef={body} actions={actions(firstChange)} />
}
