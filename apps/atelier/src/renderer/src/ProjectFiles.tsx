import { useEffect, useState } from 'react'
import { ChevronRight, FileText, Folder } from '@/components/design/icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import StackLogo, { hasLogo } from './StackLogo'

/** A file of the explorer: its path, its git mark (U new, M modified, D deleted, nothing), its time. */
export type FolderFile = { path: string; mark: 'U' | 'M' | 'D' | ''; changedAt: number }

/** A folder of the explorer: its own files and sub-folders, by name. */
type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: FolderFile[] }

const MARK_TEXT = { U: 'text-etat-succes-texte', M: 'text-etat-attention-texte', D: 'text-etat-danger-texte', '': '' } as const

/**
 * A project's files as an IDE shows them (Theo, 2026-10-16), in the setup as in a ticket: folders that
 * fold, each file with its git mark, the last touched lit a moment, the one open marked. Beside a
 * folder, the session's words when it gave some (its note, its stack's logo).
 */
export function Explorer({
  files,
  title,
  summary,
  empty,
  words,
  open: opened,
  onOpen,
}: {
  files: FolderFile[]
  title: string
  /** beside the title: a count, what is left to commit */
  summary?: React.ReactNode
  /** said when there is no file */
  empty: string
  /** the session's words, by a folder's full path */
  words?: Map<string, { note: string; stack: string }>
  /** the file open beside */
  open?: string | null
  onOpen?: (path: string) => void
}): React.JSX.Element {
  const [folded, setFolded] = useState<Set<string>>(new Set())
  // The light on a fresh file fades by itself: a render now and then.
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1500)
    return () => clearInterval(timer)
  }, [])

  const root: Dir = { name: '', path: '', dirs: new Map(), files: [] }
  for (const f of files) {
    const parts = f.path.split('/')
    let d = root
    for (const name of parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${name}` : name
      if (!d.dirs.has(name)) d.dirs.set(name, { name, path, dirs: new Map(), files: [] })
      d = d.dirs.get(name)!
    }
    d.files.push(f)
  }
  const now = Date.now()
  const marked = (d: Dir): boolean => d.files.some((f) => f.mark) || [...d.dirs.values()].some(marked)

  const rows = (d: Dir, depth: number): React.ReactNode[] => [
    ...[...d.dirs.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((sub) => {
        const open = !folded.has(sub.path)
        const w = words?.get(sub.path)
        return [
          <button
            key={`d:${sub.path}`}
            type="button"
            onClick={() => setFolded((x) => (x.has(sub.path) ? new Set([...x].filter((p) => p !== sub.path)) : new Set([...x, sub.path])))}
            className="anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui hover:bg-accent/50"
            style={{ paddingLeft: 8 + depth * 14 }}
          >
            <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
            {w?.stack && hasLogo(w.stack) ? <StackLogo stack={w.stack} size={14} /> : <Folder className="size-3.5 shrink-0 text-trait" />}
            <span className={cn('shrink-0 truncate', marked(sub) && 'text-etat-succes-texte')}>{sub.name}</span>
            {w?.note && <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{w.note}</span>}
          </button>,
          ...(open ? rows(sub, depth + 1) : []),
        ]
      }),
    ...d.files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => {
        const name = f.path.split('/').pop() ?? f.path
        const fresh = now - f.changedAt < 6000
        return (
          <button
            type="button"
            key={`f:${f.path}`}
            onClick={() => onOpen?.(f.path)}
            className={cn(
              'anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui transition-colors duration-1000 hover:bg-accent/50',
              fresh && 'bg-etat-actif/15',
              opened === f.path && 'bg-accent',
            )}
            style={{ paddingLeft: 8 + depth * 14 + 15 }}
            title={f.path}
          >
            <FileText className="size-3.5 shrink-0 text-trait" />
            <span className={cn('min-w-0 flex-1 truncate', MARK_TEXT[f.mark], f.mark === 'D' && 'line-through')}>{name}</span>
            {f.mark && <span className={cn('shrink-0 font-mono text-note', MARK_TEXT[f.mark])}>{f.mark}</span>}
          </button>
        )
      }),
  ]

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-note">
        <span className="font-medium text-foreground">{title}</span>
        {summary}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {files.length === 0 ? <p className="px-4 py-2 text-ui text-muted-foreground">{empty}</p> : rows(root, 0)}
      </div>
    </div>
  )
}

/**
 * A file of the project, read: its lines, numbered — or, for a file changed, what changed (git's diff,
 * added lines green, removed red). `against`: since its last commit (`travail`), or since the branch
 * left its base (`branche`).
 */
export function FileReader({ cwd, path, against = 'travail' }: { cwd: string; path: string; against?: 'branche' | 'travail' }): React.JSX.Element {
  const [d, setD] = useState<{ text: string; truncated: boolean } | null>(null)
  useEffect(() => {
    const read = (): void => void window.atelier.repoFileDiff(cwd, path, against).then(setD).catch(() => setD({ text: '', truncated: false }))
    read()
    // The session may still be writing it.
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [cwd, path, against])
  if (!d) return <p className="p-4 text-ui text-muted-foreground">{t('setupView.reading')}</p>
  const lines = d.text.split('\n')
  // A new or unchanged file comes as one hunk of added lines: shown as the file itself.
  const body = lines.filter((l) => !l.startsWith('@@'))
  const whole = body.length > 0 && body.every((l) => l.startsWith('+') || l === '\\ No newline at end of file')
  return (
    <div className="min-h-0 flex-1 overflow-auto py-2 font-mono text-note leading-[1.65]">
      {(whole ? body.filter((l) => l.startsWith('+')).map((l) => l.slice(1)) : lines).map((l, k) => (
        <div
          key={k}
          className={cn(
            'flex min-w-max gap-4 px-4',
            !whole && l.startsWith('+') && 'bg-etat-succes/10 text-etat-succes-texte',
            !whole && l.startsWith('-') && 'bg-etat-danger/10 text-etat-danger-texte',
            !whole && l.startsWith('@@') && 'text-muted-foreground',
          )}
        >
          {whole && <span className="w-8 shrink-0 text-right text-muted-foreground/50 select-none">{k + 1}</span>}
          <span className="whitespace-pre">{l || ' '}</span>
        </div>
      ))}
      {d.truncated && <p className="px-4 py-2 text-muted-foreground">…</p>}
    </div>
  )
}
