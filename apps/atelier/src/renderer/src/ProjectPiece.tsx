import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Sparkles } from 'lucide-react'
import type { Project } from '../../shared/types'
import type { Piece } from '../../shared/setupPieces'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RowGroup } from '@/components/design/settings'

/**
 * One piece of a project's foundation, as its own tab (Garde-fous, Produit,
 * Glossaire…): the text as written, laid out as a document. Missing: what it's
 * for, and the button that opens the setup to write it with the AI.
 */
export default function ProjectPiece({
  project,
  piece,
  onWrite,
}: {
  project: Project
  piece: Piece
  onWrite: () => void
}): React.JSX.Element {
  const [text, setText] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    // A window older than the app's bridge has no foundationFile: say nothing rather than crash the screen.
    const read = (): void => {
      if (typeof window.atelier.foundationFile !== 'function') return setText(null)
      void window.atelier.foundationFile(project.path, piece.file).then(setText).catch(() => setText(null))
    }
    read()
    const timer = setInterval(read, 4000)
    return () => clearInterval(timer)
  }, [project.path, piece.file])
  if (text === undefined) return <div />
  if (text === null)
    return (
      <RowGroup>
        <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
          <p className="text-ui font-medium">{t('projectPiece.missing', { title: piece.title })}</p>
          <p className="max-w-[56ch] text-note text-muted-foreground">{t(`projectPiece.why.${piece.id}` as 'projectPiece.why.guardrails')}</p>
          <Button size="sm" className="mt-3 h-7 gap-1.5" onClick={onWrite}>
            <Sparkles className="size-3.5" />
            {t('projectPiece.write')}
          </Button>
        </div>
      </RowGroup>
    )
  return (
    <article className="doc max-w-[820px] rounded-md border bg-card px-6 py-5 text-[14px] leading-[23px]">
      <div className="mb-3 font-mono text-note text-muted-foreground">{piece.file}</div>
      <ReactMarkdown>{text.replace(/<!--[\s\S]*?-->/g, '')}</ReactMarkdown>
    </article>
  )
}
