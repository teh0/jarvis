import { useEffect, useState } from 'react'
import { Clock, GitMerge, Square, X } from 'lucide-react'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { CLE_LIVRAISON, DOSSIER_LIVRAISON, type LivraisonRow } from '../../shared/livraison'
import { identifiant } from '../../shared/format'
import { Etat, IconeEtat, type NomEtat } from '@/components/langage/etat'
import { TypeTicket } from '@/components/langage/type'
import { Ident, TempsRelatif } from '@/components/langage/divers'
import { IconeProjet } from '@/components/langage/projet'
import { Banniere } from '@/components/langage/banniere'
import { Button } from '@/components/ui/button'
import Terminal from './Terminal'
import QuestionDialog from './QuestionDialog'

type LaLivraison = LivraisonRow & { nom: string; tickets: string[]; vivante: boolean }

/**
 * La vue d'une livraison, calquée sur celle d'un ticket (maquette validée,
 * branche `prototype/vue-livraison`) : l'en-tête et sa ligne de faits, la
 * bannière « t'attend » et ses cartes, les tickets qui partent à gauche, la
 * session à droite. Les étapes et les notes viendront (tickets 06 et 11).
 */
export default function Livraison({
  id,
  projects,
  tickets,
  fermer,
}: {
  id: number
  projects: Project[]
  tickets: TicketRow[]
  fermer: () => void
}): React.JSX.Element {
  const [l, setL] = useState<LaLivraison | null>(null)
  const [asks, setAsks] = useState<Ask[]>([])
  const [ouverte, setOuverte] = useState<{ qid: string; i: number } | null>(null)
  const [reponses, setReponses] = useState<Record<string, Record<number, string>>>({})
  const dossier = DOSSIER_LIVRAISON(id)

  // La livraison se relit comme la liste : une écriture en base ne fait pas
  // frémir un surveillant de dossier.
  useEffect(() => {
    const lire = (): void => void window.atelier.livraison(id).then(setL)
    lire()
    const t = setInterval(lire, 1500)
    return () => clearInterval(t)
  }, [id])

  // Ses questions arrivent par son dossier, comme celles d'un ticket.
  useEffect(() => {
    void window.atelier.openDraft(dossier).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((quel, d) => {
      if (quel === dossier) setAsks(d.asks)
    })
  }, [dossier])

  if (!l) return <div className="absolute inset-0 z-30 bg-surface-travail" />

  const projet = projects.find((p) => p.path === l.project)
  const nomProjet = projet?.name ?? l.project.split('/').pop() ?? ''
  const partent = tickets.filter((t) => l.tickets.includes(t.id))
  const features = partent.filter((t) => t.type === 'feature').length
  const bugs = partent.length - features
  const ouvertes = partent.filter((t) => t.pr_state !== 'MERGED').length
  const tour = asks[0]
  const etat: { etat: NomEtat; mot: string } =
    l.state === 'done'
      ? { etat: 'fini', mot: 'Faite' }
      : l.state === 'failed'
        ? { etat: 'erreur', mot: 'Échouée' }
        : tour
          ? { etat: 't_attend', mot: "T'attend" }
          : { etat: 'actif', mot: 'En cours' }

  /** Un tour complet part tout seul : l'agent attend, rien à confirmer (comme un ticket). */
  const envoyer = (a: Ask, r: Record<number, string>): void => {
    const texte = a.questions
      .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`)
      .join('\n\n')
    void window.atelier.replyAsk(dossier, a.qid, texte)
    setAsks((x) => x.filter((y) => y.qid !== a.qid))
    setReponses((m) => {
      const n = { ...m }
      delete n[a.qid]
      return n
    })
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      {/* L'en-tête de page d'objet : fermer, projet, nom, l'action du moment. */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={fermer} aria-label="Fermer">
          <X className="size-4" />
        </Button>
        <IconeProjet projet={l.project} nom={nomProjet} taille={16} />
        <span className="truncate text-page font-medium">{l.nom}</span>
        <span className="flex-1" />
        {l.state === 'running' && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-ui"
            onClick={() => void window.atelier.arreterLivraison(id)}
          >
            <Square className="size-3" />
            Arrêter
          </Button>
        )}
      </div>
      {/* La ligne de faits : état, projet, ce qui part, depuis quand. */}
      <div className="flex h-8 shrink-0 items-center gap-3 border-b px-4 text-note text-muted-foreground">
        <Etat etat={etat.etat} libelle={etat.mot} />
        <span>{nomProjet}</span>
        <span className="flex items-center gap-1 font-mono">
          <GitMerge className="size-3 text-trait" aria-hidden />
          main ← {ouvertes} PR
        </span>
        <span>
          {[features && `${features} feature${features > 1 ? 's' : ''}`, bugs && `${bugs} bug${bugs > 1 ? 's' : ''}`]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {l.version && (
          <>
            <span className="h-3.5 w-px bg-border" />
            <span className="font-mono text-foreground">{l.version}</span>
          </>
        )}
        <span className="flex items-center gap-1">
          <Clock className="size-3 text-trait" aria-hidden />
          <TempsRelatif date={l.created_at} className="inline" />
        </span>
      </div>

      {tour && (
        <Banniere
          titre="La livraison t'attend"
          detail={tour.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => setOuverte({ qid: tour.qid, i: 0 })}>
              Répondre
            </Button>
          }
        />
      )}
      {l.state !== 'running' && l.reason && (
        <div className="flex min-h-10 shrink-0 items-center gap-2.5 border-b px-4 py-2 text-ui">
          <IconeEtat etat={l.state === 'done' ? 'fini' : 'erreur'} neutre={l.state === 'done'} />
          <span className="whitespace-pre-wrap text-muted-foreground">{l.reason}</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* À gauche, ce qui part. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-end bg-surface-panneau shadow-[inset_0_-1px_0_var(--border)]">
            <span className="flex h-9 items-center gap-1.5 border-r bg-surface-travail px-3.5 text-ui font-medium">
              Tickets
              <span className="font-mono text-note text-muted-foreground">{partent.length}</span>
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {partent.map((t) => (
              <div key={t.id} className="flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui">
                <span title={t.pr_state === 'MERGED' ? 'Fusionnée' : 'Ouverte'} className="flex">
                  <IconeEtat etat={t.pr_state === 'MERGED' || l.state === 'done' ? 'fini' : 'en_cours'} neutre />
                </span>
                <Ident className="w-14">{identifiant(nomProjet, t.number)}</Ident>
                <span className="flex w-[72px] shrink-0">
                  <TypeTicket type={t.type} />
                </span>
                <span className="min-w-0 flex-1 truncate">{t.title.trim() || 'Sans titre'}</span>
                {t.pr_url ? (
                  <a
                    href={t.pr_url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-14 text-right font-mono text-note text-muted-foreground hover:text-foreground"
                  >
                    #{t.pr}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* À droite, la session : le vrai terminal de l'agent. */}
        <div className="flex w-[520px] shrink-0 flex-col border-l bg-surface-panneau">
          <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
            <IconeEtat etat={l.vivante ? (tour ? 't_attend' : 'actif') : 'arrete'} neutre />
            <span className="text-ui font-medium">Session</span>
            {!l.vivante && <span className="text-note text-muted-foreground">close</span>}
          </div>
          <div className="min-h-0 flex-1">
            {l.vivante ? (
              <Terminal id={CLE_LIVRAISON(id)} cwd={l.worktree} slug={nomProjet} type="feature" active session={l.session} />
            ) : (
              <p className="p-3 text-ui text-muted-foreground">La session est close.</p>
            )}
          </div>
        </div>
      </div>

      {ouverte &&
        (() => {
          const a = asks.find((x) => x.qid === ouverte.qid)
          const q = a?.questions[ouverte.i]
          if (!a || !q) return null
          return (
            <QuestionDialog
              key={`${a.qid}:${ouverte.i}`}
              q={q}
              rang={ouverte.i + 1}
              total={a.questions.length}
              reponse={reponses[a.qid]?.[ouverte.i] ?? ''}
              onReponse={(r) => {
                const deja = { ...(reponses[a.qid] ?? {}), [ouverte.i]: r }
                setReponses((x) => ({ ...x, [a.qid]: deja }))
                const suivante = a.questions.findIndex((_, i) => !deja[i])
                if (suivante >= 0) setTimeout(() => setOuverte({ qid: a.qid, i: suivante }), 0)
                else {
                  setOuverte(null)
                  envoyer(a, deja)
                }
              }}
              onClose={() => setOuverte(null)}
            />
          )
        })()}
    </div>
  )
}
