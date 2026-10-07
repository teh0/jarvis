import { useState } from 'react'
import { CircleAlert } from 'lucide-react'
import type { Projet } from '../../partage/types'
import { MODELES, modele, type TypeTicket } from '../../partage/modeles'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/**
 * Un ticket se crée ici, avec le gabarit de son type déjà posé. Le gabarit est
 * un point de départ qu'on écrase, pas un formulaire : les sections qui restent
 * vides disent qu'on n'a pas fini de réfléchir.
 *
 * Cet écran est provisoire : il crée l'issue sur GitHub tout de suite, alors
 * qu'on a décidé le 2026-10-07 qu'un ticket vit dans l'atelier et n'arrive sur
 * GitHub qu'à la fin. Il sera remplacé par le normalisateur — carte de ticket
 * et console côte à côte.
 */
export default function NouveauTicket({
  projets,
  fermer,
  cree,
}: {
  projets: Projet[]
  fermer: () => void
  cree: (url: string) => void
}): React.JSX.Element {
  const [type, setType] = useState<TypeTicket>('feature')
  const [slug, setSlug] = useState(projets[0]?.slug ?? '')
  const [titre, setTitre] = useState('')
  const [corps, setCorps] = useState(modele('feature').corps)
  const [touche, setTouche] = useState(false)
  const [pret, setPret] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  const m = modele(type)

  // Changer de type réécrit le corps, sauf si on a déjà commencé à l'écrire.
  const choisirType = (t: TypeTicket): void => {
    setType(t)
    if (!touche) setCorps(modele(t).corps)
  }

  const envoyer = (): void => {
    setOccupe(true)
    setErreur(null)
    window.atelier
      .creerTicket({ slug, type, titre: titre.trim(), corps, pret })
      .then((r) => (r.ok ? cree(r.url) : setErreur(r.erreur || 'GitHub a refusé la création.')))
      .finally(() => setOccupe(false))
  }

  return (
    <Dialog open onOpenChange={(o) => !o && fermer()}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-5 sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>Un nouveau ticket</DialogTitle>
          <DialogDescription>
            Le gabarit est un point de départ qu&apos;on écrase, pas un formulaire.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto">
          <ToggleGroup
            type="single"
            variant="outline"
            value={type}
            onValueChange={(v) => v && choisirType(v as TypeTicket)}
            className="w-fit"
          >
            {MODELES.map((x) => (
              <ToggleGroupItem key={x.id} value={x.id} className="gap-2.5 px-4">
                <span className="size-2 shrink-0 rounded-full" style={{ background: x.teinte }} />
                {x.nom}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <div className="flex flex-col gap-2">
            <Label htmlFor="depot">Dépôt</Label>
            <Select value={slug} onValueChange={setSlug}>
              <SelectTrigger id="depot" className="font-mono">
                <SelectValue placeholder="Choisis un dépôt" />
              </SelectTrigger>
              <SelectContent>
                {projets.map((p) => (
                  <SelectItem key={p.chemin} value={p.slug} className="font-mono">
                    {p.slug}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="titre">Titre</Label>
            <Input
              id="titre"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder={m.amorce}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="corps">Corps — gabarit {m.nom.toLowerCase()}</Label>
            <Textarea
              id="corps"
              value={corps}
              onChange={(e) => {
                setCorps(e.target.value)
                setTouche(true)
              }}
              rows={16}
              spellCheck={false}
              className="font-mono text-[12px] leading-relaxed"
            />
          </div>

          <div className="flex items-start gap-2.5">
            <Checkbox id="pret" checked={pret} onCheckedChange={(v) => setPret(v === true)} />
            <Label htmlFor="pret" className="flex flex-col items-start gap-1 font-normal">
              Prêt pour un agent
              <span className="text-muted-foreground">
                Sinon il arrive dans « À trier », avec le label{' '}
                <code className="font-mono">needs-triage</code>.
              </span>
            </Label>
          </div>

          {erreur && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{erreur}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="sm:justify-between">
          <span className="self-center font-mono text-[11px] text-muted-foreground">
            labels : {m.label}, {pret ? 'ready-for-agent' : 'needs-triage'}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={fermer}>
              Annuler
            </Button>
            <Button onClick={envoyer} disabled={occupe || titre.trim().length === 0 || slug === ''}>
              {occupe ? 'Création…' : 'Créer sur GitHub'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
