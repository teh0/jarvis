import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUp, Check, ChevronDown, FileText, KeyRound, ListPlus, MessageCircleQuestion, Play, Plus, Search, Sparkles, Square, SquareTerminal, Users, Wrench, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import type { ChatItem } from '../../shared/chat'
import type { Activity } from '../../shared/setupPieces'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ProjectIcon } from '@/components/design/projectIcon'
import { Prose } from '@/components/design/prose'
import { Banner } from '@/components/design/banner'
import Terminal from './Terminal'
import QuestionDialog from './QuestionDialog'

type ChatState = NonNullable<Awaited<ReturnType<typeof window.atelier.discussionChat>>>

const LAST_PROJECT = 'atelier.chat.project'
const readLast = (): string => {
  try {
    return localStorage.getItem(LAST_PROJECT) ?? ''
  } catch {
    return ''
  }
}

const VERB_ICONS: Record<Activity['verb'], LucideIcon> = {
  read: FileText,
  search: Search,
  run: Play,
  write: Wrench,
  agent: Users,
  skill: Sparkles,
  ask: MessageCircleQuestion,
  ticket: ListPlus,
  setup: Wrench,
  secret: KeyRound,
}

/**
 * The first page (« Lancer une discussion »): a conversation with a project,
 * like Claude or ChatGPT. Pick a project, write; the project's discussion
 * session reads the code to answer, turns an idea into a ticket when asked, and
 * opens the setup when the foundation is the subject. One conversation per
 * project, kept across restarts until « Nouvelle discussion ». Its terminal is
 * one click away: it stays the truth.
 */
export default function Chat({
  projects,
  initialProject,
}: {
  projects: Project[]
  /** « Discuter » elsewhere picked the project */
  initialProject?: string
}): React.JSX.Element {
  const [projectPath, setProjectPath] = useState(() => initialProject || readLast())
  const project = projects.find((p) => p.path === projectPath) ?? projects[0] ?? null
  useEffect(() => {
    if (initialProject) setProjectPath(initialProject)
  }, [initialProject])
  useEffect(() => {
    if (!project) return
    try {
      localStorage.setItem(LAST_PROJECT, project.path)
    } catch {
      /* private window: the choice isn't remembered */
    }
  }, [project])

  const [chat, setChat] = useState<ChatState | null>(null)
  // What was just sent, shown at once while the transcript catches up.
  const [sent, setSent] = useState<string | null>(null)
  const [failure, setFailure] = useState('')
  const [terminal, setTerminal] = useState(false)

  useEffect(() => {
    setChat(null)
    setSent(null)
    setFailure('')
    if (!project || typeof window.atelier.discussionChat !== 'function') return
    let live = true
    const read = (): void =>
      void window.atelier.discussionChat(project.path).then((c) => {
        if (live) setChat(c)
      })
    read()
    const timer = setInterval(read, 1000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [project?.path])

  const items = chat?.items ?? []
  // The message sent leaves the "sending" state once the transcript has it.
  useEffect(() => {
    if (sent && items.some((i) => i.kind === 'user' && i.text === sent.trim())) setSent(null)
  }, [items, sent])

  // Its questions arrive through its folder, as cards.
  const [asks, setAsks] = useState<Ask[]>([])
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  const folder = chat?.folder ?? ''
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

  const send = (text: string): void => {
    if (!project || !text.trim()) return
    setSent(text)
    setFailure('')
    void window.atelier.startProjectSession(project.path, 'discussion', false, text).then((r) => {
      if (!r.ok) {
        setFailure(r.reason)
        setSent(null)
      }
    })
  }

  const fresh = (): void => {
    if (!project) return
    setSent(null)
    setTerminal(false)
    void window.atelier.newDiscussion(project.path).then(() => setChat((c) => (c ? { ...c, items: [], alive: false, busy: false } : c)))
  }

  const thinking = !!sent || !!chat?.busy
  // A message that gets no answer: the session may be stopped on something
  // only its terminal shows. Said after 20 s, with the way to look.
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    setStuck(false)
    if (!sent) return
    const timer = setTimeout(() => setStuck(true), 20_000)
    return () => clearTimeout(timer)
  }, [sent])
  const empty = items.length === 0 && !sent

  const picker = (
    <ProjectPicker projects={projects} project={project} onPick={(p) => setProjectPath(p.path)} />
  )

  if (!project)
    return (
      <div className="grid h-full place-items-center p-8 text-center text-ui text-muted-foreground">{t('chat.noProject')}</div>
    )

  return (
    <div className="flex h-full flex-col bg-surface-travail">
      {!empty && (
        <div className="flex h-11 shrink-0 items-center gap-2 border-b px-4">
          {picker}
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={() => setTerminal((v) => !v)} disabled={!chat?.alive}>
            <SquareTerminal className="size-3.5" />
            {terminal ? t('chat.conversation') : t('chat.terminal')}
          </Button>
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={fresh}>
            <Plus className="size-3.5" />
            {t('chat.new')}
          </Button>
        </div>
      )}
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

      {terminal && chat?.alive ? (
        <div className="min-h-0 flex-1 bg-surface-panneau">
          <Terminal id={chat.key} cwd={project.path} slug={project.name} type="feature" active session={chat.session} />
        </div>
      ) : empty ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-[12vh]">
          <h1 className="mb-6 text-center text-[26px] font-medium tracking-tight">{t('chat.greeting')}</h1>
          <div className="w-full max-w-[720px]">
            <Composer onSend={send} busy={false} picker={picker} autoFocus />
            {failure && <p className="mt-2 text-note text-etat-danger-texte">{failure}</p>}
            <p className="mt-3 text-center text-note text-muted-foreground">{t('chat.hint')}</p>
          </div>
        </div>
      ) : (
        <>
          <Messages items={items} sent={sent} thinking={thinking} />
          {stuck && sent && !chat?.busy && chat?.alive && (
            <div className="mx-auto -mt-2 mb-2 flex w-full max-w-[760px] items-center gap-2 px-6 text-note text-muted-foreground">
              {t('chat.stuck')}
              <Button variant="link" size="sm" className="h-auto p-0 text-note" onClick={() => setTerminal(true)}>
                {t('chat.terminal')}
              </Button>
            </div>
          )}
          <div className="shrink-0 px-6 pb-5 pt-2">
            <div className="mx-auto w-full max-w-[760px]">
              <Composer
                onSend={send}
                busy={thinking}
                onStop={chat?.alive ? () => window.atelier.interruptTerminal(chat.key) : undefined}
              />
              {failure && <p className="mt-2 text-note text-etat-danger-texte">{failure}</p>}
            </div>
          </div>
        </>
      )}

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

/** The messages, the newest at the bottom, kept in view while it answers. */
function Messages({ items, sent, thinking }: { items: ChatItem[]; sent: string | null; thinking: boolean }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  useLayoutEffect(() => {
    const el = box.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [items.length, sent, thinking])

  // Actions between two messages read as one quiet group.
  const groups: (ChatItem | { kind: 'actions'; id: string; list: Extract<ChatItem, { kind: 'action' }>[] })[] = []
  for (const i of items) {
    const last = groups.at(-1)
    if (i.kind === 'action') {
      if (last?.kind === 'actions') last.list.push(i)
      else groups.push({ kind: 'actions', id: i.id, list: [i] })
    } else groups.push(i)
  }

  return (
    <div
      ref={box}
      className="min-h-0 flex-1 overflow-y-auto"
      onScroll={(e) => {
        const el = e.currentTarget
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
      }}
    >
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-6 py-8">
        {groups.map((g) =>
          g.kind === 'user' ? (
            <UserMessage key={g.id} text={g.text} />
          ) : g.kind === 'assistant' ? (
            <Prose key={g.id} text={g.text} />
          ) : g.kind === 'actions' ? (
            <Actions key={g.id} list={g.list} />
          ) : null,
        )}
        {sent && <UserMessage text={sent} pending />}
        {thinking && (
          <div className="flex items-center gap-2 text-note text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-foreground/50" />
            {t('chat.thinking')}
          </div>
        )}
      </div>
    </div>
  )
}

function UserMessage({ text, pending }: { text: string; pending?: boolean }): React.JSX.Element {
  return (
    <div className="flex justify-end">
      <div className={cn('max-w-[85%] whitespace-pre-wrap rounded-2xl bg-surface-panneau px-4 py-2.5 text-lecture', pending && 'opacity-60')}>
        {text}
      </div>
    </div>
  )
}

/** What it did between two messages: folded to one line, unfolded on click. */
function Actions({ list }: { list: Extract<ChatItem, { kind: 'action' }>[] }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  // What changes something outside the conversation stays in view; the rest folds.
  const isNotable = (a: Extract<ChatItem, { kind: 'action' }>): boolean => ['ticket', 'setup', 'secret'].includes(a.activity.verb)
  const notable = list.filter(isNotable)
  const shown = open ? list.filter((a) => !isNotable(a)) : list.filter((a) => !isNotable(a)).slice(-1)
  return (
    <div className="flex flex-col gap-1">
      {notable.map((a) => (
        <ActionLine key={`n-${a.id}`} a={a.activity} strong />
      ))}
      {list.length - notable.length > 1 && (
        <button className="flex w-fit items-center gap-1 text-note text-muted-foreground hover:text-foreground" onClick={() => setOpen((v) => !v)}>
          <ChevronDown className={cn('size-3 transition-transform', !open && '-rotate-90')} />
          {t('chat.actions', { count: list.length - notable.length })}
        </button>
      )}
      {shown.map((a) => (
        <ActionLine key={a.id} a={a.activity} />
      ))}
    </div>
  )
}

function ActionLine({ a, strong }: { a: Activity; strong?: boolean }): React.JSX.Element {
  const Icon = VERB_ICONS[a.verb]
  return (
    <div className={cn('flex min-w-0 items-center gap-2 text-note', strong ? 'text-foreground' : 'text-muted-foreground')}>
      <Icon className="size-3.5 shrink-0 text-trait" />
      <span className="shrink-0">{t(`setupView.verb.${a.verb}`)}</span>
      {a.target && <span className="truncate font-mono">{a.target}</span>}
    </div>
  )
}

/** The box you write in: Enter sends, Shift+Enter goes to the line. */
function Composer({
  onSend,
  busy,
  onStop,
  picker,
  autoFocus,
}: {
  onSend: (text: string) => void
  busy: boolean
  onStop?: () => void
  picker?: React.ReactNode
  autoFocus?: boolean
}): React.JSX.Element {
  const [text, setText] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [text])
  const submit = (): void => {
    if (!text.trim()) return
    onSend(text)
    setText('')
  }
  return (
    <div className="rounded-2xl border bg-surface-elevee px-3 pb-2.5 pt-3 shadow-sm focus-within:border-foreground/30">
      <textarea
        ref={area}
        autoFocus={autoFocus}
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder={t('chat.placeholder')}
        className="block w-full resize-none bg-transparent px-1 text-lecture outline-none placeholder:text-muted-foreground"
      />
      <div className="mt-2 flex items-center gap-2">
        {picker}
        <span className="flex-1" />
        {busy && onStop ? (
          <Button size="icon" variant="outline" className="size-8 rounded-full" onClick={onStop} aria-label={t('chat.stop')} title={t('chat.stop')}>
            <Square className="size-3" />
          </Button>
        ) : (
          <Button size="icon" className="size-8 rounded-full" onClick={submit} disabled={!text.trim()} aria-label={t('chat.send')} title={t('chat.send')}>
            <ArrowUp className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}

function ProjectPicker({
  projects,
  project,
  onPick,
}: {
  projects: Project[]
  project: Project | null
  onPick: (p: Project) => void
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-ui">
          {project && <ProjectIcon project={project.path} name={project.name} size={16} />}
          <span className="max-w-[220px] truncate">{project?.name ?? t('chat.pickProject')}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[220px]">
        {projects.map((p) => (
          <DropdownMenuItem key={p.path} onSelect={() => onPick(p)} className="gap-2 text-ui">
            <ProjectIcon project={p.path} name={p.name} size={16} />
            <span className="flex-1 truncate">{p.name}</span>
            {p.path === project?.path && <Check className="size-3.5" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
