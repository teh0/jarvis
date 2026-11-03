// The piece being written, beside the setup's conversation: the brief as the answers come.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'
import { Button } from '@/components/ui/button'
import { FileText } from '@/components/ui/icons'

/** The piece a setup's step writes, by the step's path: the brief, the architecture, a rule's piece. */
export function pieceOf(step: string): string | null {
  const [phase, leaf] = step.split('/')
  if (phase === 'product') return '.jarvis/product.md'
  if (phase === 'tech') return leaf === 'local' ? '.jarvis/local.md' : '.jarvis/architecture.md'
  if (phase === 'rules') return { guardrails: '.jarvis/guardrails.md', 'sign-in': '.jarvis/sign-in.md', release: '.jarvis/release.md' }[leaf] ?? null
  return null
}

/**
 * The piece read live as the setup writes it (Theo, 2026-11-03: « voir un brief s'écrire au fur et à mesure des
 * questions »): its Markdown drawn, read again every second; a paragraph that just came lights up a moment. Empty
 * until the first words are on disk. `onFiles` leaves it for the project's tree.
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
        const blocks = (x ?? '').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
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
  const blocks = (text ?? '').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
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
