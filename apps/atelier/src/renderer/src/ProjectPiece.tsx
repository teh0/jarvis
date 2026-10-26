import { useEffect, useState } from 'react'
import { cn } from 'cn'
import ReactMarkdown from 'react-markdown'
import type { Project } from '../../shared/types'
import type { Piece } from '../../shared/setupPieces'
import { t } from '../../shared/i18n'
import { RowGroup } from '@/components/design/settings'
import { cardClass } from '@/components/ui/card'

/**
 * One piece of a project's foundation, as its own tab (Garde-fous, Produit,
 * Glossaire…): the text as written, laid out as a document. Missing: what it's
 * for, and when it gets written — the setup is the one way in, not a button per tab.
 */
/** The pieces the steps write when they first need them, not the setup (decision 022). */
const LATER = ['signin', 'release', 'guardrails', 'architecture', 'glossary']

export default function ProjectPiece({
  project,
  piece,
  settled,
}: {
  project: Project
  piece: Piece
  /** the foundation is merged: a missing piece was passed, it comes at first need */
  settled: boolean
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
          <p className="text-body font-medium">{t('projectPiece.missing', { title: piece.title })}</p>
          <p className="max-w-[56ch] text-small text-muted-foreground">{t(`projectPiece.why.${piece.id}` as 'projectPiece.why.guardrails')}</p>
          <p className="mt-2 max-w-[56ch] text-small text-muted-foreground">
            {/* Written hands in the code (decision 022): said whatever the setup's state. */}
            {LATER.includes(piece.id)
              ? t(`projectPiece.later.${piece.id as 'signin'}`)
              : settled
                ? t('projectPiece.later.other')
                : t('projectPiece.duringSetup')}
          </p>
        </div>
      </RowGroup>
    )
  return (
    <article className={cn(cardClass, 'doc max-w-[820px] px-6 py-5 text-[14px] leading-[23px]')}>
      <div className="mb-3 font-mono text-small text-muted-foreground">{piece.file}</div>
      <ReactMarkdown>{text.replace(/<!--[\s\S]*?-->/g, '')}</ReactMarkdown>
    </article>
  )
}
