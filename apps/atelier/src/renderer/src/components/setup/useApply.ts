import { useEffect, useRef, useState } from 'react'
import { advance, phaseOf, repoNameOf, repoNameProblem, rowsOf, type ApplyRow, type ApplyWay } from '../../../../shared/applySteps'
import { SETUP_APPLIED } from './useSetup'

type ApplyPreview = { commits: number; folders: string[]; dirty: boolean; base: string; remote: boolean }

/**
 * Applying the setup's changes, as its end page offers it: what goes, read at once — then the pull request on the
 * project's remote, or, a project with none, a new GitHub repository under an owner the person picks (or the setup kept
 * on the Mac). Each step is drawn live as the main process says it (shared/applySteps.ts); a failure stays on its step,
 * to try again.
 */
export function useApply(project: string, onApplied: (url: string) => void) {
  const [preview, setPreview] = useState<ApplyPreview | null>(null)
  // The owners a new repository can go to, the person's own account first; null while read.
  const [owners, setOwners] = useState<string[] | null>(null)
  const [owner, setOwner] = useState('')
  const [name, setName] = useState(() => repoNameOf(project.split('/').filter(Boolean).pop() ?? ''))
  const [visibility, setVisibility] = useState<'private' | 'public'>('private')
  const [way, setWay] = useState<ApplyWay | null>(null)
  const [rows, setRows] = useState<ApplyRow[]>([])
  // A step said it failed, as it said it: the call's answer doesn't say it a second time (read at once, not at the next render).
  const stepFailed = useRef(false)
  // A refusal said before any step began (the project unknown): under the card, not on a step.
  const [failure, setFailure] = useState('')
  const [url, setUrl] = useState('')

  const read = (): void =>
    void window.atelier.setupView.applyPreview(project).then((p) => {
      setPreview(p)
      if (!p.remote)
        void window.atelier.setupView.owners().then((l) => {
          setOwners(l)
          setOwner((o) => o || l[0] || '')
        })
    })
  useEffect(read, [project])
  useEffect(
    () =>
      window.atelier.setupView.onStep((p, e) => {
        if (p !== project) return
        if (e.state === 'failed') stepFailed.current = true
        setRows((r) => advance(r, e))
      }),
    [project],
  )

  const run = (w: ApplyWay): void => {
    if (w === 'publish' && (!owner || repoNameProblem(name))) return
    setWay(w)
    setRows(rowsOf(w))
    setFailure('')
    stepFailed.current = false
    const call = w === 'publish' ? window.atelier.setupView.publish(project, owner, name, visibility) : window.atelier.setupView.apply(project)
    void call.then((r) => {
      if (!r.ok) {
        // A refusal no step said: under the card, the steps as they were before it.
        if (!stepFailed.current) {
          setRows(rowsOf(w))
          setFailure(r.reason)
        }
        return
      }
      setRows((x) => x.map((row) => ({ ...row, state: 'done', reason: '' })))
      setUrl(r.url)
      onApplied(r.url)
      // The project leaves the column's « en création » at once, not at its next reading.
      window.dispatchEvent(new Event(SETUP_APPLIED))
    })
  }
  /** Back to the form after a failure, to change the owner or the name. */
  const edit = (): void => {
    setWay(null)
    setRows([])
    setFailure('')
  }

  // Launched, it runs until a step says otherwise.
  const said = phaseOf(rows)
  const phase = !way ? 'idle' : failure ? 'failed' : said === 'idle' ? 'running' : said
  return { preview, owners, owner, setOwner, name, setName, visibility, setVisibility, way, rows, phase, failure, url, run, edit, read }
}

export type Apply = ReturnType<typeof useApply>
