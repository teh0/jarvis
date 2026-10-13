import { useEffect, useState } from 'react'
import { MessagesSquare, Square, X } from 'lucide-react'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { StateLabel, StateIcon } from '@/components/design/state'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Banner } from '@/components/design/banner'
import { Button } from '@/components/ui/button'
import Terminal from './Terminal'
import QuestionDialog from './QuestionDialog'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string }

/**
 * A project's own session, laid out like a release's view: the object header,
 * the facts line, the "t'attend" banner, then the session.
 * - the free DISCUSSION (« Le skill to-ticket ») reads the code and writes
 *   nothing in the repo; « transforme ça en ticket (et lance-le) » puts a
 *   ticket on the board;
 * - the SETUP writes the foundation with you (`setup` skill), in its own
 *   worktree on `jarvis/setup`.
 */
export default function ProjectSession({
  project,
  kind,
  onClose,
}: {
  project: Project
  kind: 'discussion' | 'setup'
  onClose: () => void
}): React.JSX.Element {
  const [d, setD] = useState<SessionState | null>(null)
  // Its words: the discussion's, or the setup session's (`setup` is the tunnel's).
  const words = kind === 'setup' ? 'setupSession' : 'discussion'
  const [asks, setAsks] = useState<Ask[]>([])
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  const [failure, setFailure] = useState('')

  // Opening the view opens the discussion, or reattaches to the running one.
  useEffect(() => {
    void window.atelier.startProjectSession(project.path, kind).then((r) => {
      if (!r.ok) setFailure(r.reason)
    })
  }, [project.path, kind])

  useEffect(() => {
    const read = (): void => void window.atelier.projectSession(project.path, kind).then(setD)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project.path, kind])

  // Its questions arrive through its folder, like a release's.
  const folder = d?.folder ?? ''
  useEffect(() => {
    if (!folder) return
    void window.atelier.openDraft(folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === folder) setAsks(x.asks)
    })
  }, [folder])

  const pendingAsk = asks[0]
  const send = (a: Ask, r: Record<number, string>): void => {
    const text = a.questions
      .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`)
      .join('\n\n')
    void window.atelier.replyAsk(folder, a.qid, text)
    setAsks((x) => x.filter((y) => y.qid !== a.qid))
  }

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <ProjectIcon project={project.path} name={project.name} size={16} />
        <span className="truncate text-page font-medium">
          {t(`${words}.title`)} · {project.name}
        </span>
        <span className="flex-1" />
        {d?.alive ? (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.stopProjectSession(project.path, kind)}>
            <Square className="size-3" />
            {t('discussion.stop')}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-ui"
            onClick={() => void window.atelier.startProjectSession(project.path, kind)}
          >
            <MessagesSquare className="size-3.5" />
            {t(`${words}.restart`)}
          </Button>
        )}
      </div>
      <div className="flex h-8 shrink-0 items-center gap-3 border-b px-4 text-note text-muted-foreground">
        <StateLabel
          state={pendingAsk ? 'waitingOnYou' : d?.alive ? 'active' : 'stopped'}
          label={pendingAsk ? t('tickets.waitingOnYou') : d?.alive ? t('discussion.running') : t('discussion.closed')}
        />
        <span className="truncate">{t(`${words}.facts`)}</span>
      </div>
      {pendingAsk && (
        <Banner
          title={t('discussion.waitingBanner')}
          detail={pendingAsk.questions[0]?.question}
          action={
            <Button size="sm" className="h-7 text-ui" onClick={() => setOpenAsk({ qid: pendingAsk.qid, i: 0 })}>
              {t('discussion.answer')}
            </Button>
          }
        />
      )}
      {failure && (
        <div className="flex min-h-10 shrink-0 items-center gap-2.5 border-b px-4 py-2 text-ui">
          <StateIcon state="error" />
          <span className="text-muted-foreground">{failure}</span>
        </div>
      )}
      <div className="min-h-0 flex-1 bg-surface-panneau">
        {d?.alive ? (
          <Terminal id={d.key} cwd={d.cwd} slug={project.name} type="feature" active session={d.session} />
        ) : (
          <p className="p-4 text-ui text-muted-foreground">{t('discussion.closed')}</p>
        )}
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
