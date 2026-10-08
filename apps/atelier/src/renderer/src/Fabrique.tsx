import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { CornerDownLeft, ImagePlus, X } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import Terminal from './Terminal'
import Issue from './TicketBody'
import type { Project } from '../../shared/types'
import { TEMPLATES, model, split, type TicketType } from '../../shared/templates'
import { termKey } from '../../shared/entities'

/**
 * La fabrique d'un ticket : l'endroit où il n'existe pas encore.
 *
 * On choisit son dépôt et son type, on explique son besoin, et le normalisateur
 * l'écrit avec nous. Rien n'apparaît sur le tableau tant qu'on n'a pas validé.
 *
 * Cet écran est SÉPARÉ de celui du ticket, et c'est tout le point : fabriquer
 * une chose et la travailler ne sont pas le même geste. Mélangés, on se
 * retrouvait avec des tickets vides sur le tableau et une phase de rédaction
 * qu'on pouvait rouvrir des jours plus tard.
 */
export default function Fabrique({
  projects,
  onClose,
  onValide,
}: {
  projects: Project[]
  onClose: () => void
  onValide: (d: { id: string; type: TicketType; project: string }) => void
}): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [project, setProjet] = useState<Project | null>(projects[0] ?? null)
  const [demande, setDemande] = useState('')
  // Les captures jointes. Elles restent en mémoire tant que le ticket n'existe
  // pas : on n'écrit rien sur le disque pour une demande qu'on peut abandonner.
  const [images, setImages] = useState<{ nom: string; data: Uint8Array; apercu: string }[]>([])
  // L'identifiant n'existe qu'une fois la discussion ouverte : avant, il n'y a
  // rien à ranger nulle part.
  const [id, setId] = useState<string | null>(null)
  const [file, setFichier] = useState('')
  const [agentVersion, setVersion] = useState(0)
  const ours = useRef('')

  const { title, body } = split(file)
  const m = model(type)

  // Ce que l'agent écrit arrive par le dossier du brouillon, comme ailleurs.
  useEffect(() => {
    if (!id) return
    void window.atelier.openDraft(id).then((d) => {
      ours.current = d.ticket
      setFichier(d.ticket)
    })
    return window.atelier.onDraftChange((quel, d) => {
      if (quel !== id || d.ticket === ours.current) return
      ours.current = d.ticket
      setFichier(d.ticket)
      setVersion((n) => n + 1)
    })
  }, [id])

  /** Prendre une image du presse-papier ou d'un glisser-déposer. */
  const joindre = async (fichiers: FileList | File[]): Promise<void> => {
    for (const f of Array.from(fichiers)) {
      if (!f.type.startsWith('image/')) continue
      const data = new Uint8Array(await f.arrayBuffer())
      setImages((l) => [
        ...l,
        { nom: f.name || 'capture.png', data, apercu: URL.createObjectURL(f) },
      ])
    }
  }

  /** Ouvrir la discussion : le ticket naît ici, et la demande part avec. */
  const commencer = (): void => {
    if (!project || !demande.trim()) return
    void window.atelier.newDraftId().then(async (neuf) => {
      await window.atelier.putTicket({
        id: neuf,
        project: project.path,
        slug: project.slug,
        type,
        title: '',
        phase: 'normalize',
        // Pas encore validé : il se fabrique, il n'est sur aucun tableau.
        valide: false,
      })
      // Les captures s'écrivent dans le dossier du ticket, et la demande porte
      // leurs CHEMINS : un agent ne reçoit pas de pièce jointe, il ouvre un
      // fichier avec Read. Le dossier lui est déjà accessible.
      const chemins: string[] = []
      for (const img of images) {
        chemins.push(await window.atelier.attachImage(neuf, img.nom, img.data))
      }
      if (chemins.length > 0) {
        setDemande(
          (d) =>
            `${d}\n\nCaptures jointes, à lire avec Read :\n${chemins.map((c) => `- ${c}`).join('\n')}`,
        )
      }
      setId(neuf)
    })
  }

  /** Abandonner : rien n'a été validé, donc rien ne doit rester. */
  const abandonner = (): void => {
    if (id) {
      void window.atelier.closeTerminal(termKey(id, 'normalize'))
      void window.atelier.deleteTicket(id)
    }
    onClose()
  }

  const pret = title.trim().length > 0 && body.trim().length > 0

  return (
    /* Une boîte, pas un calque plein écran : fabriquer un ticket est un moment,
       pas un endroit. Elle grandit quand la discussion s'ouvre — la question
       « de quoi as-tu besoin ? » n'a pas besoin de mille deux cents pixels, la
       discussion et le ticket qui s'écrit, si. */
    <Dialog open onOpenChange={(o) => !o && abandonner()}>
      <DialogContent
        showCloseButton={false}
        className={`flex max-h-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none ${
          id ? 'h-[min(840px,88vh)] w-[min(1240px,94vw)]' : 'w-[min(640px,92vw)]'
        }`}
      >
        <DialogTitle className="sr-only">Fabriquer un ticket</DialogTitle>
        <DialogDescription className="sr-only">
          Choisis un dépôt et un type, explique ton besoin, et le normalisateur
          rédige le ticket avec toi.
        </DialogDescription>

      {/* Les choix, en haut. Ils se figent dès que la discussion commence : ils
          ont servi à lancer un agent, dans un dossier, avec un gabarit. */}
      <div className="flex shrink-0 flex-wrap items-center gap-4 border-b px-4 py-3">
        {id ? (
          <span className="flex items-center gap-1.5 text-[13px]">
            <span className="size-2 shrink-0 rounded-full" style={{ background: m.tint }} />
            {m.name}
          </span>
        ) : (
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
        )}

        {id ? (
          <span className="font-mono text-[12px] text-muted-foreground">{project?.slug}</span>
        ) : (
          <Select
            value={project?.path ?? ''}
            onValueChange={(v) => setProjet(projects.find((p) => p.path === v) ?? null)}
          >
            <SelectTrigger size="sm" className="w-[260px] font-mono text-[12px]">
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
        )}

        <span className="flex-1" />

        <Button variant="ghost" onClick={abandonner}>
          Abandonner
        </Button>
        <Button
          disabled={!pret || !id}
          onClick={() => id && project && onValide({ id, type, project: project.path })}
          title={pret ? undefined : "Le ticket n'est pas encore écrit."}
        >
          Valider le ticket
        </Button>
      </div>

      {!id ? (
        // Avant la discussion : rien que la demande. On ne montre pas un terminal
        // vide ni un ticket qui n'existe pas.
        <div className="flex flex-1 flex-col p-6">
          <div className="flex w-full flex-col gap-3">
            <h2 className="text-[18px] font-semibold">De quoi as-tu besoin ?</h2>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Écris-le comme tu le dirais à quelqu&apos;un. Le normalisateur lira le
              dépôt, te posera ce qui manque, et rédigera le ticket avec toi.
            </p>
            <Textarea
              autoFocus
              rows={5}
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
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') commencer()
              }}
              placeholder="Les conseils de conservation devraient pouvoir être saisis à la main au back-office, au lieu d'être générés par l'IA à chaque session…"
              className="min-h-[120px] text-[14px]"
            />
            {/* Une capture vaut souvent mieux qu'un paragraphe : une conversation
                client, une erreur à l'écran, une maquette. Collée ou déposée. */}
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {images.map((img, i) => (
                  <div key={i} className="group/img relative">
                    <img
                      src={img.apercu}
                      alt={img.nom}
                      className="size-16 rounded-md border object-cover"
                    />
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
              <span className="text-[11px] text-muted-foreground">⌘↵</span>
              <Button disabled={!project || !demande.trim()} onClick={commencer}>
                <CornerDownLeft />
                Commencer
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
          {/* Le ticket s'écrit sous les yeux, à gauche ; la discussion est à
              droite. On voit ce qu'on est en train de fabriquer. */}
          <ResizablePanel defaultSize="46" minSize="25" className="min-w-0 overflow-hidden">
            <ScrollArea className="h-full w-full">
              <div className="px-7 py-6">
                <h2 className="mb-6 min-h-9 text-[20px] font-semibold leading-snug">
                  {title.trim() || <span className="text-muted-foreground/40">{m.hint}</span>}
                </h2>
                {body.trim() === '' ? (
                  <p className="text-[13px] leading-relaxed text-muted-foreground/50">
                    Il lit le dépôt. Le ticket apparaîtra ici, section par section.
                  </p>
                ) : (
                  <Issue text={body} agentVersion={agentVersion} />
                )}
              </div>
            </ScrollArea>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize="54" minSize="25" className="min-w-0 overflow-hidden">
            <Terminal
              id={termKey(id, 'normalize')}
              cwd={project?.path ?? ''}
              slug={project?.slug ?? ''}
              type={type}
              phase="normalize"
              active={!!project}
              demande={demande}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
      </DialogContent>
    </Dialog>
  )
}
