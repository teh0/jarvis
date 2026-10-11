import { useEffect, useState } from 'react'
import { GitBranch, Loader2, MoveLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Raccourci } from '@/components/langage/divers'
import { IconeEtat } from '@/components/langage/etat'
import { surValider } from '@/components/langage/dialogue'
import { retrocompatDe } from '../../shared/pr'

type ApercuPR = Awaited<ReturnType<Window['atelier']['apercuPR']>>
type ResultatPR = Awaited<ReturnType<Window['atelier']['ouvrirPR']>>

/**
 * « Valider et ouvrir la PR » (décision 015). L'aperçu du titre et du corps,
 * modifiables, la branche et la base, puis la leçon facultative pour le
 * CLAUDE.md du projet (décision 013), décochée par défaut.
 *
 * Rien ne part tant qu'on n'a pas validé. Une erreur reste dans la boîte, en
 * clair, et on peut corriger puis recommencer.
 */
export default function DialoguePR({
  ticket,
  ouverte,
  fermer,
  ouverteLe,
}: {
  ticket: string
  ouverte: boolean
  fermer: () => void
  /** appelé une fois la PR ouverte (ou retrouvée) */
  ouverteLe: (r: Extract<ResultatPR, { ok: true }>) => void
}): React.JSX.Element {
  const [apercu, setApercu] = useState<ApercuPR | null>(null)
  const [titre, setTitre] = useState('')
  const [corps, setCorps] = useState('')
  const [lecon, setLecon] = useState('')
  const [garderLecon, setGarderLecon] = useState(false)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    if (!ouverte) return
    setApercu(null)
    setErreur('')
    setGarderLecon(false)
    void window.atelier.apercuPR(ticket).then((a) => {
      setApercu(a)
      if (a.ok) {
        setTitre(a.titre)
        setCorps(a.corps)
        setLecon(a.lecon ?? '')
      }
    })
  }, [ouverte, ticket])

  // Une PR dit ce qu'elle casserait chez ceux qui ont déjà le produit : sans ça, elle ne part pas.
  const sansRetrocompat = !!apercu?.ok && retrocompatDe(corps) === ''
  const pret = !!apercu?.ok && titre.trim() !== '' && !sansRetrocompat && !envoi
  const valider = (): void => {
    if (!pret) return
    setEnvoi(true)
    setErreur('')
    void window.atelier
      .ouvrirPR(ticket, { titre, corps, lecon: garderLecon && lecon.trim() ? lecon.trim() : null })
      .then((r) => {
        if (r.ok) ouverteLe(r)
        else {
          setErreur(r.erreur)
          // La leçon est déjà committée : la recommencer ferait un doublon.
          if (r.lecon) setGarderLecon(false)
        }
      })
      .finally(() => setEnvoi(false))
  }

  return (
    <Dialog open={ouverte} onOpenChange={(o) => !o && !envoi && fermer()}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[680px]" onKeyDown={surValider(valider, pret)}>
        <DialogHeader>
          <DialogTitle>Valider et ouvrir la PR</DialogTitle>
          {apercu?.ok ? (
            <DialogDescription className="flex items-center gap-1.5 font-mono text-note">
              {/* Dans l'ordre de GitHub : la base reçoit la branche. */}
              <GitBranch className="size-3 text-trait" aria-hidden />
              {apercu.base}
              <MoveLeft className="size-3 text-trait" aria-label="reçoit" />
              {apercu.branche}
              <span className="font-sans text-muted-foreground">
                · {apercu.commits} commit{apercu.commits > 1 ? 's' : ''}
              </span>
            </DialogDescription>
          ) : (
            <DialogDescription className="text-note">
              {apercu && !apercu.ok ? apercu.raison : 'Lecture du ticket…'}
            </DialogDescription>
          )}
        </DialogHeader>

        {apercu?.ok && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <label className="flex flex-col gap-1">
              <span className="text-note text-muted-foreground">Titre</span>
              <Input value={titre} onChange={(e) => setTitre(e.target.value)} className="h-8 font-mono text-ui" />
            </label>
            <label className="flex min-h-0 flex-col gap-1">
              <span className="text-note text-muted-foreground">Corps</span>
              <Textarea
                value={corps}
                onChange={(e) => setCorps(e.target.value)}
                className="h-[300px] resize-none font-mono text-note leading-[18px]"
              />
            </label>
            {sansRetrocompat && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <IconeEtat etat="t_attend" neutre />
                La section « Rétrocompatibilité » est vide : écris « rien ne casse », ou ce qui casserait
                pour une version déjà installée.
              </p>
            )}
            {apercu.nonCommites > 0 && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <IconeEtat etat="en_attente" />
                {apercu.nonCommites} fichier{apercu.nonCommites > 1 ? 's' : ''} non commité
                {apercu.nonCommites > 1 ? 's' : ''} dans le dossier de travail : ils ne partent pas.
              </p>
            )}

            {/* La leçon : une ligne pour le CLAUDE.md du projet, que l'IA
                propose et que tu acceptes ou non. Décochée par défaut : la
                plupart des tickets n'apprennent rien de durable. */}
            <section className="flex flex-col gap-1.5 border-t pt-3">
              <span className="text-ui font-medium">Leçon pour le projet</span>
              <Input
                value={lecon}
                onChange={(e) => {
                  setLecon(e.target.value)
                  if (e.target.value.trim() === '') setGarderLecon(false)
                }}
                placeholder="Aucune leçon proposée"
                className="h-8 text-ui"
              />
              <label className="flex items-center gap-2 text-ui">
                <Checkbox
                  checked={garderLecon}
                  disabled={lecon.trim() === ''}
                  onCheckedChange={(v) => setGarderLecon(v === true)}
                />
                Ajouter au CLAUDE.md du projet
                <span className="text-note text-muted-foreground">un commit docs: avant de pousser</span>
              </label>
            </section>
          </div>
        )}

        {erreur && (
          <p className="flex items-start gap-2 text-ui text-etat-danger-texte">
            <IconeEtat etat="erreur" className="mt-[3px]" />
            {erreur}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={fermer} disabled={envoi}>
            Annuler
            <Raccourci touches="Esc" className="text-muted-foreground" />
          </Button>
          <Button size="sm" className="h-7 text-ui" onClick={valider} disabled={!pret}>
            {envoi ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Envoi…
              </>
            ) : (
              <>
                Ouvrir la PR
                <Raccourci touches="⌘↵" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
