import { cloneElement, useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { parseDiff } from '../../lib/diff'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { langOfFile, useTokens } from '@/components/content/code'

/** How many lines of a file its peek shows; how long the pointer rests on a row before it opens, and leaves before it goes. */
const PEEK_LINES = 40
const OPEN_MS = 450
const CLOSE_MS = 60

/**
 * A file of the tree held under the pointer a moment (Theo, 2026-11-05): its first lines, coloured, beside the tree —
 * read once it opens, as the disk holds it now; a click still opens it whole. The row stays the row: its card is set up
 * inside it only while it shows (a hover card under each of thousands of rows made a big tree slow to fold and unfold).
 */
export function FilePeek({ cwd, path, children }: { cwd: string; path: string; children: React.ReactElement<React.ComponentProps<'button'>> }): React.JSX.Element {
  const [on, setOn] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const own = children.props
  const later = (open: boolean): void => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setOn(open), open ? OPEN_MS : CLOSE_MS)
  }
  return cloneElement(children, {
    onPointerEnter: (e: React.PointerEvent<HTMLButtonElement>) => (own.onPointerEnter?.(e), later(true)),
    // The card is the row's own in React's tree: the pointer going onto it does not leave the row.
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => (own.onPointerLeave?.(e), later(false)),
    children: (
      <>
        {own.children}
        {on && <PeekCard cwd={cwd} path={path} onClose={() => setOn(false)} />}
      </>
    ),
  })
}

/** The card itself, anchored on the whole row (the row is `relative`). */
function PeekCard({ cwd, path, onClose }: { cwd: string; path: string; onClose: () => void }): React.JSX.Element {
  const [lines, setLines] = useState<string[] | null>(null)
  const [none, setNone] = useState('')
  useEffect(() => {
    let live = true
    void window.atelier
      .repoFileDiff(cwd, path, 'worktree', undefined, true)
      .then((d) => {
        if (!live) return
        // The whole file as git reads it now: every line but the removed ones.
        if (d.text.startsWith('@@')) setLines(parseDiff(d.text).filter((l) => l.kind === ' ' || l.kind === '+').map((l) => l.text))
        else setNone(d.text || t('changes.noTextDiff'))
      })
      .catch(() => live && setNone(t('changes.noTextDiff')))
    return () => {
      live = false
    }
  }, [cwd, path])
  const shown = lines?.slice(0, PEEK_LINES) ?? []
  const tokens = useTokens(shown.join('\n'), langOfFile(path))
  return (
    <HoverCard open onOpenChange={(open) => !open && onClose()}>
      <HoverCardTrigger asChild>
        <span aria-hidden className="pointer-events-none absolute inset-0" />
      </HoverCardTrigger>
      <HoverCardContent side="left" align="start" sideOffset={8} className="w-media overflow-hidden p-0">
        <div className="flex h-7 items-center border-b border-subtle px-3 font-mono text-xs text-muted">
          <span className="min-w-0 truncate">{path}</span>
        </div>
        {lines ? (
          <div className="max-h-80 overflow-hidden py-1.5 font-mono text-xs leading-5">
            {shown.map((text, i) => (
              <div key={i} className="flex">
                <span className="w-9 shrink-0 pr-3 text-right text-muted/45 select-none">{i + 1}</span>
                <span className="pr-3 whitespace-pre">{tokens?.[i] ? tokens[i].map((x, k) => <span key={k} className="tok" style={x.style}>{x.content}</span>) : text || ' '}</span>
              </div>
            ))}
            {lines.length === 0 && <p className="px-3 text-muted">{t('files.emptyFile')}</p>}
          </div>
        ) : (
          <p className="px-3 py-2 text-xs text-muted">{none || t('setupView.reading')}</p>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}
