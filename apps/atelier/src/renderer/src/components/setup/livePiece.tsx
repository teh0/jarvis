// The piece being written, beside the setup's conversation: the brief as the answers come.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import { Button } from '@/components/ui/button'
import { FileText } from '@/components/ui/icons'

/** The foundation's file the setup wrote last (`.jarvis/…`, by its change), or null before any. */
export function useLatestPiece(project: string): string | null {
  const [latest, setLatest] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    const read = (): void =>
      void window.atelier.setupView.files(project).then((files) => {
        const own = files.filter((f) => /^\.jarvis\/(?:[a-z0-9-]+\/)?[a-z0-9-]+\.(md|yaml)$/.test(f.path))
        const last = own.sort((a, b) => b.changedAt - a.changedAt)[0]?.path ?? null
        if (alive) setLatest(last)
      })
    read()
    const timer = setInterval(read, 1500)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [project])
  return latest
}

/** A file's text as the blocks drawn: Markdown by paragraph, YAML whole as code. */
const asBlocks = (text: string, file: string): string[] =>
  file.endsWith('.yaml') ? (text.trim() ? ['```yaml\n' + text.trim() + '\n```'] : []) : text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)

/**
 * The foundation's file the setup is writing, read live (Theo, 2026-11-03: « voir un brief s'écrire au fur et à mesure
 * des questions »): the last one it wrote, whichever it is — the brief, a domain's detail, `jarvis.yaml` with the mockups —,
 * its Markdown drawn (YAML as code), read again every second; a paragraph that just came lights up a moment.
 * `onFiles` leaves it for the project's tree.
 */
export function LivePiece({ project, file, onFiles }: { project: string; file: string; onFiles: () => void }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  const seen = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  useEffect(() => {
    let alive = true
    seen.current = null
    const read = (): void =>
      void window.atelier.setupView.piece(project, file).then((x) => {
        if (!alive) return
        const blocks = asBlocks(x ?? '', file)
        // Light what wasn't there before — never on the first read, which shows the piece as it already is.
        if (seen.current) setFresh(new Set(blocks.filter((b) => !seen.current!.has(b))))
        seen.current = new Set(blocks)
        setText(x)
      })
    read()
    const timer = setInterval(read, 1000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [project, file])
  const blocks = asBlocks(text ?? '', file)
  return (
    <aside className="stream-in flex w-sheet shrink-0 flex-col border-l border-subtle bg-base-low" aria-label={file}>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-subtle px-3">
        <FileText className="size-4 text-muted" />
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{file}</span>
        <Button variant="quiet" size="xs" onClick={onFiles}>
          {t('setupView.allFiles')}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {blocks.length === 0 ? (
          <p className="text-sm text-muted">{t('setupView.pieceEmpty')}</p>
        ) : (
          blocks.map((b) => (
            <div key={b} className={cn('-mx-2 rounded-control px-2 py-0.5 transition-colors duration-1000', fresh.has(b) ? 'bg-accent/12' : 'bg-transparent')}>
              <Prose text={b} />
            </div>
          ))
        )}
      </div>
    </aside>
  )
}
