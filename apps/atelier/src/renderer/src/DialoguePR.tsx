import { useEffect, useState } from 'react'
import { GitBranch, Loader2, MoveLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Shortcut } from '@/components/langage/divers'
import { StateIcon } from '@/components/langage/etat'
import { submitOnCmdEnter } from '@/components/langage/dialogue'
import { backwardCompatOf } from '../../shared/pr'

type PrPreview = Awaited<ReturnType<Window['atelier']['prPreview']>>
type PrResult = Awaited<ReturnType<Window['atelier']['openPr']>>

/**
 * « Valider et ouvrir la PR » (décision 015). L'aperçu du titre et du corps,
 * modifiables, la branche et la base, puis la leçon facultative pour le
 * CLAUDE.md du projet (décision 013), décochée par défaut.
 *
 * Rien ne part tant qu'on n'a pas validé. Une erreur reste dans la boîte, en
 * clair, et on peut corriger puis recommencer.
 */
export default function PrDialog({
  ticket,
  open: open,
  fermer,
  onOpened: onOpened,
}: {
  ticket: string
  open: boolean
  fermer: () => void
  /** appelé une fois la PR ouverte (ou retrouvée) */
  onOpened: (r: Extract<PrResult, { ok: true }>) => void
}): React.JSX.Element {
  const [preview, setPreview] = useState<PrPreview | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [lesson, setLesson] = useState('')
  const [keepLesson, setKeepLesson] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setPreview(null)
    setError('')
    setKeepLesson(false)
    void window.atelier.prPreview(ticket).then((a) => {
      setPreview(a)
      if (a.ok) {
        setTitle(a.title)
        setBody(a.body)
        setLesson(a.lesson ?? '')
      }
    })
  }, [open, ticket])

  // Une PR dit ce qu'elle casserait chez ceux qui ont déjà le produit : sans ça, elle ne part pas.
  const missingBackwardCompat = !!preview?.ok && backwardCompatOf(body) === ''
  const ready = !!preview?.ok && title.trim() !== '' && !missingBackwardCompat && !sending
  const submit = (): void => {
    if (!ready) return
    setSending(true)
    setError('')
    void window.atelier
      .openPr(ticket, { title: title, body: body, lesson: keepLesson && lesson.trim() ? lesson.trim() : null })
      .then((r) => {
        if (r.ok) onOpened(r)
        else {
          setError(r.error)
          // La leçon est déjà committée : la recommencer ferait un doublon.
          if (r.lesson) setKeepLesson(false)
        }
      })
      .finally(() => setSending(false))
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !sending && fermer()}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[680px]" onKeyDown={submitOnCmdEnter(submit, ready)}>
        <DialogHeader>
          <DialogTitle>Valider et ouvrir la PR</DialogTitle>
          {preview?.ok ? (
            <DialogDescription className="flex items-center gap-1.5 font-mono text-note">
              {/* Dans l'ordre de GitHub : la base reçoit la branche. */}
              <GitBranch className="size-3 text-trait" aria-hidden />
              {preview.base}
              <MoveLeft className="size-3 text-trait" aria-label="reçoit" />
              {preview.branch}
              <span className="font-sans text-muted-foreground">
                · {preview.commits} commit{preview.commits > 1 ? 's' : ''}
              </span>
            </DialogDescription>
          ) : (
            <DialogDescription className="text-note">
              {preview && !preview.ok ? preview.reason : 'Lecture du ticket…'}
            </DialogDescription>
          )}
        </DialogHeader>

        {preview?.ok && (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <label className="flex flex-col gap-1">
              <span className="text-note text-muted-foreground">Titre</span>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-8 font-mono text-ui" />
            </label>
            <label className="flex min-h-0 flex-col gap-1">
              <span className="text-note text-muted-foreground">Corps</span>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="h-[300px] resize-none font-mono text-note leading-[18px]"
              />
            </label>
            {missingBackwardCompat && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <StateIcon state="t_attend" muted />
                La section « Rétrocompatibilité » est vide : écris « rien ne casse », ou ce qui casserait
                pour une version déjà installée.
              </p>
            )}
            {preview.uncommitted > 0 && (
              <p className="flex items-center gap-2 text-note text-muted-foreground">
                <StateIcon state="en_attente" />
                {preview.uncommitted} fichier{preview.uncommitted > 1 ? 's' : ''} non commité
                {preview.uncommitted > 1 ? 's' : ''} dans le dossier de travail : ils ne partent pas.
              </p>
            )}

            {/* La leçon : une ligne pour le CLAUDE.md du projet, que l'IA
                propose et que tu acceptes ou non. Décochée par défaut : la
                plupart des tickets n'apprennent rien de durable. */}
            <section className="flex flex-col gap-1.5 border-t pt-3">
              <span className="text-ui font-medium">Leçon pour le projet</span>
              <Input
                value={lesson}
                onChange={(e) => {
                  setLesson(e.target.value)
                  if (e.target.value.trim() === '') setKeepLesson(false)
                }}
                placeholder="Aucune leçon proposée"
                className="h-8 text-ui"
              />
              <label className="flex items-center gap-2 text-ui">
                <Checkbox
                  checked={keepLesson}
                  disabled={lesson.trim() === ''}
                  onCheckedChange={(v) => setKeepLesson(v === true)}
                />
                Ajouter au CLAUDE.md du projet
                <span className="text-note text-muted-foreground">un commit docs: avant de pousser</span>
              </label>
            </section>
          </div>
        )}

        {error && (
          <p className="flex items-start gap-2 text-ui text-etat-danger-texte">
            <StateIcon state="erreur" className="mt-[3px]" />
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={fermer} disabled={sending}>
            Annuler
            <Shortcut keys="Esc" className="text-muted-foreground" />
          </Button>
          <Button size="sm" className="h-7 text-ui" onClick={submit} disabled={!ready}>
            {sending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Envoi…
              </>
            ) : (
              <>
                Ouvrir la PR
                <Shortcut keys="⌘↵" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
