import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import { MessageSquare, PenLine, Plus, Terminal as TerminalIcon } from '@/components/design/icons'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Banner } from '@/components/design/banner'
import { StateIcon } from '@/components/design/state'
import Terminal from './Terminal'
import ChatThread from './ChatThread'
import { ToolButtons, ToolPortal, useToolChanges, useTools, useToolViews } from './Tools'
import { useShadeOn } from './Shade'
import QuestionDialog from './QuestionDialog'
import { LiveEdits, LiveTerminal, useTrail } from './LiveTrail'
import { useNow } from './useSessionThread'

type SessionState = { key: string; folder: string; session: string; alive: boolean; cwd: string; mode: 'chat' | 'terminal' }

/** What the page shows: a project's current discussion, a past one, or a fresh one. `n` makes a repeat count. */
export type DiscussionTarget = { project: string; session: string | null; fresh: boolean; n: number }

/**
 * The first page (« Lancer une discussion »): a project's Claude Code terminal,
 * under the object header the other pages use. The history lives in the rail
 * (Discussions.tsx). The discussion session reads the code, turns an idea into
 * a ticket when asked, opens the setup when the foundation is the subject.
 */
/**
 * The « nouvelle discussion » already started, by its request's number: coming back to the page
 * mounts the screen again with the same request, which must resume the discussion, not start
 * another (Theo, 2026-10-15: « quand je change de page, ça coupe la conv »).
 */
let freshStarted = -1

export default function Chat({
  projects,
  target,
  onNew,
  onSession,
}: {
  projects: Project[]
  target: DiscussionTarget | null
  onNew: (path: string) => void
  /** the session on screen, for the rail */
  onSession: (session: string | null) => void
}): React.JSX.Element {
  const project = projects.find((p) => p.path === target?.project) ?? projects[0] ?? null
  const [d, setD] = useState<SessionState | null>(null)
  const [failure, setFailure] = useState('')
  const [title, setTitle] = useState('')

  useEffect(() => {
    setD(null)
    setFailure('')
    if (!project) return
    const done = (r: { ok: boolean; reason: string }): void => {
      if (!r.ok) setFailure(r.reason)
    }
    const path = project.path
    if (target?.fresh && target.n !== freshStarted) {
      freshStarted = target.n
      void window.atelier.newDiscussion(path).then(() => window.atelier.startProjectSession(path, 'discussion').then(done))
    }
    else if (target?.session) void window.atelier.openDiscussion(path, target.session).then(done)
    else void window.atelier.startProjectSession(path, 'discussion').then(done)
    const read = (): void => void window.atelier.projectSession(path, 'discussion').then(setD)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project?.path, target?.n])

  useEffect(() => onSession(d?.session || null), [d?.session])
  // Its title, Claude Code's own, once it has one.
  useEffect(() => {
    if (!d?.session || typeof window.atelier.discussions !== 'function') return setTitle('')
    const read = (): void => void window.atelier.discussions().then((l) => setTitle(l.find((x) => x.session === d.session)?.title ?? ''))
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [d?.session])

  // Beside the conversation, in the tool area (Tools.tsx): what it changed in the project's folder;
  // the links it gives open in Jarvis's browser there.
  const tools = useTools()
  // The scene's terrain is the frame's: the page is see-through over it.
  const shaded = useShadeOn()
  const openInside = (u: string): void => tools.openUrl(u)
  const cwd = d?.cwd ?? ''
  // What I do, as blocks of the tool area (Theo, 2026-10-20: « des blocs que l'on peut afficher ou
  // masquer »): the code as I write it and my terminal, both shown the first time.
  useToolViews('discussion', [
    { id: 'code', name: t('toolArea.code'), Icon: PenLine },
    { id: 'terminal', name: t('toolArea.terminal'), Icon: TerminalIcon },
  ])
  // Each project's discussions are a screen of their own: the first time on each, both shown.
  useEffect(() => tools.revealFirst(['code', 'terminal']), [tools.scope])
  // Modifs, the project's tool, reads the discussion's folder while it's in front.
  useToolChanges(cwd ? { cwd } : null)

  // Its questions arrive through its folder, as cards.
  const [asks, setAsks] = useState<Ask[]>([])
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  const folder = d?.folder ?? ''
  useEffect(() => {
    if (!folder) return
    void window.atelier.openDraft(folder).then((x) => setAsks(x.asks))
    return window.atelier.onDraftChange((which, x) => {
      if (which === folder) setAsks(x.asks)
    })
  }, [folder])
  const pendingAsk = asks[0]
  const reply = (a: Ask, r: Record<number, string>): void => {
    const text = a.questions.map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`).join('\n\n')
    void window.atelier.replyAsk(folder, a.qid, text)
    setAsks((x) => x.filter((y) => y.qid !== a.qid))
  }

  const conversation = (
    <div className={cn('h-full min-h-0', !shaded && 'bg-surface-panneau')}>
      {d?.alive && d.mode === 'chat' ? (
        <ChatThread
          key={`${d.key}:${d.session}`}
          chatKey={d.key}
          project={project?.path ?? ''}
          cwd={d.cwd}
          folder={d.folder}
          ask={pendingAsk ?? null}
          onOpenInside={openInside}
          scene
        />
      ) : d?.alive ? (
        <Terminal key={`${d.key}:${d.session}`} id={d.key} cwd={d.cwd} slug={project?.name ?? ''} type="feature" active session={d.session} onOpenInside={openInside} />
      ) : (
        <p className="p-4 text-ui text-muted-foreground">{t('chat.starting')}</p>
      )}
    </div>
  )
  if (!project)
    return <div className="grid h-full place-items-center p-8 text-center text-ui text-muted-foreground">{t('chat.noProject')}</div>

  return (
    <div className={cn('flex h-full flex-col', !shaded && 'bg-surface-travail')}>
      {/* The object header (langage.md): what this is on the left, the gesture of the moment on the right. */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        {/* The project is the rail's: named here, chosen there. */}
        <span className="flex items-center gap-1.5 px-1 text-ui">
          <ProjectIcon project={project.path} name={project.name} size={16} />
          <span className="max-w-[200px] truncate font-medium">{project.name}</span>
        </span>
        <span className="text-trait">/</span>
        <span className="min-w-0 truncate text-page font-medium">{title || t('chat.untitled')}</span>
        <span className="flex-1" />
        {d?.alive && d.mode === 'terminal' && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => void window.atelier.discussionMode(project.path, 'chat')}>
            <MessageSquare className="size-3.5" />
            {t('chatView.toChat')}
          </Button>
        )}
        <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => onNew(project.path)}>
          <Plus className="size-3.5" />
          {t('discussions.new')}
        </Button>
        <ToolButtons />
      </div>
      {pendingAsk && d?.mode === 'terminal' && (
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
      {/* The conversation, and beside it what I do (Theo, 2026-10-20: « sur chaque conversation, voir le
          terminal de la discussion et les fichiers modifiés en live »): nothing else. */}
      <div className="min-h-0 flex-1">{conversation}</div>
      {d?.session && <DiscussionLive folder={d.folder} session={d.session} cwd={d.cwd} />}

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
                  reply(a, soFar)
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
 * What this discussion's session writes and runs, as it does it (LiveTrail.tsx): the files it changed, line
 * by line, and its commands. A project's discussions share a folder: only this one's calls. Working means a
 * command still running, or a call in the last few seconds — the chat's own state is the conversation's.
 */
function DiscussionLive({ folder, session, cwd }: { folder: string; session: string; cwd: string }): React.JSX.Element {
  const { events: all, since } = useTrail(folder)
  const events = useMemo(() => all.filter((e) => e.session === session), [all, session])
  const last = events.at(-1)?.at ?? 0
  const now = useNow(true)
  const running = events.some((e) => e.kind === 'command' && e.state === 'running' && !events.some((x) => x.id === e.id && x.state !== 'running'))
  const working = running || now - last < 15_000
  return (
    <>
      <ToolPortal id="code">
        <LiveEdits events={events} since={since} cwd={cwd} working={working} bare />
      </ToolPortal>
      <ToolPortal id="terminal">
        <LiveTerminal events={events} since={since} always bare />
      </ToolPortal>
    </>
  )
}
