// The projects being set up, and how far: read from what each setup declared, for the column of projects.
import { useEffect, useState } from 'react'
import type { Step } from '../../../../shared/flow'
import { stateAt, titlesUnder } from '../../../../shared/flowAt'
import type { Project } from '../../../../shared/types'
import { setupStage, type SetupStage } from '../../../../shared/mainSync'
import { SETUP_APPLIED } from '../setup/useSetup'
import { MAIN_UPDATED } from '@/lib/mainSync'
import { poll, useSteady } from '@/lib/poll'

/**
 * A setup under way: the share of its workflow's phases behind it, the step it stands at in words, and whether it is
 * over and only waits to be applied — then where its PR stands (`stage`, shared/mainSync.ts), the PR's link and the
 * branch it goes to.
 */
export type SetupUnderway = { share: number; step: string; ready: boolean; stage?: SetupStage; url?: string; base?: string }

/**
 * Each project whose setup follows a workflow and whose foundation isn't in its repository yet (not applied): how far
 * it is, the phases done over all of them, half of the one at work counted. Read again every few seconds.
 */
export function useSetupsUnderway(projects: Project[]): Map<string, SetupUnderway> {
  const [flows, setFlows] = useState<Step[]>([])
  const [underway, setUnderway] = useSteady(() => new Map<string, SetupUnderway>())
  useEffect(() => void window.atelier.workflows().then((w) => setFlows(w?.flows ?? [])), [])
  const paths = projects.map((p) => p.path).join('\n')
  useEffect(() => {
    if (flows.length === 0) return
    let alive = true
    const read = async (force = false): Promise<void> => {
      const next = new Map<string, SetupUnderway>()
      for (const path of paths.split('\n').filter(Boolean)) {
        // One project that can't be read leaves the others' state right.
        const got = await Promise.all([window.atelier.setupView.sketch(path), window.atelier.foundation(path)]).catch(() => null)
        if (!got) continue
        const [sketch, f] = got
        const flow = flows.find((x) => x.id === sketch.flow)
        if (!flow || !sketch.step || f.source === 'repo') continue
        if (sketch.done) {
          // Over: its PR to open, to merge, or main to bring up to date (the remote asked at most once a minute).
          const sync = await window.atelier.mainSync(path, force).catch(() => null)
          next.set(path, { share: 1, step: '', ready: true, stage: setupStage(sync), url: sync?.setup?.url ?? '', base: sync?.base ?? 'main' })
          continue
        }
        const done = flow.steps.filter((s) => stateAt(flow, s.id, sketch.step) === 'done').length
        const phase = flow.steps.find((s) => stateAt(flow, s.id, sketch.step) === 'current')
        next.set(path, { share: (done + 0.5) / flow.steps.length, step: [phase?.title ?? '', ...titlesUnder(flow, sketch.step)].filter(Boolean).join(' · '), ready: false })
      }
      if (alive) setUnderway(next)
    }
    const stop = poll(() => void read(), 5000)
    // Applied or brought up to date here: the remote asked again at once.
    const now = (): void => void read(true)
    window.addEventListener(SETUP_APPLIED, now)
    window.addEventListener(MAIN_UPDATED, now)
    return () => {
      alive = false
      stop()
      window.removeEventListener(SETUP_APPLIED, now)
      window.removeEventListener(MAIN_UPDATED, now)
    }
  }, [flows, paths])
  return underway
}
