import { useEffect, useState } from 'react'
import type { TrailEvent } from '../../../../shared/trail'
import { t } from '../../../../shared/i18n'

/**
 * What a ticket's sessions read, write and run, as they do it (main/trail.ts): the whole trail at opening,
 * then each call the moment it lands. `fresh` is when the page opened: what comes after is played, what
 * was there before is shown still.
 */
export function useTrail(id: string): { events: TrailEvent[]; since: number } {
  const [events, setEvents] = useState<TrailEvent[]>([])
  const [since] = useState(() => Date.now())
  useEffect(() => {
    const trail = window.atelier.trail
    if (!trail || !id) return
    let alive = true
    void trail.open(id).then((all) => alive && setEvents(all))
    const off = trail.onAdd((of, fresh) => of === id && setEvents((x) => [...x, ...fresh]))
    return () => {
      alive = false
      off()
      void trail.close(id)
    }
  }, [id])
  return { events, since }
}

/**
 * A command's result, in words (Theo, 2026-10-20: « le terminal qui parle »): the tests counted, a build's
 * verdict, the errors found; otherwise only whether it went. The raw output stays a click away.
 */
export function outcomeOf(c: { state?: 'running' | 'done' | 'failed'; output?: string }): { tone: 'running' | 'ok' | 'ko'; text: string } {
  if (c.state === 'running') return { tone: 'running', text: t('ticketStory.v2.director.running') }
  const out = c.output ?? ''
  const failed = c.state === 'failed'
  const n = (re: RegExp): number | null => {
    const all = [...out.matchAll(re)]
    return all.length ? Number(all[all.length - 1][1]) : null
  }
  // Gradle, XCTest, node:test (« # pass 2 », « ℹ fail 1 »), then the « N passed / N failed » most runners print (vitest, jest, pytest, cargo).
  const gradle = out.match(/(\d+) tests? completed(?:, (\d+) failed)?/)
  const xctest = out.match(/Executed (\d+) tests?, with (\d+) failures?/)
  const passed = gradle ? Number(gradle[1]) - Number(gradle[2] ?? 0) : xctest ? Number(xctest[1]) - Number(xctest[2]) : (n(/(?:#|ℹ) pass (\d+)/g) ?? n(/(\d+) passed/g))
  const broken = gradle ? Number(gradle[2] ?? 0) : xctest ? Number(xctest[2]) : (n(/(?:#|ℹ) fail (\d+)/g) ?? n(/(\d+) failed/g))
  if (broken) return { tone: 'ko', text: t('ticketStory.v2.director.testsFailed', { failed: broken, passed: passed ?? 0 }) }
  if (passed !== null) return { tone: failed ? 'ko' : 'ok', text: t('ticketStory.v2.director.testsPassed', { count: passed }) }
  const errors = n(/Found (\d+) errors?/g) ?? n(/(\d+) errors? generated/g)
  if (errors) return { tone: 'ko', text: t('ticketStory.v2.director.errors', { count: errors }) }
  if (/BUILD SUCCEEDED|BUILD SUCCESSFUL/.test(out) && !failed) return { tone: 'ok', text: t('ticketStory.v2.director.built') }
  if (/BUILD FAILED/.test(out)) return { tone: 'ko', text: t('ticketStory.v2.director.buildFailed') }
  return failed ? { tone: 'ko', text: t('ticketStory.v2.director.failed') } : { tone: 'ok', text: t('ticketStory.v2.director.done') }
}
