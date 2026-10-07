import { useEffect, useRef, useState } from 'react'
import { CircleAlert } from 'lucide-react'
import type { Projet } from '../../partage/types'
import { MODELES, modele, decoupe, assemble, type TypeTicket } from '../../partage/modeles'
import Terminal from './Terminal'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/**
 * Un ticket se capture ici : son brouillon à gauche, la session qui le remplit
 * à droite. Les deux écrivent le MÊME fichier — Claude avec Write et Edit, toi
 * en tapant dedans. C'est ce qui permet de voir le ticket se remplir sans
 * inventer de protocole.
 *
 * Le ticket reste local. Il n'arrive sur GitHub qu'à la fin, comme trace.
 */
export default function NouveauTicket({
  projets,
  fermer,
  cree,
}: {
  projets: Projet[]
  fermer: () => void
  cree: (id: string) => void
}): React.JSX.Element {
  const [id, setId] = useState<string | null>(null)
  const [type, setType] = useState<TypeTicket>('feature')
  const [projet, setProjet] = useState<Projet | null>(projets[0] ?? null)
  // Le fichier entier. Titre et corps en sont extraits : l'agent écrit les deux.
  const [fichier, setFichier] = useState('')
  const [panne, setPanne] = useState<string | null>(null)
  const [demarree, setDemarree] = useState(false)
  // Ce que l'atelier vient d'écrire, pour ne pas se réveiller sur son propre écho.
  const sien = useRef('')

  // Un identifiant, un dossier, un brouillon posé au gabarit.
  useEffect(() => {
    let vivant = true
    window.atelier.idNeuf().then(async (neuf) => {
      if (!vivant) return
      const { texte } = await window.atelier.ouvrirBrouillon(neuf, type)
      if (!vivant) return
      sien.current = texte
      setFichier(texte)
      setId(neuf)
    })
    return () => {
      vivant = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Le fichier change — parce que Claude l'a écrit — l'écran suit.
  useEffect(() => {
    return window.atelier.surBrouillon((quel, texte) => {
      if (quel !== id || texte === sien.current) return
      sien.current = texte
      setFichier(texte)
    })
  }, [id])

  const demarrer = (): void => {
    if (!id || !projet) return
    setPanne(null)
    setDemarree(true)
  }

  const { titre, corps } = decoupe(fichier)

  const ecrire = (texte: string): void => {
    sien.current = texte
    setFichier(texte)
    if (id) window.atelier.ecrireBrouillon(id, texte)
  }

  const enregistrer = (): void => {
    if (!id || !projet) return
    window.atelier
      .poserTicketLocal({
        id,
        projet: projet.chemin,
        slug: projet.slug,
        type,
        titre: titre.trim(),
        etat: 'brouillon',
      })
      .then(() => {
        window.atelier.fermerBrouillon(id)
        cree(id)
      })
  }

  const quitter = (): void => {
    if (id) window.atelier.fermerBrouillon(id)
    fermer()
  }

  const m = modele(type)

  return (
    <Dialog open onOpenChange={(o) => !o && quitter()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[88vh] max-h-none w-[94vw] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogHeader className="shrink-0 gap-3 border-b px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle>Un nouveau ticket</DialogTitle>
              <DialogDescription>
                Dépose la demande brute à droite. Claude lit le dépôt, te questionne, et remplit le
                ticket à gauche — que tu peux écrire toi-même à tout moment.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={quitter}>
                Annuler
              </Button>
              <Button onClick={enregistrer} disabled={!id || !projet || titre.trim().length === 0}>
                Enregistrer le ticket
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={type}
              onValueChange={(v) => v && !demarree && setType(v as TypeTicket)}
              disabled={demarree}
            >
              {MODELES.map((x) => (
                <ToggleGroupItem key={x.id} value={x.id} className="gap-2 px-3">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: x.teinte }} />
                  {x.nom}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <Select
              value={projet?.chemin ?? ''}
              onValueChange={(v) => setProjet(projets.find((p) => p.chemin === v) ?? null)}
              disabled={demarree}
            >
              <SelectTrigger size="sm" className="w-[280px] font-mono">
                <SelectValue placeholder="Choisis un dépôt" />
              </SelectTrigger>
              <SelectContent>
                {projets.map((p) => (
                  <SelectItem key={p.chemin} value={p.chemin} className="font-mono">
                    {p.slug}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {!demarree ? (
              <Button size="sm" onClick={demarrer} disabled={!id || !projet}>
                Démarrer la session
              </Button>
            ) : (
              <span className="font-mono text-[11px] text-muted-foreground">
                gabarit {m.nom.toLowerCase()} · {projet?.slug}
              </span>
            )}
          </div>

          {panne && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{panne}</AlertDescription>
            </Alert>
          )}
        </DialogHeader>

        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
          <ResizablePanel defaultSize="52" minSize="30">
            <div className="flex h-full min-h-0 flex-col gap-3 p-5">
              <div className="flex flex-col gap-2">
                <Label htmlFor="titre">Titre</Label>
                <Input
                  id="titre"
                  value={titre}
                  onChange={(e) => ecrire(assemble(e.target.value, corps))}
                  placeholder={m.amorce}
                />
              </div>
              <Separator />
              <Label htmlFor="corps" className="text-muted-foreground">
                Le ticket — écrit par vous deux
              </Label>
              <Textarea
                id="corps"
                value={corps}
                onChange={(e) => ecrire(assemble(titre, e.target.value))}
                spellCheck={false}
                className="min-h-0 flex-1 resize-none font-mono text-[12px] leading-relaxed"
              />
            </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize="48" minSize="25">
            {id && (
              <Terminal
                id={id}
                cwd={projet?.chemin ?? ''}
                slug={projet?.slug ?? ''}
                type={type}
                actif={demarree && !!projet}
              />
            )}
          </ResizablePanel>
        </ResizablePanelGroup>
      </DialogContent>
    </Dialog>
  )
}
