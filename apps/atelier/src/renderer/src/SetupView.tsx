import { useEffect, useState } from 'react'
import { GitCompare, ListTodo, MessagesSquare, RotateCcw, X, Stop } from '@/components/design/icons'
import { cn } from 'cn'
import { ToolChanges, ToolPortal, ToolViews, useTools, useToolScope } from './Tools'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import type { ChatItem } from '../../shared/chat'
import { EMPTY_SKETCH, type ProjectSketch } from '../../shared/sketch'
import { t } from '../../shared/i18n'
import { StateIcon } from '@/components/design/state'
import { Frame } from '@/components/design/frame'
import { Button } from '@/components/ui/button'
import ChatThread, { Words, targetOf, verbOf } from './ChatThread'
import { formatReply, readReply } from '../../shared/reply'
import { Inline, questionParts, skippedAnswer, type AskQuestion } from './AskView'
import SceneAsk from './SceneAsk'
import { readable } from './LinkField'
import { Explorer, FileReader, type FolderFile } from './ProjectFiles'
import { Card } from '@/components/ui/card'
import { ShadeLayer, useFrameShade } from './Shade'
import { useChat } from './useChat'

/**
 * The setup of a project, as an interview (Theo, 2026-10-15): a black screen, one question at a
 * time — a question that wants a piece of information (the Figma link) has its field.
 * The chapters run along the top; beside it, in the tool area every screen shares (Tools.tsx), its
 * progress (the chapters), the conversation (⌘J) and what it changed in the repo. The questions come by rounds and show one by one; the project is what the session
 * declares with project_sketch: Jarvis decides nothing of what is drawn.
 */
export default function SetupView({
  project,
  revision = false,
  onClose,
}: {
  project: Project
  /** a revision: the foundation exists; the AI rereads each piece against today's code */
  revision?: boolean
  onClose: () => void
}): React.JSX.Element {
  const { session, failure, asks, setAsks, sketch, changed, applied, setApplied, start, stop, done } = useSetup(project.path, revision)
  // The chapter open at the right: the current one, unless a done one is picked there.
  const [picked, setPicked] = useState<string | null>(null)

  // Beside the interview, in the tool area: its progress — the chapters, the open one with its boxes
  // (Theo, 2026-10-16: « un aperçu du résumé de chaque phase ») —, the conversation, the changes.
  const tools = useTools()
  // Opened from a project's page too, which App doesn't see: it names its screen itself.
  useToolScope(`setup:${project.path}`)
  // Declared inside its layer (below): from here, the setup would count as hidden under itself.
  const views = session ? [
    ...(sketch.chapters.length > 0 ? [{ id: 'progress', name: t('ticketStory.progress'), Icon: ListTodo }] : []),
    { id: 'conversation', name: t('setupView.conversation'), Icon: MessagesSquare },
  ] : []
  // The first time, the area opens on the progress, once the session has said its chapters.
  useEffect(() => {
    if (sketch.chapters.length > 0) tools.revealFirst('progress')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sketch.chapters.length > 0])
  // ⌘J shows the conversation, as everywhere a session talks.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'j' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        tools.reveal('conversation')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    /* Dark whatever the theme: the frame goes dark with it, its terrain behind the tool area too. */
    <ShadeLayer className="dark absolute inset-0 z-30 flex flex-col overflow-hidden text-foreground" signals={{ activity: 0, busy: false, waiting: false, dark: true }}>
      <ToolViews owner="setup" views={views} />
      {session && <ToolChanges cwd={session.cwd} />}
      <header className="relative z-20 flex h-11 shrink-0 items-center gap-2 pr-3 pl-[calc(0.75rem+var(--bar-inset,0px))]">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <span className="min-w-0 truncate text-ui text-muted-foreground">
          {t('setupSession.title')} · {project.name}
        </span>
        <span className="flex-1" />
        {session?.alive ? (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={stop}>
            <Stop className="size-3" />
            {t('discussion.stop')}
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui" onClick={start}>
            <RotateCcw className="size-3.5" />
            {t('setupView.resume')}
          </Button>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        {failure ? (
          <p className="m-auto max-w-[600px] text-ui text-etat-danger-texte">{failure}</p>
        ) : session ? (
          <Interview
            chatKey={session.key}
            project={project.path}
            projectName={project.name}
            cwd={session.cwd}
            folder={session.folder}
            ask={asks[0] ?? null}
            sketch={sketch}
            alive={session.alive}
            done={done}
            onSent={(qid) => setAsks((l) => l.filter((x) => x.qid !== qid))}
            onResume={start}
            onClose={onClose}
            finish={
              // Applying is the setup's last step (Theo, 2026-10-16: « ça devrait être à la fin du
              // process »), not a bar in sight all along: the Modifs door shows the changes meanwhile.
              (changed > 0 || applied !== null) && (
                <ApplyBar project={project.path} changed={changed} applied={applied} onApplied={setApplied} onSee={() => tools.reveal('changes')} />
              )
            }
          />
        ) : null}

        {session && sketch.chapters.length > 0 && (
          <ToolPortal id="progress">
            {/* The interview's own dark, in the area too. */}
            <div className="dark flex min-h-0 flex-1 flex-col text-foreground">
              <Journey chatKey={session.key} project={project.path} sketch={sketch} picked={picked} onPick={setPicked} />
            </div>
          </ToolPortal>
        )}
        {session && (
          <ToolPortal id="conversation">
            <ChatThread chatKey={session.key} project={project.path} cwd={session.cwd} folder={session.folder} ask={null} onOpenInside={(u) => tools.openUrl(u)} />
          </ToolPortal>
        )}
      </div>

    </ShadeLayer>
  )
}

/**
 * A project's setup session, as both its screens read it — the desktop's assistant and the full screen: the session
 * (started, or resumed), the questions waiting, the chapters it declared, what it changed in the repo.
 */
export function useSetup(project: string, revision: boolean) {
  const [session, setSession] = useState<{ key: string; folder: string; cwd: string; alive: boolean } | null>(null)
  const [failure, setFailure] = useState('')
  const [asks, setAsks] = useState<Ask[]>([])
  const [sketch, setSketch] = useState<ProjectSketch>(EMPTY_SKETCH)
  // What the setup changed in the repo so far, commits and files not yet committed: the Modifs door.
  const [changed, setChanged] = useState(0)
  const [applied, setApplied] = useState<string | null>(null)
  useEffect(() => {
    if (!session?.cwd) return
    const read = (): void =>
      void window.atelier.repoBranchDiff(session.cwd).then((r) => setChanged(r ? r.commits.length + r.uncommitted.length : 0)).catch(() => undefined)
    read()
    const timer = setInterval(read, 5000)
    return () => clearInterval(timer)
  }, [session?.cwd])

  const readSession = (): void =>
    void window.atelier.projectSession(project, 'setup').then((d) => d && setSession({ key: d.key, folder: d.folder, cwd: d.cwd, alive: d.alive }))
  const start = (): void =>
    void window.atelier.startProjectSession(project, 'setup', revision).then((r) => (r.ok ? readSession() : setFailure(r.reason)))
  const stop = (): void => void window.atelier.stopProjectSession(project, 'setup').then(readSession)

  useEffect(() => {
    start()
    // Whether it still runs: the screen offers to resume once it stopped.
    const timer = setInterval(readSession, 3000)
    return () => clearInterval(timer)
  }, [project])

  useEffect(() => {
    const read = (): void => void window.atelier.setupView.sketch(project).then(setSketch).catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project])

  useEffect(() => {
    if (!session?.folder) return
    void window.atelier.openDraft(session.folder).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => which === session.folder && setAsks(d.asks))
  }, [session?.folder])

  const done = sketch.chapters.length > 0 && sketch.chapters.every((c) => c.state === 'done' || c.state === 'skipped')
  return { session, failure, asks, setAsks, sketch, changed, applied, setApplied, start, stop, done }
}

/** The last thing Jarvis said, and what it does right now — itself, or the subagents working for it. */
export function nowOf(items: ChatItem[], cwd: string): { said: string; doing: string; helpers: string } {
  const said = [...items].reverse().find((i) => i.kind === 'ai')
  // Subagents run in the background: the session waits, they read. Their own words, and their last tool.
  const working = items.filter((i): i is Extract<ChatItem, { kind: 'agent' }> => i.kind === 'agent' && i.working === true)
  const helpers = working
    .map((a) => [String((a.call.input as Record<string, unknown>).description ?? ''), a.progress?.lastTool ? verbOf(a.progress.lastTool) : ''].filter(Boolean).join(' · '))
    .join('  ·  ')
  const tools = [...items].reverse().find((i) => i.kind === 'tools' || i.kind === 'agent')
  let doing = ''
  if (tools?.kind === 'tools') {
    const c = tools.calls.find((x) => x.status === 'running') ?? tools.calls.at(-1)
    // A command says what it's for in its own words (Claude Code's `description`): that, rather than
    // the command itself, which can run for lines.
    const why = String((c?.input as Record<string, unknown> | undefined)?.description ?? '').trim()
    if (c) doing = why || [verbOf(c.name), targetOf(c, cwd)].filter(Boolean).join(' ')
  } else if (tools?.kind === 'agent') doing = String((tools.call.input as Record<string, unknown>).description ?? '')
  return { said: said?.kind === 'ai' ? said.text : '', doing, helpers }
}

type Answered = { header: string; question: string; answer: string; box?: string }

/**
 * Every question asked and its answer, in order: the recap that builds up as the interview goes.
 * A round's answer comes back as one text, a « Réponse : » line per question.
 */
export function answersOf(items: ChatItem[]): Answered[] {
  return items.flatMap((i) => {
    if (i.kind !== 'question' || i.call.status === 'running' || !i.call.result) return []
    const said = readReply(i.call.result)
    return i.questions.map((q, k) => ({ header: q.header, question: q.question, box: q.box, answer: said[k] ?? (i.questions.length === 1 ? i.call.result.trim() : '') }))
  })
}

/**
 * Which phase each answer belongs to: the phase active when the answer first showed, kept by project
 * in the browser's storage — the session declares its chapters, not which question was for which.
 */
export function usePhases(project: string, answers: Answered[], active: string): Record<string, string> {
  const key = `jarvis.setup.phases:${project}`
  const [map, setMap] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, string>
    } catch {
      return {}
    }
  })
  const missing = active ? answers.filter((a) => !map[a.question]) : []
  useEffect(() => {
    if (missing.length === 0) return
    const next = { ...map, ...Object.fromEntries(missing.map((a) => [a.question, active])) }
    setMap(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // the summary falls back to the current phase
    }
  }, [missing.length, active])
  return map
}

function Interview({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  sketch,
  alive,
  done,
  onSent,
  onResume,
  onClose,
  finish,
  projectName,
}: {
  chatKey: string
  project: string
  projectName: string
  cwd: string
  folder: string
  ask: Ask | null
  sketch: ProjectSketch
  alive: boolean
  done: boolean
  onSent: (qid: string) => void
  onResume: () => void
  onClose: () => void
  /** the last step, once every chapter is done: applying the changes */
  finish?: React.ReactNode
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  // The file read beside the tree while the skeleton is laid; Escape closes it.
  const [file, setFile] = useState<string | null>(null)
  const creating = sketch.chapters.some((c) => c.name === 'Créer' && c.state === 'active')
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setFile(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  useEffect(() => {
    setI(0)
    setAnswers({})
  }, [ask?.qid])

  const q = ask?.questions[i] ?? null
  const answer = (r: string): void => {
    if (!ask || !r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) return setI(next)
    // The round goes out whole, as everywhere.
    const text = formatReply(ask.questions, all)
    void window.atelier.replyAsk(folder, ask.qid, text)
    onSent(ask.qid)
  }

  const { said, doing, helpers } = nowOf(s.items, cwd)
  // Whether Jarvis is at work: its turn running, a command or a subagent still going.
  const working =
    s.busy ||
    helpers !== '' ||
    s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  // What the living terrain reacts to: each thing Jarvis does, whether it works, whether it waits.
  const activity = s.items.reduce((n, x) => n + (x.kind === 'tools' ? x.calls.length : x.kind === 'agent' ? 1 + (x.progress?.tools ?? 0) : 0), 0)
  const first = said.split(/\n\s*\n/)[0] ?? ''
  const ctx = { cwd, links: {}, chatKey, project }
  // The questions already sent, to go back through one by one (Theo, 2026-10-16: no history on
  // screen, « juste pouvoir revenir en arrière »). `look`: the one shown, null for the current one.
  const sent = answersOf(s.items)
  usePhases(project, sent, sketch.chapters.find((c) => c.state === 'active')?.name ?? '')
  const [look, setLook] = useState<number | null>(null)
  // A new chapter is a moment (Theo, 2026-10-16: « une petite transition pour que ce soit bien
  // clair »): the question steps aside, the chapter done and the next one say themselves, then it
  // comes back. Not on the screen's first chapter, only on a change seen here.
  const activeIndex = sketch.chapters.findIndex((c) => c.state === 'active')
  const [stage, setStage] = useState<{ from: string; to: string; n: number; total: number } | null>(null)
  const [seenChapter, setSeenChapter] = useState(activeIndex)
  useEffect(() => {
    if (activeIndex === seenChapter) return
    const before = sketch.chapters[seenChapter]?.name ?? ''
    setSeenChapter(activeIndex)
    if (seenChapter < 0 || activeIndex < 0) return
    setStage({ from: before, to: sketch.chapters[activeIndex].name, n: activeIndex + 1, total: sketch.chapters.length })
    const timer = setTimeout(() => setStage(null), 2800)
    return () => clearTimeout(timer)
  }, [activeIndex])
  useEffect(() => setLook(null), [ask?.qid])
  const looked = look === null ? null : sent[look]
  const back = (): void => {
    if (look !== null) return setLook(Math.max(0, look - 1))
    // Within a round not sent yet: the question before, to answer it again.
    if (q && i > 0) return setI(i - 1)
    if (sent.length) setLook(sent.length - 1)
  }
  const canBack = look !== null ? look > 0 : (q !== null && i > 0) || sent.length > 0
  // Behind, the frame's living terrain (Shade.tsx); it gathers into the figure the AI chose for the question.
  useFrameShade({ activity, busy: working || done, waiting: q !== null, figure: q?.figure ?? (done ? '🚀' : ''), depth: true, dark: true })

  return (
    <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* The interview, one question at a time (Theo, 2026-10-16), its choices right there; the ones
          already sent are behind « Précédente ». */}
      {stage && (
        <div key={stage.to} className="etape pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 text-center">
          {stage.from && (
            <span className="flex items-center gap-2 text-ui text-muted-foreground">
              <StateIcon state="done" size={12} />
              {t('setupView.stageDone', { name: stage.from })}
            </span>
          )}
          <span className="font-mono text-note text-muted-foreground">{t('setupView.stage', { n: stage.n, total: stage.total })}</span>
          <span className="text-[44px] leading-none font-medium tracking-[-0.02em]">{stage.to}</span>
        </div>
      )}
      <div className={cn('relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto transition-opacity duration-500', stage && 'pointer-events-none opacity-0')}>
        <div className={cn('mr-auto ml-[6%] flex w-full flex-col gap-5 px-10 pt-[9vh] pb-8', file && creating ? 'max-w-[1400px]' : 'max-w-[640px]')}>
          {canBack && (
            <div className="flex items-center gap-4 text-ui text-muted-foreground">
              <button type="button" onClick={back} disabled={!canBack} className="hover:text-foreground disabled:opacity-40">
                ← {t('setupView.back')}
              </button>
              {look !== null && (
                <button type="button" onClick={() => setLook(look + 1 < sent.length ? look + 1 : null)} className="hover:text-foreground">
                  {look + 1 < sent.length ? `${t('setupView.next')} →` : t('setupView.toCurrent')}
                </button>
              )}
            </div>
          )}

          {looked ? (
            // A question already sent, read again: its answer is Jarvis's now, changed by telling it.
            <div key={`look:${look}`} className="anim-arrive flex flex-col gap-5">
              <h2 className="text-[28px] leading-[1.25] font-medium tracking-[-0.01em] text-foreground/70">
                <Inline text={questionParts({ question: looked.question, header: looked.header } as AskQuestion).question} />
              </h2>
              <div className="flex flex-col gap-1 border-l border-foreground/25 pl-4 text-[17px] leading-snug text-foreground/90">
                {(readable(looked.answer) || '—').split(' · ').map((part, k) => (
                  <span key={k}>
                    <Inline text={part} />
                  </span>
                ))}
              </div>
              <p className="text-ui text-muted-foreground">{t('setupView.sentAnswer')}</p>
            </div>
          ) : q ? (
            // The question as the discussion shows it (Theo, 2026-10-16: « j'aimais bien l'interface de
            // la page discussion »): large, each choice a line after a cell, no frame.
            <SceneAsk
              key={`${ask?.qid}:${i}`}
              q={q}
              position={i + 1}
              total={ask?.questions.length ?? 1}
              onAnswer={answer}
              onSkip={() => answer(skippedAnswer(q))}
              prominent
            />
          ) : sketch.chapters.some((c) => c.name === 'Créer' && c.state === 'active') ? (
            <div className="flex flex-col gap-5">
              <SkeletonLaying s={sketch} doing={s.busy ? doing : ''} />
              {/* The project being built, as a window that pops (Theo, 2026-10-17: « une fenêtre
                  où on voit le projet se construire »): its tree from the disk, each file as it's
                  written, the last ones lit. */}
              {/* A file opened from the tree comes as a second window beside it, over Jarvis. */}
              <div className="flex items-start gap-4">
                <Card className="anim-arrive h-[62vh] w-[560px] shrink-0 overflow-hidden">
                  <SetupExplorer project={project} s={sketch} open={file} onOpen={setFile} />
                </Card>
                {file && (
                  <Card key={file} className="anim-arrive h-[62vh] min-w-0 flex-1 overflow-hidden">
                    <div className="flex h-9 shrink-0 items-center gap-2 border-b pr-1.5 pl-4 text-note">
                      <span className="min-w-0 flex-1 truncate font-mono text-foreground">{file}</span>
                      <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={() => setFile(null)} aria-label={t('common.close')}>
                        <X className="size-3.5" />
                      </Button>
                    </div>
                    <FileReader cwd={cwd} path={file} />
                  </Card>
                )}
              </div>
            </div>
          ) : done ? (
            // The end, as a moment (Theo, 2026-10-16: « il pourrait être plus sexy »): what was done,
            // chapter by chapter, then applying it as the one thing left to do.
            <div className="anim-arrive flex flex-col gap-7">
              <div className="flex flex-col gap-3">
                <span className="font-mono text-note text-muted-foreground">{t('setupView.doneEyebrow')}</span>
                <h1 className="text-[44px] leading-[1.08] font-medium tracking-[-0.02em]">{t('setupView.readyTitle', { name: projectName })}</h1>
                {first && (
                  <p className="max-w-[60ch] text-lecture text-muted-foreground">
                    <Inline text={first} />
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-3">
                {sketch.chapters
                  .filter((c) => c.state === 'done')
                  .map((c, k) => (
                    <div key={c.name} className="anim-arrive flex items-start gap-2.5" style={{ animationDelay: `${k * 80}ms` }}>
                      <StateIcon state="done" size={13} className="mt-[4px] shrink-0" />
                      <span className="flex min-w-0 flex-col">
                        <span className="text-ui text-foreground">{c.name}</span>
                        {c.note && <span className="text-note text-muted-foreground">{c.note}</span>}
                      </span>
                    </div>
                  ))}
              </div>
              {finish}
              <button type="button" onClick={onClose} className="self-start text-ui text-muted-foreground hover:text-foreground">
                {t('setupView.toProject')} →
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div key={first} className="max-w-[86%]">
                <Words text={first || t('setupView.reading')} size={17} reveal="stagger" ctx={ctx} />
              </div>
              {/* At work, always said: what it does, or that it works. */}
              {working && !helpers && (
                <span className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
                  <StateIcon state="active" size={12} />
                  <span className="min-w-0 truncate">{doing || t('chatView.working')}</span>
                </span>
              )}
              {helpers && (
                <span className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
                  <StateIcon state="active" muted size={12} />
                  <span className="min-w-0 truncate" title={helpers}>
                    {t('setupView.helpers')} {helpers}
                  </span>
                </span>
              )}
              {!alive && (
                <Button size="sm" variant="outline" className="mt-3 gap-1.5 self-start" onClick={onResume}>
                  <RotateCcw className="size-3.5" />
                  {t('setupView.resume')}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

/**
 * The setup's progress at the right, as a game's (Theo, 2026-10-16: « on peut faire beaucoup
 * mieux »): where we are overall — a cell per chapter —, the open chapter as a card with its own gauge
 * and its boxes, then the other chapters in a compact list. The open one is the current, or a done
 * one clicked.
 */
function Journey({
  chatKey,
  project,
  sketch,
  picked,
  onPick,
}: {
  chatKey: string
  project: string
  sketch: ProjectSketch
  picked: string | null
  onPick: (name: string | null) => void
}): React.JSX.Element {
  const { s } = useChat(chatKey, project)
  const chapters = sketch.chapters.filter((c) => c.state !== 'skipped')
  const active = chapters.find((c) => c.state === 'active')
  const name = picked ?? active?.name ?? chapters.findLast((c) => c.state === 'done')?.name ?? ''
  const open = chapters.find((c) => c.name === name)
  const all = answersOf(s.items)
  const phases = usePhases(project, all, active?.name ?? '')
  const at = Math.max(0, chapters.findIndex((c) => c.name === (active?.name ?? name)))
  // A box ticks as soon as the question naming it is answered (the ask's `box`), without waiting for
  // the session to redraw its sketch (Theo, 2026-10-17: « les points ne sont pas cochés au fur et à mesure »).
  const answeredBoxes = new Map(all.filter((a) => a.box && a.answer).map((a) => [a.box as string, a.answer]))
  const boxes = (sketch.boxes ?? [])
    .filter((b) => b.chapter === name)
    .map((b) => (b.state === 'open' && answeredBoxes.has(b.label) ? { ...b, state: 'answered' as const, value: b.value || answeredBoxes.get(b.label)! } : b))
  // Jarvis thinking: its turn running, a command or a subagent still going.
  const working =
    s.busy || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  const filled = boxes.filter((b) => b.state === 'read' || b.state === 'answered').length
  return (
    <nav className="flex h-full flex-col gap-3 overflow-y-auto px-6 py-6">
      {/* Where we are, in words: the list below is the progress itself. */}
      <span className="font-mono text-note text-muted-foreground">{t('setupView.stage', { n: at + 1, total: chapters.length })}</span>

      {/* The chapters in their order; the open one as a card with its gauge and boxes, the others
          compact — done with their note, to come in grey. */}
      <div className="flex flex-col gap-1">
        {chapters.map((c) => {
          if (open && c.name === open.name)
            return (
            <Frame key={open.name} thinking={working && open.state === 'active'} className="anim-arrive my-3 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="min-w-0 flex-1 text-[20px] leading-tight font-medium">{open.name}</span>
                {boxes.length > 0 && (
                  <span className="mt-1 shrink-0 font-mono text-note text-muted-foreground tabular-nums">
                    {filled}/{boxes.length}
                  </span>
                )}
              </div>
              {/* Its gauge, a cell per box. */}
              {boxes.length > 0 && (
                <div className="flex gap-[3px]">
                  {boxes.map((b) => (
                    <span
                      key={b.label}
                      className={cn('size-[7px]', b.state === 'read' || b.state === 'answered' ? 'bg-foreground/70' : b.state === 'todo' ? 'bg-etat-attention/60' : 'bg-white/[0.1]')}
                    />
                  ))}
                </div>
              )}
              {open.note && (
                <p className="text-ui text-muted-foreground">
                  <Inline text={open.note} />
                </p>
              )}
              <Chapter boxes={boxes} lines={all.filter((a) => (phases[a.question] ?? active?.name) === open.name)} />
            </Frame>
            )
          const reached = c.state === 'done' || c.state === 'active'
          const unproven = c.state === 'done' && sketch.proven?.[c.name] === false
          return (
              <button
                key={c.name}
                type="button"
                disabled={!reached}
                title={unproven ? t('setupView.unproven') : undefined}
                onClick={() => onPick(c.state === 'active' ? null : c.name)}
                className={cn('flex h-9 min-w-0 items-center gap-2.5 rounded-md px-2 text-left text-ui', reached && 'hover:bg-white/[0.04]')}
              >
                <StateIcon state={c.state as 'pending' | 'active' | 'done'} size={12} muted={!reached || unproven} className="shrink-0" />
                <span className={cn('shrink-0', reached ? 'text-foreground/85' : 'text-muted-foreground/60')}>{c.name}</span>
                {c.state === 'done' && c.note && <span className="min-w-0 truncate text-note text-muted-foreground">{c.note}</span>}
              </button>
          )
        })}
      </div>
    </nav>
  )
}

/** The open chapter's boxes: filled with their answer and source; still open, one grey line each. */
function Chapter({ boxes, lines }: { boxes: ProjectSketch['boxes']; lines: Answered[] }): React.JSX.Element {
  if (boxes.length === 0 && lines.length === 0) return <span className="text-ui text-muted-foreground">{t('setupView.phase.nothing')}</span>
  if (boxes.length === 0)
    return (
      <div className="flex flex-col gap-3">
        {lines.map((a) => (
          <div key={a.question} className="flex flex-col gap-0.5">
            {a.header && <span className="text-note text-muted-foreground">{a.header}</span>}
            <span className="text-[15px] leading-snug text-foreground/85">
              <Inline text={readable(a.answer) || '—'} />
            </span>
          </div>
        ))}
      </div>
    )
  return (
    <div className="flex flex-col gap-3">
      {boxes.map((b) =>
        b.state === 'read' || b.state === 'answered' ? (
          <div key={b.label} className="flex flex-col gap-0.5">
            <span className="flex items-center gap-2 text-note text-muted-foreground">
              <StateIcon state="done" size={10} className="shrink-0" />
              {b.label}
            </span>
            {b.value && (
              <span className="pl-[18px] text-[15px] leading-snug text-foreground/90">
                <Inline text={readable(b.value)} />
              </span>
            )}
            <span className="pl-[18px] text-note text-muted-foreground/55">
              {b.state === 'read' ? (b.from ? t('setupView.phase.read', { from: b.from }) : t('setupView.phase.readCode')) : t('setupView.phase.answered')}
            </span>
          </div>
        ) : (
          <span key={b.label} className="flex items-center gap-2 text-ui text-muted-foreground/70">
            <StateIcon state="pending" muted size={10} className="shrink-0" />
            {b.label}
            {b.state === 'todo' && <span className="text-note text-etat-attention-texte">{t('setupView.phase.todo')}</span>}
          </span>
        ),
      )}
    </div>
  )
}

/**
 * Applying the setup's changes, as both its screens offer it: a look at what goes, then the pull request — or, a
 * project with no remote, a new GitHub repository under an owner the person picks, or kept on the Mac.
 */
export function useApply(project: string, onApplied: (url: string) => void) {
  const [step, setStep] = useState<'idle' | 'confirm' | 'applying'>('idle')
  const [preview, setPreview] = useState<{ commits: number; folders: string[]; dirty: boolean; base: string; remote: boolean } | null>(null)
  // A project with no remote: published to a new GitHub repository, under an owner the person picks.
  const [owners, setOwners] = useState<string[]>([])
  const [owner, setOwner] = useState('')
  const [visibility, setVisibility] = useState<'private' | 'public'>('private')
  const name = project.split('/').filter(Boolean).pop() ?? 'projet'
  const [failure, setFailure] = useState('')
  const confirm = (): void => {
    setFailure('')
    void window.atelier.setupView.applyPreview(project).then((p) => {
      setPreview(p)
      setStep('confirm')
      if (!p.remote && typeof window.atelier.setupView.owners === 'function')
        void window.atelier.setupView.owners().then((l) => {
          setOwners(l)
          setOwner((o) => o || l[0] || '')
        })
    })
  }
  const publish = (): void => {
    setStep('applying')
    void window.atelier.setupView.publish(project, owner, name, visibility).then((r) => {
      setStep('idle')
      if (r.ok) onApplied(r.url)
      else setFailure(r.reason)
    })
  }
  const apply = (): void => {
    setStep('applying')
    void window.atelier.setupView.apply(project).then((r) => {
      setStep('idle')
      if (r.ok) onApplied(r.url)
      else setFailure(r.reason)
    })
  }
  return { step, setStep, preview, owners, owner, setOwner, visibility, setVisibility, name, failure, confirm, publish, apply }
}

/**
 * The setup's changes, applied by the person (Theo, 2026-10-15): what changed, a look at it, then one
 * click — the branch pushed, its PR merged. Before it, what goes to main: the folders it touches, since
 * a push there may deploy (the project's release.md says what).
 */
function ApplyBar({
  project,
  changed,
  applied,
  onApplied,
  onSee,
}: {
  project: string
  changed: number
  applied: string | null
  onApplied: (url: string) => void
  onSee: () => void
}): React.JSX.Element {
  const { step, setStep, preview, owners, owner, setOwner, visibility, setVisibility, name, failure, confirm, publish, apply } = useApply(project, onApplied)
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.12] bg-white/[0.03] px-5 py-4 text-ui backdrop-blur-md">
      {applied !== null && changed === 0 ? (
        <>
          <StateIcon state="done" size={14} />
          {/* Merged on the Mac (no remote): no pull request to speak of. */}
          <span className="min-w-0 flex-1">{applied ? t('setupView.applied') : t('setupView.appliedLocal')}</span>
          {applied && (
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => window.open(applied, '_blank')}>
              {t('setupView.openPr')}
            </Button>
          )}
        </>
      ) : step === 'confirm' && preview && !preview.remote && owners.length > 0 ? (
        // No GitHub repository yet (Theo, 2026-10-17): Jarvis makes it and pushes, on this click.
        <div className="flex w-full flex-col gap-3">
          <span>{t('setupView.publishTitle')}</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-note text-muted-foreground">{t('setupView.publishOwner')}</span>
            {owners.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setOwner(o)}
                className={cn('border px-2 py-0.5 font-mono text-note', o === owner ? 'border-foreground/60 text-foreground' : 'border-white/[0.1] text-muted-foreground hover:text-foreground')}
              >
                {o}
              </button>
            ))}
          </div>
          <span className="font-mono text-note text-muted-foreground">github.com/{owner}/{name}</span>
          <div className="flex items-center gap-2">
            {(['private', 'public'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVisibility(v)}
                className={cn('border px-2 py-0.5 text-note', v === visibility ? 'border-foreground/60 text-foreground' : 'border-white/[0.1] text-muted-foreground hover:text-foreground')}
              >
                {v === 'private' ? t('setupView.publishPrivate') : t('setupView.publishPublic')}
              </button>
            ))}
            <span className="flex-1" />
            <Button variant="ghost" size="sm" className="h-8 text-ui" onClick={apply}>
              {t('setupView.localOnly')}
            </Button>
            <Button className="h-9 px-4 text-ui" disabled={!owner} onClick={publish}>
              {t('setupView.publish')}
            </Button>
          </div>
        </div>
      ) : step === 'confirm' && preview ? (
        <>
          <GitCompare className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            {preview.dirty
              ? t('setupView.applyDirty')
              : t('setupView.applyConfirm', { count: preview.commits, folders: preview.folders.join(', '), base: preview.base })}
          </span>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setStep('idle')}>
            {t('common.cancel')}
          </Button>
          {!preview.dirty && (
            <Button size="sm" className="h-7 text-ui" onClick={apply}>
              {t('setupView.apply')}
            </Button>
          )}
        </>
      ) : (
        <>
          <GitCompare className="size-4 shrink-0 text-muted-foreground" />
          <span className={cn('min-w-0 flex-1', failure && 'text-etat-danger-texte')}>
            {step === 'applying' ? (preview && !preview.remote ? t('setupView.publishing') : t('setupView.applying')) : failure || t('setupView.changedCount', { count: changed })}
          </span>
          {/* The buttons on their own line, under what they apply. */}
          <span className="basis-full" />
          <span className="flex-1" />
          <Button variant="ghost" size="sm" className="h-8 text-ui" onClick={onSee}>
            {t('setupView.seeChanges')}
          </Button>
          <Button className="h-9 px-4 text-ui" disabled={step === 'applying'} onClick={confirm}>
            {t('setupView.applyChanges')}
          </Button>
        </>
      )}
    </div>
  )
}

/** While the skeleton is laid: where it stands at the centre; the structure ticks itself at the right. */
function SkeletonLaying({ s, doing }: { s: ProjectSketch; doing: string }): React.JSX.Element {
  const laid = s.tree.filter((l) => l.state === 'done').length
  const counted = s.tree.some((l) => l.state !== 'planned')
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[22px] leading-[30px] font-semibold">
        {t('setupView.skeleton.title')}{' '}
        {counted && <span className="font-mono text-[17px] text-muted-foreground tabular-nums">{laid}/{s.tree.length}</span>}
      </p>
      {doing && (
        <span className="flex min-w-0 items-center gap-2 text-ui text-muted-foreground">
          <StateIcon state="active" size={12} />
          <span className="min-w-0 truncate">{doing}</span>
        </span>
      )}
    </div>
  )
}

/**
 * The setup's folder in the explorer, read from the disk from the first second — each file as the
 * session writes it; beside a folder it described, its note and its stack's logo. The files themselves
 * are the disk's, never declared.
 */
export function SetupExplorer({ project, s, open, onOpen }: { project: string; s: ProjectSketch; open: string | null; onOpen: (path: string) => void }): React.JSX.Element {
  const [files, setFiles] = useState<FolderFile[]>([])
  useEffect(() => {
    if (typeof window.atelier.setupView.files !== 'function') return
    const read = (): void => void window.atelier.setupView.files(project).then(setFiles).catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project])

  // The session's words, by the full path of each line it declared (its indentation nests them).
  const words = new Map<string, { note: string; stack: string }>()
  const parents: string[] = []
  for (const l of s.tree) {
    const depth = (l.path.match(/^ */)?.[0].length ?? 0) / 2
    parents.length = depth
    const full = [...parents, l.path.trim().replace(/\/$/, '')].filter(Boolean).join('/')
    parents.push(l.path.trim().replace(/\/$/, ''))
    words.set(full, { note: l.note, stack: l.stack })
  }
  const toCommit = files.filter((f) => f.mark).length
  return (
    <Explorer
      files={files}
      title={t('setupView.files')}
      summary={
        <>
          <span className="font-mono text-muted-foreground tabular-nums">{t('setupView.filesCount', { count: files.length })}</span>
          {toCommit > 0 && <span className="text-etat-succes-texte">{t('setupView.toCommit', { count: toCommit })}</span>}
        </>
      }
      empty={t('setupView.emptyFolder')}
      words={words}
      open={open}
      onOpen={onOpen}
    />
  )
}
