import { useEffect, useRef, useState } from 'react'
import { onGitChange } from '@/lib/gitWatch'
import { t } from '../../../../shared/i18n'
import { parseDiff, type DiffLine } from '../../lib/diff'
import { DiffView } from '@/components/ui/diff-view'
import { openAtLine, useEditors } from '../../lib/editors'
import type { DiffRange } from '../../../../shared/types'
import { Button } from '@/components/ui/button'
import type { FolderFile } from './files'

type Row = DiffLine & { at: number }

/**
 * A file of the project, read as an editor shows it (Theo, 2026-10-17: files should
 * read better): its code coloured, one line number, a bar in the margin where it changed — green added,
 * red removed, the removed lines kept faint in place —; long stretches unchanged fold into one line you
 * open. `against`: since its last commit (`worktree`), or since the branch left its base (`branch`).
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
}): React.JSX.Element {
  const [d, setD] = useState<{ text: string; truncated: boolean } | null>(null)
  const { defaultEditor } = useEditors()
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
  if (!d) return <p className="p-4 text-sm text-muted">{t('setupView.reading')}</p>
  if (!d.text.startsWith('@@')) return <p className="p-4 text-sm text-muted">{d.text || t('changes.noTextDiff')}</p>
  const firstChange = rows.find((r) => r.kind !== ' ')?.newLine ?? 1
  return (
    <DiffView
      path={path}
      lines={parsed}
      truncated={d.truncated}
      mark={mark}
      onBack={onBack}
      glow={glowing}
      bodyRef={body}
      actions={
        defaultEditor && (
          <Button variant="link" size="inline" type="button" onClick={() => void openAtLine(`${cwd}/${path}`, firstChange)}>
            {t('changes.openIn', { editor: defaultEditor.name })}
          </Button>
        )
      }
    />
  )
}
