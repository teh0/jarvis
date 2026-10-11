import { useEffect, useState } from 'react'
import { SquareArrowOutUpRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RelativeTime } from '@/components/langage/divers'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/langage/reglage'
import { isFigmaLink, nameFromLink, targetsFrame, type FigmaFile } from '../../shared/outils'
import { loadFigmaFiles, isFigmaAvailable } from './lib/figma'

/**
 * Les fichiers Figma d'un projet (Réglages › Projet › Figma) : un nom et un
 * lien par ligne. L'onglet Figma d'un ticket s'ouvre sur le premier quand le
 * ticket n'a pas d'écran à lui, et l'agent les lit avec le ticket.
 */
export default function ProjectFigmaFiles({
  project: project,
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
        <EmptyRow>Redémarre l’atelier pour lier des fichiers Figma.</EmptyRow>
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
              <span className="shrink-0">{targetsFrame(f.link) ? 'un écran' : 'tout le fichier'}</span>
              <span className="shrink-0">
                · ajouté <RelativeTime date={f.added_at} className="inline" />
              </span>
            </span>
          }
        >
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title="Ouvrir dans Figma"
            aria-label={`Ouvrir ${f.name} dans Figma`}
            onClick={() => window.open(f.link, '_blank')}
          >
            <SquareArrowOutUpRight className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title="Retirer ce fichier du projet"
            aria-label={`Retirer ${f.name}`}
            onClick={() =>
              void window.atelier.removeFigmaFile(f.id).then(() => showFiles((files ?? []).filter((x) => x.id !== f.id)))
            }
          >
            <X className="size-3.5" />
          </Button>
        </SettingsRow>
      ))}
      {files && files.length === 0 && <EmptyRow>Aucun fichier Figma lié.</EmptyRow>}
      {!files && <EmptyRow>Lecture…</EmptyRow>}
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
          placeholder={linkValid ? nameFromLink(link) : 'Nom'}
          aria-label="Nom du fichier"
          className="h-7 w-44 text-ui md:text-ui"
        />
        <Input
          value={link}
          onChange={(e) => {
            setLink(e.target.value)
            setError('')
          }}
          placeholder="https://www.figma.com/design/…"
          aria-label="Lien Figma"
          aria-invalid={(link.trim() !== '' && !linkValid) || undefined}
          className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
        />
        <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!linkValid}>
          Ajouter
        </Button>
      </form>
      {(error || (link.trim() !== '' && !linkValid)) && (
        <p className="px-3 pb-2 text-note text-etat-danger-texte">
          {error || 'Un lien figma.com/design, /file ou /proto.'}
        </p>
      )}
    </RowGroup>
  )
}
