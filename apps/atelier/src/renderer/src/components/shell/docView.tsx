// A text of the project's foundation in the right-hand panel: its Markdown read, not its source.
import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Prose } from '@/components/content/prose'

/**
 * A `.md` of the project's foundation — the design's decisions, its brand, its components —, read as the conversation
 * reads Markdown (Theo, 2026-11-06: the design's pieces showed their raw text); read again every few seconds, a
 * session may be writing it.
 */
export function DocView({ project, file }: { project: string; file: string }): React.JSX.Element {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    const read = (): void => void window.atelier.foundationFile(project, file).then((x) => live && setText(x)).catch(() => undefined)
    read()
    const timer = setInterval(read, 3000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [project, file])
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
      {text === null ? <p className="text-sm text-muted">{t('setupView.reading')}</p> : <Prose text={text} wrapped />}
    </div>
  )
}
