import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Code2, Eye } from 'lucide-react'
import type { Projet } from '../../partage/types'
import { MODELES, modele, decoupe, type TypeTicket } from '../../partage/modeles'
import type { EtatTicket } from '../../partage/entites'
import Terminal from './Terminal'
import Ticket from './Ticket'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ScrollArea } from '@/components/ui/scroll-area'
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
 * Un ticket se capture ici : son brouillon à gauche, la session qui le remplit
 * à droite. Les deux écrivent le MÊME fichier — Claude avec Write et Edit, toi
 * en tapant dedans. C'est ce qui permet de voir le ticket se remplir sans
 * inventer de protocole.
 *
 * Le ticket reste local. Il n'arrive sur GitHub qu'à la fin, comme trace.
 */
export default function NouveauTicket({
  projets,
  reprendre,
  fermer,
  cree,
}: {
  projets: Projet[]
  /** un ticket déjà commencé, dont la session tourne peut-être encore */
  reprendre?: { id: string; type: TypeTicket; projet: string; session?: string } | null
  fermer: () => void
  cree: (id: string) => void
}): React.JSX.Element {
  const [id, setId] = useState<string | null>(reprendre?.id ?? null)
  const [type, setType] = useState<TypeTicket>(reprendre?.type ?? 'feature')
  const [projet, setProjet] = useState<Projet | null>(
    (reprendre && projets.find((p) => p.chemin === reprendre.projet)) ?? projets[0] ?? null,
  )
  // Le fichier entier. Titre et corps en sont extraits : l'agent écrit les deux.
  const [fichier, setFichier] = useState('')
  const [panne, setPanne] = useState<string | null>(null)
  const [vue, setVue] = useState<'lu' | 'brut'>('lu')
  // Incrémenté quand l'agent écrit — et seulement lui. C'est ce qui distingue
  // « ça vient d'arriver » de « je suis en train de taper ».
  const [versionAgent, setVersionAgent] = useState(0)
  const [ecrit, setEcrit] = useState(false)
  const [session, setSession] = useState(reprendre?.session ?? '')
  const [demarree, setDemarree] = useState(false)
  // Ce que l'atelier vient d'écrire, pour ne pas se réveiller sur son propre écho.
  const sien = useRef('')

  // Un identifiant, un dossier, un brouillon posé au gabarit — ou la reprise
  // d'un ticket commencé, dont la session tourne peut-être toujours.
  useEffect(() => {
    let vivant = true
    const ouvrir = async (quel: string): Promise<void> => {
      const { texte } = await window.atelier.ouvrirBrouillon(quel, type)
      if (!vivant) return
      sien.current = texte
      setFichier(texte)
      setId(quel)
      const tournent = await window.atelier.terminauxVivants()
      if (vivant && tournent.includes(quel)) setDemarree(true)
    }
    if (reprendre) void ouvrir(reprendre.id)
    else
      void window.atelier.idNeuf().then(async (neuf) => {
        if (!vivant) return
        await ouvrir(neuf)
        // Le ticket existe sur le tableau dès sa capture, pas à l'enregistrement.
        if (vivant && projet)
          void window.atelier.poserTicketLocal({
            id: neuf,
            projet: projet.chemin,
            slug: projet.slug,
            type,
            titre: '',
            etat: 'brouillon',
          })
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
      setVersionAgent((n) => n + 1)
      setEcrit(true)
      setTimeout(() => setEcrit(false), 1600)
    })
  }, [id])

  const demarrer = (): void => {
    if (!id || !projet) return
    setPanne(null)
    setDemarree(true)
    void poser('redaction')
  }

  const poser = (etat: EtatTicket): Promise<void> => {
    if (!id || !projet) return Promise.resolve()
    return window.atelier.poserTicketLocal({
      id,
      projet: projet.chemin,
      slug: projet.slug,
      type,
      titre: decoupe(fichier).titre,
      etat,
    })
  }

  const { titre, corps } = decoupe(fichier)

  const ecrire = (texte: string): void => {
    sien.current = texte
    setFichier(texte)
    if (id) window.atelier.ecrireBrouillon(id, texte)
  }

  // Terminer, c'est arrêter la session : le ticket est prêt.
  const terminer = (): void => {
    if (!id) return
    void poser('pret').then(() => {
      window.atelier.fermerTerminal(id)
      cree(id)
    })
  }

  // Quitter n'arrête rien. La session continue, le ticket reste en rédaction.
  const quitter = (): void => {
    void poser(demarree ? 'redaction' : 'brouillon').then(fermer)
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
                {demarree ? 'Laisser tourner' : 'Fermer'}
              </Button>
              <Button onClick={terminer} disabled={!id || !projet || titre.trim().length === 0}>
                Le ticket est prêt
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
                {session && ` · session ${session.slice(0, 8)}`}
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
            <div className={`flex h-full min-h-0 flex-col ${ecrit ? 'volet-ecrit' : ''}`}>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2.5">
                <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                  Le ticket — écrit par vous deux
                  {ecrit && (
                    <span className="flex items-center gap-1.5 text-primary">
                      <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                      il écrit
                    </span>
                  )}
                </span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={vue}
                  onValueChange={(v) => v && setVue(v as 'lu' | 'brut')}
                >
                  <ToggleGroupItem value="lu" className="px-3">
                    <Eye />
                  </ToggleGroupItem>
                  <ToggleGroupItem value="brut" className="px-3">
                    <Code2 />
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              {vue === 'lu' ? (
                <ScrollArea className="min-h-0 flex-1">
                  <div className="px-7 py-6">
                    {titre.trim() === '' && corps.trim() === '' ? (
                      <p className="text-sm text-muted-foreground">{m.amorce}</p>
                    ) : (
                      <Ticket texte={fichier} ecrire={ecrire} versionAgent={versionAgent} />
                    )}
                  </div>
                </ScrollArea>
              ) : (
                <Textarea
                  value={fichier}
                  onChange={(e) => ecrire(e.target.value)}
                  spellCheck={false}
                  className="min-h-0 flex-1 resize-none rounded-none border-0 font-mono text-[12px] leading-relaxed focus-visible:ring-0"
                />
              )}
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
                session={session || undefined}
                surSession={setSession}
              />
            )}
          </ResizablePanel>
        </ResizablePanelGroup>
      </DialogContent>
    </Dialog>
  )
}
