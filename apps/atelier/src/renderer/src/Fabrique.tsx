import { useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CornerDownLeft, ImagePlus, Loader2, X } from 'lucide-react'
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
export default function Fabrique({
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
  const [project, setProjet] = useState<Project | null>(projects[0] ?? null)
  const [titre, setTitre] = useState('')
  const zoneDemande = useRef<HTMLTextAreaElement>(null)
  const [demande, setDemande] = useState('')
  // Les captures restent en mémoire tant que le ticket n'existe pas : on n'écrit
  // rien sur le disque pour une demande qu'on peut abandonner.
  const [images, setImages] = useState<{ nom: string; data: Uint8Array; apercu: string }[]>([])
  const [occupe, setOccupe] = useState(false)

  const joindre = async (fichiers: FileList | File[]): Promise<void> => {
    for (const f of Array.from(fichiers)) {
      if (!f.type.startsWith('image/')) continue
      const data = new Uint8Array(await f.arrayBuffer())
      // L'aperçu est une URL `data:`, pas un `blob:` : notre CSP autorise la
      // première et pas la seconde, donc l'image restait cassée et son texte de
      // remplacement s'étalait à la place. Et une URL d'objet se révoque, ce
      // qu'on ne faisait jamais.
      const apercu = await new Promise<string>((resous) => {
        const l = new FileReader()
        l.onload = () => resous(String(l.result ?? ''))
        l.onerror = () => resous('')
        l.readAsDataURL(f)
      })
      setImages((l) => [...l, { nom: f.name || 'capture.png', data, apercu }])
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
  const assezPourCreer =
    project !== null && (demande.trim() !== '' || titre.trim() !== '' || images.length > 0)

  const creer = (): void => {
    if (!assezPourCreer || occupe) return
    setOccupe(true)
    void window.atelier.newDraftId().then(async (id) => {
      await window.atelier.putTicket({
        id,
        project: project.path,
        slug: project.slug,
        type,
        title: titre.trim(),
        phase: 'brut',
      })
      // Les captures s'écrivent dans le dossier du ticket, et la demande porte
      // leurs CHEMINS : un agent ne reçoit pas de pièce jointe, il ouvre un
      // fichier avec Read. Le dossier lui est déjà accessible.
      const chemins: string[] = []
      for (const img of images) chemins.push(await window.atelier.attachImage(id, img.nom, img.data))
      const entete = titre.trim() !== '' ? `Titre voulu, à garder tel quel : ${titre.trim()}\n\n` : ''
      const dit = demande.trim() === '' ? 'Pas de texte : tout est dans les images.' : demande
      const texte =
        entete +
        (chemins.length > 0
          ? `${dit}\n\nImages jointes. LIS-LES avec Read — elles font partie de la demande, et ce qu'elles montrent doit se retrouver dans le ticket. Puis pose-les en pièces jointes, à ces adresses exactes :\n${chemins
              .map((c) => `- ${c}`)
              .join('\n')}`
          : dit)
      // La demande est gardée sur le ticket : la session de mise au propre part
      // avec, dans la seconde.
      await window.atelier.setDemande(id, texte)
      // Le tien s'il y en a un ; sinon la première ligne de la demande tient
      // lieu de titre sur le tableau jusqu'à ce que l'agent en écrive un.
      const amorce =
        titre.trim() || demande.trim().split('\n')[0].slice(0, 90) || 'Capture à mettre au propre'
      await window.atelier.touchTicket(id, amorce, 0, 0)
      // On ATTEND que le dossier et la session existent avant d'ouvrir le
      // ticket. Sans ça les deux partaient en même temps : l'écran rouvrait le
      // terminal que la tâche de fond venait de créer, et la consigne était
      // tapée deux fois.
      try {
        await window.atelier.degrossir(id)
      } finally {
        // Même si la préparation échoue, le ticket EXISTE : laisser la boîte
        // ouverte sur un ticket déjà créé invite à le créer deux fois.
        setOccupe(false)
        onCreate({ id, type, project: project.path })
      }
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(660px,92vw)]">
        {/* Un mode d'emploi en haut d'une boîte qu'on ouvre dix fois par jour
            ne se lit qu'une fois. Et celui-ci était devenu faux : la mise au
            propre ne lit plus le dépôt et ne pose plus de question. */}
        <DialogTitle>Nouveau ticket</DialogTitle>
        <DialogDescription className="sr-only">
          Le titre, la demande, le dépôt et le type.
        </DialogDescription>

        <div className="flex flex-wrap items-center gap-3">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={type}
            onValueChange={(v) => v && setType(v as TicketType)}
          >
            {TEMPLATES.map((x) => (
              <ToggleGroupItem key={x.id} value={x.id} className="gap-1.5 px-2.5">
                <span className="size-2 shrink-0 rounded-full" style={{ background: x.tint }} />
                {x.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <Select
            value={project?.path ?? ''}
            onValueChange={(v) => setProjet(projects.find((p) => p.path === v) ?? null)}
          >
            <SelectTrigger size="sm" className="min-w-[240px] flex-1 font-mono text-ui">
              <SelectValue placeholder="Choisis un dépôt" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.path} value={p.path} className="font-mono text-ui">
                  {p.slug}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Le titre d'abord, parce que tu le sais déjà. L'agent le devinait de
            la première ligne de la demande brute, ce qui donnait des branches
            appelées « feat/fait-ce-ticket ». Laissé vide, il le trouvera comme
            avant ; rempli, il le garde tel quel. */}
        <input
          autoFocus
          value={titre}
          onChange={(e) => setTitre(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              zoneDemande.current?.focus()
            }
          }}
          placeholder="Sans titre"
          className="w-full bg-transparent text-titre font-semibold tracking-tight outline-none placeholder:font-normal placeholder:text-muted-foreground/35"
        />

        <Textarea
          ref={zoneDemande}
          rows={6}
          value={demande}
          onChange={(e) => setDemande(e.target.value)}
          onPaste={(e) => {
            if (e.clipboardData.files.length > 0) void joindre(e.clipboardData.files)
          }}
          onDrop={(e) => {
            if (e.dataTransfer.files.length === 0) return
            e.preventDefault()
            void joindre(e.dataTransfer.files)
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') creer()
          }}
          placeholder="Je veux…"
          className="min-h-[150px] text-lecture"
        />

        {/* Une capture vaut souvent mieux qu'un paragraphe : une conversation
            client, une erreur à l'écran, une maquette. Collée ou déposée. */}
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((img, i) => (
              <div key={i} className="group/img relative">
                {/* Une vignette reste une vignette même quand la source manque :
                    le cadre tient, et le nom du fichier se lit dessous. */}
                <div
                  title={img.nom}
                  className="flex size-16 items-center justify-center overflow-hidden rounded-md border bg-muted"
                >
                  {img.apercu ? (
                    <img src={img.apercu} alt="" className="size-full object-cover" />
                  ) : (
                    <ImagePlus className="size-4 text-muted-foreground/50" />
                  )}
                </div>
                <button
                  onClick={() => setImages((l) => l.filter((_, k) => k !== i))}
                  title="Retirer cette capture"
                  className="absolute -right-1.5 -top-1.5 rounded-full border bg-background p-0.5 opacity-0 transition-opacity group-hover/img:opacity-100"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-ui text-muted-foreground hover:text-foreground">
            <ImagePlus className="size-3.5" />
            Joindre une capture
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && void joindre(e.target.files)}
            />
          </label>
          <span className="flex-1" />
          {!occupe && <span className="text-note text-muted-foreground">⌘↵</span>}
          {/* La préparation du dossier de travail prend plusieurs secondes — on
              clone le dépôt. Sans l'afficher, le clic avait l'air de ne rien
              faire, et le réflexe est de recliquer. */}
          <Button disabled={!assezPourCreer || occupe} onClick={creer}>
            {occupe ? <Loader2 className="animate-spin" /> : <CornerDownLeft />}
            {occupe ? 'Préparation du dossier…' : 'Créer le ticket'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
