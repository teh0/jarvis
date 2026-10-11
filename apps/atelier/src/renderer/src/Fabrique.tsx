import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ChevronRight, Frame, ImagePlus, Loader2, Paperclip, X } from 'lucide-react'
import { isFigmaLink } from '../../shared/outils'
import { isFigmaAvailable } from './lib/figma'
import { cn } from 'cn'
import { Shortcut } from '@/components/langage/divers'
import { TypeIcon } from '@/components/langage/type'
import { Segments } from '@/components/langage/reglage'
import type { Project } from '../../shared/types'
import { TEMPLATES, type TicketType } from '../../shared/templates'

/**
 * La boîte qui fabrique un ticket : le dépôt, le type, et le besoin en toutes
 * lettres. Elle ne fait que ça.
 *
 * Elle portait aussi la discussion et le ticket qui s'écrit — c'était l'écran du
 * ticket en double. On formule ici, on travaille là-bas : valider ouvre le
 * ticket avec sa session de normalisation déjà lancée, et la demande partie.
 */
export default function NewTicketDialog({
  projects,
  onClose,
  onCreate,
}: {
  projects: Project[]
  onClose: () => void
  onCreate: (d: {
    id: string
    type: TicketType
    project: string
  }) => void
}): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [project, setProject] = useState<Project | null>(projects[0] ?? null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  // La demande reste UN texte, comme avant : le titre en première ligne, la
  // description dessous. C'est ce que la mise au propre lit.
  const request = [title.trim(), description.trim()].filter(Boolean).join('\n\n')
  const [dragOver, setDragOver] = useState(false)
  // Les captures restent en mémoire tant que le ticket n'existe pas : on n'écrit
  // rien sur le disque pour une demande qu'on peut abandonner.
  const [images, setImages] = useState<{ name: string; data: Uint8Array; preview: string }[]>([])
  const [busy, setBusy] = useState(false)
  // L'écran Figma de la feature, facultatif : l'onglet Figma s'ouvrira dessus
  // et l'agent saura quelle maquette suivre.
  const [withFigma, setWithFigma] = useState(false)
  const [figma, setFigma] = useState('')
  const figmaValid = figma.trim() === '' || isFigmaLink(figma)

  const attach = async (files: FileList | File[]): Promise<void> => {
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue
      const data = new Uint8Array(await f.arrayBuffer())
      // L'aperçu est une URL `data:`, pas un `blob:` : notre CSP autorise la
      // première et pas la seconde, donc l'image restait cassée et son texte de
      // remplacement s'étalait à la place. Et une URL d'objet se révoque, ce
      // qu'on ne faisait jamais.
      const preview = await new Promise<string>((resolve) => {
        const l = new FileReader()
        l.onload = () => resolve(String(l.result ?? ''))
        l.onerror = () => resolve('')
        l.readAsDataURL(f)
      })
      setImages((l) => [...l, { name: f.name || 'capture.png', data, preview: preview }])
    }
  }

  /**
   * De quoi faire un ticket.
   *
   * Pas forcément du texte : une capture SUFFIT, et c'est même le cas le plus
   * fréquent — on colle l'écran du bug et on n'a rien à ajouter. L'agent la lit.
   * Taper une phrase pour débloquer le bouton était une formalité, donc une
   * phrase écrite pour rien.
   */
  const canCreate =
    project !== null && (request.trim() !== '' || images.length > 0) && figmaValid

  const create = (): void => {
    if (!canCreate || busy) return
    setBusy(true)
    void window.atelier.newDraftId().then(async (id) => {
      await window.atelier.putTicket({
        id,
        project: project.path,
        slug: project.slug,
        type,
        title: '',
        phase: 'raw',
      })
      if (figma.trim() !== '' && isFigmaAvailable()) await window.atelier.linkTicketFigma(id, figma.trim())
      // Les captures s'écrivent dans le dossier du ticket, et la demande porte
      // leurs CHEMINS : un agent ne reçoit pas de pièce jointe, il ouvre un
      // fichier avec Read. Le dossier lui est déjà accessible.
      const paths: string[] = []
      for (const img of images) paths.push(await window.atelier.attachImage(id, img.name, img.data))
      const stated = request.trim() === '' ? 'Pas de texte : tout est dans les images.' : request
      const text =
        paths.length > 0
          ? `${stated}\n\nImages jointes. LIS-LES avec Read — elles font partie de la demande, et ce qu'elles montrent doit se retrouver dans le ticket. Puis pose-les en pièces jointes, à ces adresses exactes :\n${paths
              .map((c) => `- ${c}`)
              .join('\n')}`
          : stated
      // La demande est gardée sur le ticket : la session de mise au propre part
      // avec, dans la seconde.
      await window.atelier.setRequest(id, text)
      // Le tien s'il y en a un ; sinon la première ligne de la demande tient
      // lieu de titre sur le tableau jusqu'à ce que l'agent en écrive un.
      // Le temps que l'agent en écrive un : une carte sans titre ne se
      // reconnaît pas sur le tableau.
      const provisionalTitle = request.trim().split('\n')[0].slice(0, 90) || 'Capture à mettre au propre'
      await window.atelier.touchTicket(id, provisionalTitle, 0, 0)
      // On ATTEND que le dossier et la session existent avant d'ouvrir le
      // ticket. Sans ça les deux partaient en même temps : l'écran rouvrait le
      // terminal que la tâche de fond venait de créer, et la consigne était
      // tapée deux fois.
      try {
        await window.atelier.startCleanup(id)
      } finally {
        // Même si la préparation échoue, le ticket EXISTE : laisser la boîte
        // ouverte sur un ticket déjà créé invite à le créer deux fois.
        setBusy(false)
        onCreate({ id, type, project: project.path })
      }
    })
  }

  const handleShortcuts = (e: React.KeyboardEvent): void => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      create()
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      {/* Façon « New issue » de Linear : le contexte en puces, un titre, une
          description, et le bouton avec son raccourci. Pas de mode d'emploi :
          une boîte qu'on ouvre dix fois par jour ne se lit qu'une fois. */}
      <DialogContent
        showCloseButton={false}
        onKeyDown={handleShortcuts}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDragOver(true)
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragOver(false)
        }}
        onDrop={(e) => {
          setDragOver(false)
          if (e.dataTransfer.files.length === 0) return
          e.preventDefault()
          void attach(e.dataTransfer.files)
        }}
        onPaste={(e) => {
          if (e.clipboardData.files.length > 0) void attach(e.clipboardData.files)
        }}
        className={cn(
          'top-[14%] w-[min(640px,92vw)] translate-y-0 gap-0 p-0 sm:max-w-[640px]',
          dragOver && 'ring-2 ring-ring/50',
        )}
      >
        <DialogTitle className="sr-only">Nouveau ticket</DialogTitle>
        <DialogDescription className="sr-only">
          Titre, description, captures, projet et type. ⌘↵ pour créer.
        </DialogDescription>

        <div className="flex h-11 items-center gap-1.5 px-4">
          <Select
            value={project?.path ?? ''}
            onValueChange={(v) => setProject(projects.find((p) => p.path === v) ?? null)}
          >
            <SelectTrigger
              size="sm"
              className="h-6 gap-1.5 border-input px-2 font-mono text-note shadow-none py-0 data-[size=sm]:h-6 [&_svg]:size-3"
              aria-label="Projet"
            >
              <SelectValue placeholder="Projet" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.path} value={p.path} className="font-mono text-note">
                  {p.slug}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ChevronRight className="size-3 text-trait" aria-hidden />
          <span className="text-note text-muted-foreground">Nouveau ticket</span>
          <span className="flex-1" />
          <Segments
            label="Type"
            value={type}
            options={TEMPLATES.map((x) => ({ id: x.id, name: x.name, icon: <TypeIcon type={x.id} className="size-3" /> }))}
            onChoose={setType}
          />
        </div>

        <div className="flex flex-col gap-1 px-4 pb-3">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titre du ticket"
            aria-label="Titre"
            className="h-8 w-full bg-transparent text-page font-medium outline-none placeholder:text-muted-foreground"
          />
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description, ou colle une capture…"
            aria-label="Description"
            className="field-sizing-content max-h-[40vh] min-h-[96px] w-full resize-none bg-transparent text-ui outline-none placeholder:text-muted-foreground"
          />

          {images.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {images.map((img, i) => (
                <div key={i} className="group/img relative">
                  <div
                    title={img.name}
                    className="flex size-14 items-center justify-center overflow-hidden rounded-md border bg-muted"
                  >
                    {img.preview ? (
                      <img src={img.preview} alt="" className="size-full object-cover" />
                    ) : (
                      <ImagePlus className="size-4 text-trait" />
                    )}
                  </div>
                  <button
                    onClick={() => setImages((l) => l.filter((_, k) => k !== i))}
                    title="Retirer cette capture"
                    aria-label="Retirer cette capture"
                    className="absolute -right-1.5 -top-1.5 rounded-full border bg-background p-0.5 opacity-0 transition-opacity group-hover/img:opacity-100 focus-visible:opacity-100"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {withFigma && (
          <div className="flex items-center gap-2 border-t px-4 py-2">
            <Frame className="size-3.5 shrink-0 text-trait" aria-hidden />
            <input
              autoFocus
              value={figma}
              onChange={(e) => setFigma(e.target.value)}
              placeholder="Lien Figma de l’écran, facultatif"
              aria-label="Lien Figma de l'écran"
              aria-invalid={!figmaValid || undefined}
              className="h-7 min-w-0 flex-1 bg-transparent font-mono text-note outline-none placeholder:font-sans placeholder:text-muted-foreground aria-invalid:text-etat-danger-texte"
            />
          </div>
        )}

        <div className="flex h-12 items-center gap-2 border-t px-3">
          <label
            className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-note text-muted-foreground hover:bg-accent hover:text-foreground"
            title="Joindre une capture — ou colle-la, ou glisse-la ici"
          >
            <Paperclip className="size-3.5" />
            {images.length > 0 ? `${images.length} capture${images.length > 1 ? 's' : ''}` : 'Joindre'}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && void attach(e.target.files)}
            />
          </label>
          {isFigmaAvailable() && !withFigma && (
            <button
              type="button"
              onClick={() => setWithFigma(true)}
              title="Lier l’écran Figma de la feature"
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-note text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Frame className="size-3.5" />
              Figma
            </button>
          )}
          <span className="flex-1" />
          {/* La préparation du dossier de travail prend plusieurs secondes : sans
              l'afficher, le clic avait l'air de ne rien faire. */}
          <Button size="sm" className="h-7 gap-2 text-ui" disabled={!canCreate || busy} onClick={create}>
            {busy && <Loader2 className="animate-spin" />}
            {busy ? 'Préparation…' : 'Créer le ticket'}
            {!busy && <Shortcut keys="⌘↵" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
