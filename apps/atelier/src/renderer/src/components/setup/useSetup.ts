import { useEffect, useState } from 'react'
import type { Ask } from '../../../../shared/entities'
import type { ChatItem } from '../../../../shared/chat'
import { EMPTY_SKETCH, type ProjectSketch } from '../../../../shared/sketch'
import { doingOf, verbOf } from '@/components/conversation/tools'

/**
 * A project's setup session, as both its screens read it — the desktop's assistant and the full screen: the session
 * (started, or resumed), the questions waiting, where it stands in its workflow, what it changed in the repo.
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

  return { session, failure, asks, setAsks, sketch, changed, applied, setApplied, start, stop }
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
    // In words, never the command itself, which can run for lines (conversation/tools.ts, doingOf).
    if (c) doing = doingOf(c, cwd)
  } else if (tools?.kind === 'agent') doing = String((tools.call.input as Record<string, unknown>).description ?? '')
  return { said: said?.kind === 'ai' ? said.text : '', doing, helpers }
}

/** Said on the window when a setup was applied. */
export const SETUP_APPLIED = 'jarvis:setup-applied'
