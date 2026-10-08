import { useState } from 'react'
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
import { CornerDownLeft, ImagePlus, X } from 'lucide-react'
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
    demande: string
    /** false pour poser la demande et la traiter plus tard */
    lancer: boolean
  }) => void
}): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [project, setProjet] = useState<Project | null>(projects[0] ?? null)
  const [demande, setDemande] = useState('')
  // Les captures restent en mémoire tant que le ticket n'existe pas : on n'écrit
  // rien sur le disque pour une demande qu'on peut abandonner.
  const [images, setImages] = useState<{ nom: string; data: Uint8Array; apercu: string }[]>([])
  const [occupe, setOccupe] = useState(false)

  const joindre = async (fichiers: FileList | File[]): Promise<void> => {
    for (const f of Array.from(fichiers)) {
      if (!f.type.startsWith('image/')) continue
      const data = new Uint8Array(await f.arrayBuffer())
      setImages((l) => [...l, { nom: f.name || 'capture.png', data, apercu: URL.createObjectURL(f) }])
    }
  }

  const commencer = (lancer: boolean): void => {
    if (!project || !demande.trim() || occupe) return
    setOccupe(true)
    void window.atelier.newDraftId().then(async (id) => {
      await window.atelier.putTicket({
        id,
        project: project.path,
        slug: project.slug,
        type,
        title: '',
        phase: 'normalize',
      })
      // Les captures s'écrivent dans le dossier du ticket, et la demande porte
      // leurs CHEMINS : un agent ne reçoit pas de pièce jointe, il ouvre un
      // fichier avec Read. Le dossier lui est déjà accessible.
      const chemins: string[] = []
      for (const img of images) chemins.push(await window.atelier.attachImage(id, img.nom, img.data))
      const texte =
        chemins.length > 0
          ? `${demande}\n\nCaptures jointes, à lire avec Read :\n${chemins.map((c) => `- ${c}`).join('\n')}`
          : demande
      // La demande est gardée sur le ticket : si on ne lance pas maintenant, la
      // première session partira avec, le jour où on la lancera.
      await window.atelier.setDemande(id, texte)
      // Sans titre, le ticket serait une ligne vide sur le tableau. La première
      // ligne de la demande en tient lieu, jusqu'à ce que l'agent en écrive un.
      const amorce = demande.trim().split('\n')[0].slice(0, 90)
      await window.atelier.touchTicket(id, amorce, 0, 0)
      onCreate({ id, type, project: project.path, demande: texte, lancer })
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(660px,92vw)]">
        <DialogTitle>De quoi as-tu besoin ?</DialogTitle>
        <DialogDescription>
          Écris-le comme tu le dirais à quelqu&apos;un. Le normalisateur lira le dépôt,
          te posera ce qui manque, et rédigera le ticket avec toi.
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
            <SelectTrigger size="sm" className="min-w-[240px] flex-1 font-mono text-[12px]">
              <SelectValue placeholder="Choisis un dépôt" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.path} value={p.path} className="font-mono text-[12px]">
                  {p.slug}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Textarea
          autoFocus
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
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') commencer(true)
          }}
          placeholder="Les conseils de conservation devraient pouvoir être saisis à la main au back-office, au lieu d'être générés par l'IA à chaque session…"
          className="min-h-[150px] text-[14px]"
        />

        {/* Une capture vaut souvent mieux qu'un paragraphe : une conversation
            client, une erreur à l'écran, une maquette. Collée ou déposée. */}
        {images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {images.map((img, i) => (
              <div key={i} className="group/img relative">
                <img src={img.apercu} alt={img.nom} className="size-16 rounded-md border object-cover" />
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
          <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground">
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
          {/* Poser une demande et la traiter plus tard : elle arrive rarement au
              moment où l'on a le temps de la normaliser. */}
          <Button
            variant="ghost"
            disabled={!project || !demande.trim() || occupe}
            onClick={() => commencer(false)}
          >
            Plus tard
          </Button>
          <span className="text-[11px] text-muted-foreground">⌘↵</span>
          <Button
            disabled={!project || !demande.trim() || occupe}
            onClick={() => commencer(true)}
          >
            <CornerDownLeft />
            Commencer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
