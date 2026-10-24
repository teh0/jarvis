import { useEffect, useState } from 'react'
import type { Ask } from '../../shared/entities'
import type { ChatItem } from '../../shared/chat'
import { EMPTY_SKETCH, type ProjectSketch } from '../../shared/sketch'
import { readReply } from '../../shared/reply'
import { targetOf, verbOf } from './ChatThread'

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

export type Answered = { header: string; question: string; answer: string; box?: string }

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
