import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Project } from '../../shared/types'
import { TEMPLATES, type TicketType } from '../../shared/templates'

/**
 * Ce qu'il faut savoir AVANT qu'un ticket existe : son dépôt et son type.
 *
 * Ces deux choix étaient dans l'écran du ticket, donc le ticket était créé pour
 * les poser — et fermer sans rien faire laissait une ligne vide sur le tableau.
 * Un ticket naît maintenant au moment où on le commence, pas au moment où on y
 * pense.
 *
 * Le dépôt décide du contexte de la session et de ses connexions ; le type
 * décide du gabarit que l'agent suivra. Ni l'un ni l'autre ne se change après,
 * puisqu'ils ont servi à lancer un agent.
 */
export default function NouveauTicket({
  projects,
  onClose,
  onCreate,
}: {
  projects: Project[]
  onClose: () => void
  onCreate: (d: { project: Project; type: TicketType }) => void
}): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [project, setProjet] = useState<Project | null>(projects[0] ?? null)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(520px,92vw)]">
        <DialogHeader>
          <DialogTitle>Un nouveau ticket</DialogTitle>
          <DialogDescription>
            Le dépôt donne son contexte à la session ; le type décide du gabarit
            que l&apos;agent suivra.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-1">
          <div className="flex flex-col gap-2">
            <span className="text-[12px] text-muted-foreground">Type</span>
            <ToggleGroup
              type="single"
              variant="outline"
              value={type}
              onValueChange={(v) => v && setType(v as TicketType)}
              className="w-full"
            >
              {TEMPLATES.map((x) => (
                <ToggleGroupItem key={x.id} value={x.id} className="flex-1 gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: x.tint }} />
                  {x.name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[12px] text-muted-foreground">Dépôt</span>
            <Select
              value={project?.path ?? ''}
              onValueChange={(v) => setProjet(projects.find((p) => p.path === v) ?? null)}
            >
              <SelectTrigger className="w-full font-mono text-[13px]">
                <SelectValue placeholder="Choisis un dépôt" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.path} value={p.path} className="font-mono text-[13px]">
                    {p.slug}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button disabled={!project} onClick={() => project && onCreate({ project, type })}>
            Commencer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
