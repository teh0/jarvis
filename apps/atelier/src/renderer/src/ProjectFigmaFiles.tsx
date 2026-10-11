import { useEffect, useState } from 'react'
import { SquareArrowOutUpRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RelativeTime } from '@/components/design/misc'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/design/settings'
import { isFigmaLink, nameFromLink, targetsFrame, type FigmaFile } from '../../shared/figma'
import { loadFigmaFiles, isFigmaAvailable } from './lib/figma'
import { t } from '../../shared/i18n'

/**
 * A project's Figma files (Réglages › Projet › Figma): one name and one link
 * per row. A ticket's Figma tab opens on the first one when the ticket has no
 * screen of its own, and the agent reads them along with the ticket.
 */
export default function ProjectFigmaFiles({
  project,
  onCount,
}: {
  project: string
  onCount?: (n: number) => void
}): React.JSX.Element {
  const [files, setFiles] = useState<FigmaFile[] | null>(null)
  const [name, setName] = useState('')
  const [link, setLink] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    void loadFigmaFiles(project).then((l) => {
      if (!alive) return
      setFiles(l)
      onCount?.(l.length)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project])

  const showFiles = (l: FigmaFile[]): void => {
    setFiles(l)
    onCount?.(l.length)
  }

  const linkValid = isFigmaLink(link)
  const add = (): void => {
    if (!linkValid) return
    setError('')
    void window.atelier
      .addFigmaFile(project, name.trim() || nameFromLink(link), link.trim())
      .then((l) => {
        showFiles(l)
        setName('')
        setLink('')
      })
      .catch((e: Error) => setError(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')))
  }

  if (!isFigmaAvailable())
    return (
      <RowGroup>
        <EmptyRow>{t('projectFigmaFiles.restart')}</EmptyRow>
      </RowGroup>
    )

  return (
    <RowGroup>
      {(files ?? []).map((f) => (
        <SettingsRow
          key={f.id}
          label={f.name}
          description={
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-mono" title={f.link}>
                {f.link.replace(/^https:\/\/(www\.)?/, '')}
              </span>
              <span className="shrink-0">{targetsFrame(f.link) ? t('projectFigmaFiles.oneScreen') : t('projectFigmaFiles.wholeFile')}</span>
              <span className="shrink-0">
                {t('projectFigmaFiles.added')} <RelativeTime date={f.added_at} className="inline" />
              </span>
            </span>
          }
        >
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title={t('projectFigmaFiles.open')}
            aria-label={t('projectFigmaFiles.openNamed', { name: f.name })}
            onClick={() => window.open(f.link, '_blank')}
          >
            <SquareArrowOutUpRight className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title={t('projectFigmaFiles.remove')}
            aria-label={t('projectFigmaFiles.removeNamed', { name: f.name })}
            onClick={() =>
              void window.atelier.removeFigmaFile(f.id).then(() => showFiles((files ?? []).filter((x) => x.id !== f.id)))
            }
          >
            <X className="size-3.5" />
          </Button>
        </SettingsRow>
      ))}
      {files && files.length === 0 && <EmptyRow>{t('projectFigmaFiles.none')}</EmptyRow>}
      {!files && <EmptyRow>{t('settings.reading')}</EmptyRow>}
      <form
        className="flex items-center gap-2 px-3 py-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={linkValid ? nameFromLink(link) : t('projectFigmaFiles.name')}
          aria-label={t('projectFigmaFiles.nameLabel')}
          className="h-7 w-44 text-ui md:text-ui"
        />
        <Input
          value={link}
          onChange={(e) => {
            setLink(e.target.value)
            setError('')
          }}
          placeholder="https://www.figma.com/design/…"
          aria-label={t('projectFigmaFiles.link')}
          aria-invalid={(link.trim() !== '' && !linkValid) || undefined}
          className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
        />
        <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!linkValid}>
          {t('settings.add')}
        </Button>
      </form>
      {(error || (link.trim() !== '' && !linkValid)) && (
        <p className="px-3 pb-2 text-note text-etat-danger-texte">
          {error || t('projectFigmaFiles.badLink')}
        </p>
      )}
    </RowGroup>
  )
}
