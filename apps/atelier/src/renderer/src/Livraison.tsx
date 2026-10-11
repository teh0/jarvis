import { useEffect, useState } from 'react'
import { Clock, GitMerge, Square, X } from 'lucide-react'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { RELEASE_TERMINAL_KEY, RELEASE_FOLDER_ID, type ReleaseRow } from '../../shared/livraison'
import { shortId } from '../../shared/format'
import { StateLabel, StateIcon, type StateName } from '@/components/langage/etat'
import { TicketTypeLabel } from '@/components/langage/type'
import { Ident, RelativeTime } from '@/components/langage/divers'
import { ProjectIcon } from '@/components/langage/projet'
import { Banner } from '@/components/langage/banniere'
import { Button } from '@/components/ui/button'
import Terminal from './Terminal'
import QuestionDialog from './QuestionDialog'

type ReleaseView = ReleaseRow & { name: string; tickets: string[]; alive: boolean }

/**
 * La vue d'une livraison, calquée sur celle d'un ticket (maquette validée,
 * branche `prototype/vue-livraison`) : l'en-tête et sa ligne de faits, la
 * bannière « t'attend » et ses cartes, les tickets qui partent à gauche, la
 * session à droite. Les étapes et les notes viendront (tickets 06 et 11).
 */
export default function Release({
  id,
  projects,
  tickets,
  onClose: fermer,
}: {
  id: number
  projects: Project[]
  tickets: TicketRow[]
  onClose: () => void
}): React.JSX.Element {
  const [l, setL] = useState<ReleaseView | null>(null)
  const [asks, setAsks] = useState<Ask[]>([])
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  const draftFolder = RELEASE_FOLDER_ID(id)

  // La livraison se relit comme la liste : une écriture en base ne fait pas
  // frémir un surveillant de dossier.
  useEffect(() => {
    const read = (): void => void window.atelier.release(id).then(setL)
    read()
    const t = setInterval(read, 1500)
    return () => clearInterval(t)
  }, [id])

  // Ses questions arrivent par son dossier, comme celles d'un ticket.
  useEffect(() => {
    void window.atelier.openDraft(draftFolder).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => {
      if (which === draftFolder) setAsks(d.asks)
    })
  }, [draftFolder])

  if (!l) return <div className="absolute inset-0 z-30 bg-surface-travail" />

  const project = projects.find((p) => p.path === l.project)
  const projectName = project?.name ?? l.project.split('/').pop() ?? ''
  const shipping = tickets.filter((t) => l.tickets.includes(t.id))
  const features = shipping.filter((t) => t.type === 'feature').length
  const bugs = shipping.length - features
  const openPrs = shipping.filter((t) => t.pr_state !== 'MERGED').length
  const pendingAsk = asks[0]
  const status: { state: StateName; label: string } =
    l.state === 'done'
      ? { state: 'fini', label: 'Faite' }
      : l.state === 'failed'
        ? { state: 'erreur', label: 'Échouée' }
        : pendingAsk
          ? { state: 't_attend', label: "T'attend" }
          : { state: 'actif', label: 'En cours' }

  /** Un tour complet part tout seul : l'agent attend, rien à confirmer (comme un ticket). */
  const send = (a: Ask, r: Record<number, string>): void => {
    const text = a.questions
      .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`)
      .join('\n\n')
    void window.atelier.replyAsk(draftFolder, a.qid, text)
    setAsks((x) => x.filter((y) => y.qid !== a.qid))
    setAnswers((m) => {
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
        <ProjectIcon project={l.project} name={projectName} size={16} />
        <span className="truncate text-page font-medium">{l.name}</span>
        <span className="flex-1" />
        {l.state === 'running' && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-ui"
            onClick={() => void window.atelier.stopRelease(id)}
          >
            <Square className="size-3" />
            Arrêter
          </Button>
        )}
      </div>
      {/* La ligne de faits : état, projet, ce qui part, depuis quand. */}
      <div className="flex h-8 shrink-0 items-center gap-3 border-b px-4 text-note text-muted-foreground">
        <StateLabel state={status.state} label={status.label} />
        <span>{projectName}</span>
        <span className="flex items-center gap-1 font-mono">
          <GitMerge className="size-3 text-trait" aria-hidden />
          main ← {openPrs} PR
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
          <RelativeTime date={l.created_at} className="inline" />
        </span>
      </div>

      {pendingAsk && (
        <Banner
          title="La livraison t'attend"
          detail={pendingAsk.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => setOpenAsk({ qid: pendingAsk.qid, i: 0 })}>
              Répondre
            </Button>
          }
        />
      )}
      {l.state !== 'running' && l.reason && (
        <div className="flex min-h-10 shrink-0 items-center gap-2.5 border-b px-4 py-2 text-ui">
          <StateIcon state={l.state === 'done' ? 'fini' : 'erreur'} muted={l.state === 'done'} />
          <span className="whitespace-pre-wrap text-muted-foreground">{l.reason}</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* À gauche, ce qui part. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-end bg-surface-panneau shadow-[inset_0_-1px_0_var(--border)]">
            <span className="flex h-9 items-center gap-1.5 border-r bg-surface-travail px-3.5 text-ui font-medium">
              Tickets
              <span className="font-mono text-note text-muted-foreground">{shipping.length}</span>
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {shipping.map((t) => (
              <div key={t.id} className="flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui">
                <span title={t.pr_state === 'MERGED' ? 'Fusionnée' : 'Ouverte'} className="flex">
                  <StateIcon state={t.pr_state === 'MERGED' || l.state === 'done' ? 'fini' : 'en_cours'} muted />
                </span>
                <Ident className="w-14">{shortId(projectName, t.number)}</Ident>
                <span className="flex w-[72px] shrink-0">
                  <TicketTypeLabel type={t.type} />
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
            <StateIcon state={l.alive ? (pendingAsk ? 't_attend' : 'actif') : 'arrete'} muted />
            <span className="text-ui font-medium">Session</span>
            {!l.alive && <span className="text-note text-muted-foreground">close</span>}
          </div>
          <div className="min-h-0 flex-1">
            {l.alive ? (
              <Terminal id={RELEASE_TERMINAL_KEY(id)} cwd={l.worktree} slug={projectName} type="feature" active session={l.session} />
            ) : (
              <p className="p-3 text-ui text-muted-foreground">La session est close.</p>
            )}
          </div>
        </div>
      </div>

      {openAsk &&
        (() => {
          const a = asks.find((x) => x.qid === openAsk.qid)
          const q = a?.questions[openAsk.i]
          if (!a || !q) return null
          return (
            <QuestionDialog
              key={`${a.qid}:${openAsk.i}`}
              q={q}
              position={openAsk.i + 1}
              total={a.questions.length}
              answer={answers[a.qid]?.[openAsk.i] ?? ''}
              onAnswer={(r) => {
                const soFar = { ...(answers[a.qid] ?? {}), [openAsk.i]: r }
                setAnswers((x) => ({ ...x, [a.qid]: soFar }))
                const next = a.questions.findIndex((_, i) => !soFar[i])
                if (next >= 0) setTimeout(() => setOpenAsk({ qid: a.qid, i: next }), 0)
                else {
                  setOpenAsk(null)
                  send(a, soFar)
                }
              }}
              onClose={() => setOpenAsk(null)}
            />
          )
        })()}
    </div>
  )
}
