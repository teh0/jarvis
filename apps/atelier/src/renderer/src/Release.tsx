import { useEffect, useState } from 'react'
import { Clock, GitMerge, RotateCcw, Square, X } from 'lucide-react'
import type { Ask, TicketRow } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { RELEASE_TERMINAL_KEY, RELEASE_FOLDER_ID, type ReleaseRow } from '../../shared/release'
import { shortId } from '../../shared/format'
import { t } from '../../shared/i18n'
import { StateLabel, StateIcon, type StateName } from '@/components/design/state'
import { TicketTypeLabel } from '@/components/design/type'
import { Ident, RelativeTime } from '@/components/design/misc'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Banner } from '@/components/design/banner'
import { Button } from '@/components/ui/button'
import { RowGroup, EmptyRow, SettingsSection } from '@/components/design/settings'
import { ChevronRight } from 'lucide-react'
import Terminal from './Terminal'
import QuestionDialog from './QuestionDialog'

type ReleaseView = ReleaseRow & { name: string; tickets: string[]; alive: boolean }

/**
 * A release's view, modeled on a ticket's (approved design, branch
 * `prototype/vue-livraison`): the header and its facts line, the "t'attend"
 * banner and its cards, the shipping tickets on the left, the session on the
 * right. Stages and notes will come (tickets 06 and 11).
 */
export default function Release({
  id,
  projects,
  tickets,
  onClose,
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
  // Coming back to a finished release: its session resumed, with all it said and did.
  const [resuming, setResuming] = useState(false)
  const [resumeError, setResumeError] = useState('')
  const resume = (): void => {
    setResuming(true)
    setResumeError('')
    void window.atelier.resumeRelease(id).then((r) => {
      setResuming(false)
      if (!r.ok) setResumeError(r.reason)
    })
  }

  // The release is re-read like the list: a database write doesn't stir a
  // folder watcher.
  useEffect(() => {
    const read = (): void => void window.atelier.release(id).then(setL)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [id])

  // Its questions arrive through its folder, like a ticket's.
  useEffect(() => {
    void window.atelier.openDraft(draftFolder).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => {
      if (which === draftFolder) setAsks(d.asks)
    })
  }, [draftFolder])

  if (!l) return <div className="absolute inset-0 z-30 bg-surface-travail" />

  const project = projects.find((p) => p.path === l.project)
  const projectName = project?.name ?? l.project.split('/').pop() ?? ''
  const shipping = tickets.filter((ticket) => l.tickets.includes(ticket.id))
  const features = shipping.filter((ticket) => ticket.type === 'feature').length
  const bugs = shipping.length - features
  const openPrs = shipping.filter((ticket) => ticket.pr_state !== 'MERGED').length
  const pendingAsk = asks[0]
  const status: { state: StateName; label: string } =
    l.state === 'done'
      ? { state: 'done', label: t('releaseView.done') }
      : l.state === 'failed'
        ? { state: 'error', label: t('releaseView.failed') }
        : pendingAsk
          ? { state: 'waitingOnYou', label: t('tickets.waitingOnYou') }
          : { state: 'active', label: t('releaseView.running') }

  /** A complete round goes out on its own: the agent is waiting, nothing to confirm (like a ticket). */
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
      {/* The object page header: close, project, name, the current action. */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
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
            {t('releaseView.stop')}
          </Button>
        )}
      </div>
      {/* The facts line: state, project, what's shipping, since when. */}
      <div className="flex h-8 shrink-0 items-center gap-3 border-b px-4 text-note text-muted-foreground">
        <StateLabel state={status.state} label={status.label} />
        <span>{projectName}</span>
        <span className="flex items-center gap-1 font-mono">
          <GitMerge className="size-3 text-trait" aria-hidden />
          {t('releaseView.openPrs', { prs: openPrs })}
        </span>
        <span>
          {[features && t('releaseView.features', { count: features }), bugs && t('releaseView.bugs', { count: bugs })]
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
          title={t('releaseView.waitingBanner')}
          detail={pendingAsk.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => setOpenAsk({ qid: pendingAsk.qid, i: 0 })}>
              {t('releaseView.answer')}
            </Button>
          }
        />
      )}
      {l.state !== 'running' && l.reason && (
        <div className="flex min-h-10 shrink-0 items-center gap-2.5 border-b px-4 py-2 text-ui">
          <StateIcon state={l.state === 'done' ? 'done' : 'error'} muted={l.state === 'done'} />
          <span className="whitespace-pre-wrap text-muted-foreground">{l.reason}</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* On the left, what's shipping. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-end bg-surface-panneau shadow-[inset_0_-1px_0_var(--border)]">
            <span className="flex h-9 items-center gap-1.5 border-r bg-surface-travail px-3.5 text-ui font-medium">
              {t('tickets.title')}
              <span className="font-mono text-note text-muted-foreground">{shipping.length}</span>
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {shipping.map((ticket) => (
              <div key={ticket.id} className="flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui">
                <span title={ticket.pr_state === 'MERGED' ? t('releaseView.merged') : t('releaseView.opened')} className="flex">
                  <StateIcon state={ticket.pr_state === 'MERGED' || l.state === 'done' ? 'done' : 'inProgress'} muted />
                </span>
                <Ident className="w-14">{shortId(projectName, ticket.number)}</Ident>
                <span className="flex w-[72px] shrink-0">
                  <TicketTypeLabel type={ticket.type} />
                </span>
                <span className="min-w-0 flex-1 truncate">{ticket.title.trim() || t('tickets.untitled')}</span>
                {ticket.pr_url ? (
                  <a
                    href={ticket.pr_url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-14 text-right font-mono text-note text-muted-foreground hover:text-foreground"
                  >
                    #{ticket.pr}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* On the right, the session: the agent's real terminal. */}
        <div className="flex w-[520px] shrink-0 flex-col border-l bg-surface-panneau">
          <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
            <StateIcon state={l.alive ? (pendingAsk ? 'waitingOnYou' : 'active') : 'stopped'} muted />
            <span className="text-ui font-medium">{t('releaseView.session')}</span>
            {!l.alive && <span className="text-note text-muted-foreground">{t('releaseView.closed')}</span>}
          </div>
          <div className="min-h-0 flex-1">
            {l.alive ? (
              <Terminal id={RELEASE_TERMINAL_KEY(id)} cwd={l.worktree} slug={projectName} type="feature" active session={l.session} />
            ) : (
              <div className="flex flex-col items-start gap-2 p-3">
                <p className="text-ui text-muted-foreground">{t('releaseView.sessionClosed')}</p>
                {l.session && (
                  <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" disabled={resuming} onClick={resume}>
                    <RotateCcw className="size-3.5" />
                    {t('releaseView.resume')}
                  </Button>
                )}
                {resumeError && <p className="text-note text-etat-danger-texte">{resumeError}</p>}
              </div>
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

/**
 * The Livraisons page, in the rail: every release, the latest first — the running ones and the
 * finished ones, to come back to one (a build that failed after it ended). A row opens the
 * release's view, where its session resumes. Releases start from the Tickets page, « À livrer ».
 */
export function Releases({ projects }: { projects: Project[] }): React.JSX.Element {
  const [list, setList] = useState<ReleaseView[] | null>(null)
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const [open, setOpen] = useState<number | null>(null)
  useEffect(() => {
    if (typeof window.atelier.releases !== 'function') return setList([])
    const read = (): void => void window.atelier.releases().then(setList)
    read()
    void window.atelier.localTickets().then(setTickets)
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [])
  const projectOf = (l: ReleaseView): Project | undefined => projects.find((p) => p.path === l.project)
  const identsOf = (l: ReleaseView): string =>
    l.tickets
      .map((id) => tickets.find((x) => x.id === id))
      .filter((x): x is TicketRow => !!x && x.number != null)
      .map((x) => shortId(projectOf(l)?.name ?? '', x.number))
      .join(' · ')
  return (
    <SettingsSection title={t('releaseView.history')}>
      <p className="mb-2 text-note text-muted-foreground">{t('releaseView.historyHint')}</p>
      <RowGroup>
        {list !== null && list.length === 0 && <EmptyRow>{t('releaseView.noHistory')}</EmptyRow>}
        {(list ?? []).map((l) => {
          const p = projectOf(l)
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setOpen(l.id)}
              className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent/50"
            >
              <StateLabel
                state={l.state === 'done' ? 'done' : l.state === 'failed' ? 'error' : 'active'}
                label={l.state === 'done' ? t('releaseView.done') : l.state === 'failed' ? t('releaseView.failed') : t('releaseView.running')}
              />
              {p && <ProjectIcon project={p.path} name={p.name} size={14} />}
              <span className="shrink-0 text-ui">{l.name}</span>
              <span className="shrink-0 font-mono text-note text-muted-foreground">{identsOf(l)}</span>
              <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{l.reason.split('\n')[0]}</span>
              {l.ended_at && <RelativeTime date={l.ended_at} />}
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          )
        })}
      </RowGroup>
      {open !== null && <Release id={open} projects={projects} tickets={tickets} onClose={() => setOpen(null)} />}
    </SettingsSection>
  )
}
