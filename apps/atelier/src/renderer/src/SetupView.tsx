import { useEffect, useState } from 'react'
import { ChevronRight, FileText, Folder, FolderTree, GitCompare, MessageSquare, PanelRight, RotateCcw, X, Stop } from '@/components/design/icons'
import { cn } from 'cn'
import type { Ask } from '../../shared/entities'
import type { Project } from '../../shared/types'
import type { ChatItem } from '../../shared/chat'
import { EMPTY_SKETCH, sketchStarted, type ProjectSketch } from '../../shared/sketch'
import { t } from '../../shared/i18n'
import { PropertyGroup } from '@/components/design/properties'
import { EmptyRow } from '@/components/design/settings'
import { StateIcon } from '@/components/design/state'
import { Shortcut } from '@/components/design/misc'
import { Button } from '@/components/ui/button'
import ChatThread, { Words, answerOf, targetOf, verbOf } from './ChatThread'
import Changes from './Changes'
import { Inline, questionParts, skippedAnswer, type AskQuestion } from './AskView'
import SceneAsk from './SceneAsk'
import { readable } from './LinkField'
import StackLogo, { hasLogo } from './StackLogo'
import Shade, { useMotif } from './Shade'
import { useChat } from './useChat'

/**
 * The setup of a project, as an interview (Theo, 2026-10-15): a black screen, one question at a
 * time — a question that wants a piece of information (the Figma link) has its field.
 * The chapters run along the top; the conversation (⌘J) and the project as it takes shape open at
 * the side. The questions come by rounds and show one by one; the project is what the session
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
  const [session, setSession] = useState<{ key: string; folder: string; cwd: string; alive: boolean } | null>(null)
  const [failure, setFailure] = useState('')
  const [asks, setAsks] = useState<Ask[]>([])
  const [sketch, setSketch] = useState<ProjectSketch>(EMPTY_SKETCH)
  const [side, setSide] = useState<'conversation' | 'project' | 'changes' | 'structure' | null>(null)
  // The chapter open at the right: the current one, unless a done one is picked there.
  const [picked, setPicked] = useState<string | null>(null)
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
    void window.atelier.projectSession(project.path, 'setup').then((d) => d && setSession({ key: d.key, folder: d.folder, cwd: d.cwd, alive: d.alive }))
  const start = (): void =>
    void window.atelier.startProjectSession(project.path, 'setup', revision).then((r) => (r.ok ? readSession() : setFailure(r.reason)))

  useEffect(() => {
    start()
    // Whether it still runs: the screen offers to resume once it stopped.
    const timer = setInterval(readSession, 3000)
    return () => clearInterval(timer)
  }, [project.path])

  useEffect(() => {
    const read = (): void => void window.atelier.setupView.sketch(project.path).then(setSketch).catch(() => undefined)
    read()
    const timer = setInterval(read, 1500)
    return () => clearInterval(timer)
  }, [project.path])

  useEffect(() => {
    if (!session?.folder) return
    void window.atelier.openDraft(session.folder).then((d) => setAsks(d.asks))
    return window.atelier.onDraftChange((which, d) => which === session.folder && setAsks(d.asks))
  }, [session?.folder])

  // ⌘J opens the conversation, as everywhere a session talks.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'j' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setSide((x) => (x === 'conversation' ? null : 'conversation'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // At the right from the start, the summary of the phase (Theo, 2026-10-16: « un aperçu du résumé de
  // chaque phase », rather than the whole project); the files and the rest open in its place.
  const shown = side ?? 'summary'
  const done = sketch.chapters.length > 0 && sketch.chapters.every((c) => c.state === 'done' || c.state === 'skipped')

  return (
    <div className="dark absolute inset-0 z-30 flex flex-col overflow-hidden bg-[#050505] text-foreground">
      <header className="relative z-20 flex h-11 shrink-0 items-center gap-2 px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>
        <span className="min-w-0 truncate text-ui text-muted-foreground">
          {t('setupSession.title')} · {project.name}
        </span>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={() => setSide((x) => (x === 'conversation' ? null : 'conversation'))}>
          <MessageSquare className="size-3.5" />
          {t('setupView.conversation')} <Shortcut keys="⌘J" className="text-muted-foreground" />
        </Button>
        {(
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-ui text-muted-foreground"
            onClick={() => setSide((x) => (x === 'structure' ? null : 'structure'))}
          >
            <FolderTree className="size-3.5" />
            {t('setupView.files')}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={() => setSide((x) => (x === 'changes' ? null : 'changes'))}>
          <GitCompare className="size-3.5" />
          {t('setupView.changes')}
          {changed > 0 && <span className="font-mono text-foreground/80">{changed}</span>}
        </Button>
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={() => setSide((x) => (x === 'project' ? null : 'project'))}>
          <PanelRight className="size-3.5" />
          {t('setupView.map.title')}
        </Button>
        {session?.alive ? (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={() => void window.atelier.stopProjectSession(project.path, 'setup').then(readSession)}>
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
                <ApplyBar project={project.path} changed={changed} applied={applied} onApplied={setApplied} onSee={() => setSide('changes')} />
              )
            }
          />
        ) : null}

        {/* At the side: the chapters, the open one with its boxes; the doors in its place. */}
        {session && shown === 'summary' && (
          <aside className="anim-arrive relative z-10 flex w-[380px] shrink-0 flex-col border-l border-white/[0.06]">
            <Journey chatKey={session.key} project={project.path} sketch={sketch} picked={picked} onPick={setPicked} />
          </aside>
        )}
        {shown === 'structure' && (
          <aside className="anim-arrive flex w-[420px] shrink-0 flex-col border-l bg-surface-panneau">
            <Explorer project={project.path} s={sketch} />
          </aside>
        )}
        {session && shown === 'conversation' && (
          <aside className="anim-arrive flex w-[480px] shrink-0 flex-col border-l bg-surface-panneau">
            <ChatThread chatKey={session.key} project={project.path} cwd={session.cwd} folder={session.folder} ask={null} onOpenInside={(u) => window.open(u, '_blank')} />
          </aside>
        )}
        {session && shown === 'changes' && (
          <aside className="anim-arrive flex w-[720px] shrink-0 flex-col border-l bg-surface-panneau">
            <Changes cwd={session.cwd} />
          </aside>
        )}
        {shown === 'project' && (
          <aside className="anim-arrive w-[340px] shrink-0 border-l bg-surface-panneau">
            {session ? <ProjectSide chatKey={session.key} project={project.path} s={sketch} root={session.cwd} /> : <ProjectMap s={sketch} root={project.path} answers={[]} />}
          </aside>
        )}
      </div>

    </div>
  )
}

/** The last thing Jarvis said, and what it does right now — itself, or the subagents working for it. */
function nowOf(items: ChatItem[], cwd: string): { said: string; doing: string; helpers: string } {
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

type Answered = { header: string; question: string; answer: string }

/**
 * Every question asked and its answer, in order: the recap that builds up as the interview goes.
 * A round's answer comes back as one text, a « Réponse : » line per question.
 */
function answersOf(items: ChatItem[]): Answered[] {
  return items.flatMap((i) => {
    if (i.kind !== 'question' || i.call.status === 'running' || !i.call.result) return []
    // An answer may run on several lines (named links): up to the blank line before the next question.
    const said = [...i.call.result.matchAll(/R[ée]ponse\s*:\s*([\s\S]+?)(?=\n\s*\n|$)/g)].map((m) => m[1].trim())
    return i.questions.map((q, k) => ({ header: q.header, question: q.question, answer: said[k] ?? (i.questions.length === 1 ? answerOf(i.call.result) : '') }))
  })
}

/** The project panel, with the session's answers: it reads the conversation for them. */
function ProjectSide({ chatKey, project, s, root }: { chatKey: string; project: string; s: ProjectSketch; root: string }): React.JSX.Element {
  const { s: chat } = useChat(chatKey, project)
  return <ProjectMap s={s} root={root} answers={answersOf(chat.items)} />
}

/**
 * Which phase each answer belongs to: the phase active when the answer first showed, kept by project
 * in the browser's storage — the session declares its chapters, not which question was for which.
 */
function usePhases(project: string, answers: Answered[], active: string): Record<string, string> {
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
}: {
  chatKey: string
  project: string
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
    const text = ask.questions.map((x, k) => `${x.header || `Q${k + 1}`} — ${x.question}\nRéponse : ${all[k]}`).join('\n\n')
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
  const motif = useMotif()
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

  return (
    <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Behind, the living terrain; it gathers into the figure the AI chose for the question. */}
      <Shade activity={activity} busy={working} waiting={q !== null} motif={motif} clearCentre={false} figure={q?.figure ?? ''} depth />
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
        {/* A shade under the column of words: the terrain lives on both sides, calmer behind the text. */}
        <div className="mr-auto ml-[6%] flex w-full max-w-[640px] flex-col gap-5 bg-[radial-gradient(ellipse_at_center,rgb(5_5_5/0.75)_40%,transparent_75%)] px-10 pt-[9vh] pb-8">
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
            <SkeletonLaying s={sketch} doing={s.busy ? doing : ''} />
          ) : done ? (
            <div className="flex flex-col gap-3">
              <p className="text-[20px] leading-[28px] font-semibold">{t('setupView.ready')}</p>
              {first && (
                <p className="max-w-[72ch] text-lecture text-muted-foreground">
                  <Inline text={first} />
                </p>
              )}
              {finish}
              <Button size="sm" variant={finish ? 'ghost' : 'default'} className="mt-2 self-start" onClick={onClose}>
                {t('setupView.toProject')}
              </Button>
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
 * The chapters at the right, one under the other (Theo, 2026-10-16: the level map « intégrée dans
 * le bloc de droite », not a strip at the foot): done, current, to come; the open one — the current,
 * or a done one clicked — shows its boxes and where each answer came from.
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
  const active = sketch.chapters.find((c) => c.state === 'active')
  const name = picked ?? active?.name ?? sketch.chapters.findLast((c) => c.state === 'done')?.name ?? ''
  const all = answersOf(s.items)
  const phases = usePhases(project, all, active?.name ?? '')
  return (
    <nav className="flex h-full flex-col overflow-y-auto px-6 py-6">
      {sketch.chapters.map((c, k) => {
        const reached = c.state === 'done' || c.state === 'active'
        const open = c.name === name
        const unproven = c.state === 'done' && sketch.proven?.[c.name] === false
        const last = k === sketch.chapters.length - 1
        return (
          <div key={c.name} className="flex gap-3">
            {/* The thread between the chapters, lit as far as the current one. */}
            <div className="flex w-3.5 shrink-0 flex-col items-center">
              <StateIcon
                state={c.state === 'skipped' ? 'pending' : c.state}
                size={14}
                muted={!reached || unproven || c.state === 'skipped'}
                className="mt-[5px] shrink-0"
              />
              {!last && <span className={cn('mt-1.5 w-px flex-1', c.state === 'done' || c.state === 'skipped' ? 'bg-foreground/30' : 'bg-white/[0.08]')} />}
            </div>
            <div className={cn('flex min-w-0 flex-1 flex-col', !last && 'pb-4')}>
              <button
                type="button"
                disabled={!reached}
                title={unproven ? t('setupView.unproven') : undefined}
                onClick={() => onPick(c.state === 'active' ? null : c.name)}
                className={cn(
                  'self-start text-left',
                  open ? 'text-[18px] font-medium text-foreground' : 'text-ui',
                  !open && (c.state === 'active' ? 'text-foreground' : reached ? 'text-foreground/70 hover:text-foreground' : 'text-muted-foreground/60'),
                  c.state === 'skipped' && 'text-muted-foreground/60 line-through',
                )}
              >
                {c.name}
              </button>
              {open && <Chapter chapter={c} boxes={(sketch.boxes ?? []).filter((b) => b.chapter === c.name)} lines={all.filter((a) => (phases[a.question] ?? active?.name) === c.name)} />}
            </div>
          </div>
        )
      })}
    </nav>
  )
}

/** The open chapter in the journey: its note, then its boxes — or, before the session declares them, its answers. */
function Chapter({ chapter, boxes, lines }: { chapter: ProjectSketch['chapters'][number]; boxes: ProjectSketch['boxes']; lines: Answered[] }): React.JSX.Element {
  return (
    <div className="anim-arrive mt-2 flex flex-col gap-3.5">
      {chapter.note && (
        <p className="text-ui text-muted-foreground">
          <Inline text={chapter.note} />
        </p>
      )}
      {boxes.length > 0 ? (
        boxes.map((b) => (
          <div key={b.label} className="flex gap-2.5">
            <StateIcon state={b.state === 'read' || b.state === 'answered' ? 'done' : 'pending'} muted={b.state === 'open' || b.state === 'todo'} size={12} className="mt-[3px] shrink-0" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-note text-muted-foreground">{b.label}</span>
              {b.value && (
                <span className="text-[15px] leading-snug text-foreground/85">
                  <Inline text={readable(b.value)} />
                </span>
              )}
              <span className="text-note text-muted-foreground/60">
                {b.state === 'read' ? (b.from ? t('setupView.phase.read', { from: b.from }) : t('setupView.phase.readCode')) : t(`setupView.phase.${b.state}`)}
              </span>
            </span>
          </div>
        ))
      ) : lines.length === 0 ? (
        <span className="text-ui text-muted-foreground">{t('setupView.phase.nothing')}</span>
      ) : (
        lines.map((a) => (
          <div key={a.question} className="flex gap-2.5 text-[15px] leading-snug">
            <span className="mt-[8px] size-1 shrink-0 bg-foreground/50" />
            <span className="flex min-w-0 flex-col gap-0.5">
              {a.header && <span className="text-note text-muted-foreground">{a.header}</span>}
              <span className="text-foreground/85">
                <Inline text={readable(a.answer) || '—'} />
              </span>
            </span>
          </div>
        ))
      )}
    </div>
  )
}

/**
 * A property whose value may run on several lines: the panel's label and value, the label on the
 * value's first line rather than centred on the block; a stake carries its state in gray.
 */
function Row({ name, done, children }: { name: string; done?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex gap-2 px-1 py-1" title={name}>
      <dt className="w-[92px] shrink-0 truncate text-note leading-5 text-muted-foreground">{name}</dt>
      <dd className="flex min-w-0 flex-1 gap-1.5 text-ui">
        {done !== undefined && <StateIcon state={done ? 'done' : 'pending'} muted size={11} className="mt-[4.5px] shrink-0" />}
        <span className="min-w-0">{children}</span>
      </dd>
    </div>
  )
}

/** A part's stacks that have a logo: an unknown one is said in words, never a blank chip. */
const known = (stacks: string[]): string[] => stacks.filter((x) => hasLogo(x)).slice(0, 3)

/**
 * The project as the session declared it, in the properties panel's shape (« Panneau de
 * propriétés »): the product, its stakes, its parts, the structure in 32 px rows as the setup's tree,
 * what's left to complete.
 */
function ProjectMap({ s, root, answers }: { s: ProjectSketch; root: string; answers: Answered[] }): React.JSX.Element {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b px-4 text-note">
        <span className="shrink-0 font-medium text-foreground">{t('setupView.map.title')}</span>
        <span className="min-w-0 truncate font-mono text-muted-foreground">{root.replace(/^\/Users\/[^/]+/, '~')}</span>
      </div>
      {!sketchStarted(s) && answers.length === 0 ? (
        <EmptyRow>{t('setupView.map.empty')}</EmptyRow>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {s.product.name && (
            <PropertyGroup title={t('setupView.map.product')}>
              <Row name={t('setupView.map.name')}>{s.product.name}</Row>
              {s.product.pitch && <Row name={t('setupView.map.pitch')}>{s.product.pitch}</Row>}
              {s.product.audience && <Row name={t('setupView.map.audience')}>{s.product.audience}</Row>}
              {s.product.source && <Row name={t('setupView.map.source')}>{s.product.source}</Row>}
            </PropertyGroup>
          )}
          {s.stakes.length > 0 && (
            <PropertyGroup title={t('setupView.map.stakes')}>
              {s.stakes.map((k) => (
                <Row key={k.label} name={k.label} done={Boolean(k.decided)}>
                  <span className={cn(!k.decided && 'text-muted-foreground')}>{k.decided || k.from}</span>
                </Row>
              ))}
            </PropertyGroup>
          )}
          {s.parts.length > 0 && (
            <PropertyGroup title={t('setupView.map.parts')}>
              {s.parts.map((p) => (
                <div key={p.name} className="flex h-8 items-center gap-2 px-1 text-ui">
                  <span className="flex w-[50px] shrink-0 items-center gap-1">
                    {known(p.stacks).length ? known(p.stacks).map((x) => <StackLogo key={x} stack={x} size={14} />) : <StateIcon state="pending" muted size={11} />}
                  </span>
                  <span className={cn('min-w-0 truncate', !p.decided && 'text-muted-foreground')}>{p.name}</span>
                  <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{p.stacks.join(', ') || p.role}</span>
                </div>
              ))}
            </PropertyGroup>
          )}
          {answers.length > 0 && (
            <PropertyGroup title={t('setupView.map.answers')}>
              {answers.map((a, k) => (
                <div key={k} className="flex flex-col gap-0.5 px-1 py-1.5" title={a.question}>
                  <span className="text-note text-muted-foreground">
                    <Inline text={a.header || a.question} />
                  </span>
                  <span className="text-ui">
                    <Inline text={readable(a.answer) || '—'} />
                  </span>
                </div>
              ))}
            </PropertyGroup>
          )}
          {s.todo.length > 0 && (
            <PropertyGroup title={t('setupView.map.todo')}>
              {s.todo.map((x) => (
                <div key={x} className="flex min-h-7 items-center gap-2 px-1 text-ui">
                  <StateIcon state="pending" muted size={11} className="shrink-0" />
                  <span className="min-w-0">{x}</span>
                </div>
              ))}
            </PropertyGroup>
          )}
        </div>
      )}
    </div>
  )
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
  const [step, setStep] = useState<'idle' | 'confirm' | 'applying'>('idle')
  const [preview, setPreview] = useState<{ commits: number; folders: string[]; dirty: boolean } | null>(null)
  const [failure, setFailure] = useState('')
  const confirm = (): void => {
    setFailure('')
    void window.atelier.setupView.applyPreview(project).then((p) => {
      setPreview(p)
      setStep('confirm')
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
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-white/[0.1] px-4 py-3 text-ui">
      {applied !== null && changed === 0 ? (
        <>
          <StateIcon state="done" size={14} />
          <span className="min-w-0 flex-1">{t('setupView.applied')}</span>
          {applied && (
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => window.open(applied, '_blank')}>
              {t('setupView.openPr')}
            </Button>
          )}
        </>
      ) : step === 'confirm' && preview ? (
        <>
          <GitCompare className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            {preview.dirty
              ? t('setupView.applyDirty')
              : t('setupView.applyConfirm', { count: preview.commits, folders: preview.folders.join(', ') })}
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
            {step === 'applying' ? t('setupView.applying') : failure || t('setupView.changedCount', { count: changed })}
          </span>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onSee}>
            {t('setupView.seeChanges')}
          </Button>
          <Button size="sm" className="h-7 text-ui" disabled={step === 'applying'} onClick={confirm}>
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
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="text-[22px] leading-[30px] font-semibold">
        {t('setupView.skeleton.title')}{' '}
        {counted && <span className="font-mono text-[17px] text-muted-foreground tabular-nums">{laid}/{s.tree.length}</span>}
      </p>
      {doing && (
        <span className="flex w-full max-w-[60ch] min-w-0 items-center justify-center gap-2 text-ui text-muted-foreground">
          <StateIcon state="active" muted size={12} />
          <span className="min-w-0 truncate">{doing}</span>
        </span>
      )}
    </div>
  )
}

/** A folder of the explorer: its own files and sub-folders, by name. */
type Dir = { name: string; path: string; dirs: Map<string, Dir>; files: FolderFile[] }
type FolderFile = { path: string; mark: 'U' | 'M' | ''; changedAt: number }

/**
 * The setup's folder as an IDE shows it (Theo, 2026-10-16): read from the disk, from the first second —
 * each file as the session writes it, its git mark (U new, M modified, nothing once committed), the
 * last touched lit a moment; folders fold. The session's words come beside: a folder it described
 * has its note and its stack's logo. The files themselves are the disk's, never declared.
 */
function Explorer({ project, s }: { project: string; s: ProjectSketch }): React.JSX.Element {
  const [files, setFiles] = useState<FolderFile[]>([])
  const [folded, setFolded] = useState<Set<string>>(new Set())
  const [, tick] = useState(0)
  useEffect(() => {
    if (typeof window.atelier.setupView.files !== 'function') return
    const read = (): void => void window.atelier.setupView.files(project).then(setFiles).catch(() => undefined)
    read()
    const timer = setInterval(() => {
      read()
      tick((n) => n + 1)
    }, 1500)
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

  const root: Dir = { name: '', path: '', dirs: new Map(), files: [] }
  for (const f of files) {
    const parts = f.path.split('/')
    let d = root
    for (const name of parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${name}` : name
      if (!d.dirs.has(name)) d.dirs.set(name, { name, path, dirs: new Map(), files: [] })
      d = d.dirs.get(name)!
    }
    d.files.push(f)
  }
  const toCommit = files.filter((f) => f.mark).length
  const now = Date.now()
  const marked = (d: Dir): boolean => d.files.some((f) => f.mark) || [...d.dirs.values()].some(marked)

  const rows = (d: Dir, depth: number): React.ReactNode[] => [
    ...[...d.dirs.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((sub) => {
        const open = !folded.has(sub.path)
        const w = words.get(sub.path)
        return [
          <button
            key={`d:${sub.path}`}
            type="button"
            onClick={() => setFolded((x) => (x.has(sub.path) ? new Set([...x].filter((p) => p !== sub.path)) : new Set([...x, sub.path])))}
            className="anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui hover:bg-accent/50"
            style={{ paddingLeft: 8 + depth * 14 }}
          >
            <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
            {w?.stack && hasLogo(w.stack) ? <StackLogo stack={w.stack} size={14} /> : <Folder className="size-3.5 shrink-0 text-trait" />}
            <span className={cn('shrink-0 truncate', marked(sub) && 'text-etat-succes-texte')}>{sub.name}</span>
            {w?.note && <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">{w.note}</span>}
          </button>,
          ...(open ? rows(sub, depth + 1) : []),
        ]
      }),
    ...d.files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => {
        const name = f.path.split('/').pop() ?? f.path
        const fresh = now - f.changedAt < 6000
        return (
          <div
            key={`f:${f.path}`}
            className={cn('anim-arrive flex h-7 items-center gap-1.5 pr-3 text-ui transition-colors duration-1000', fresh && 'bg-etat-actif/15')}
            style={{ paddingLeft: 8 + depth * 14 + 15 }}
            title={f.path}
          >
            <FileText className="size-3.5 shrink-0 text-trait" />
            <span className={cn('min-w-0 flex-1 truncate', f.mark === 'U' && 'text-etat-succes-texte', f.mark === 'M' && 'text-etat-attention-texte')}>{name}</span>
            {f.mark && <span className={cn('shrink-0 font-mono text-note', f.mark === 'U' ? 'text-etat-succes-texte' : 'text-etat-attention-texte')}>{f.mark}</span>}
          </div>
        )
      }),
  ]

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-note">
        <span className="font-medium text-foreground">{t('setupView.files')}</span>
        <span className="font-mono text-muted-foreground tabular-nums">{t('setupView.filesCount', { count: files.length })}</span>
        {toCommit > 0 && <span className="text-etat-succes-texte">{t('setupView.toCommit', { count: toCommit })}</span>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {files.length === 0 ? <p className="px-4 py-2 text-ui text-muted-foreground">{t('setupView.emptyFolder')}</p> : rows(root, 0)}
      </div>
    </div>
  )
}
