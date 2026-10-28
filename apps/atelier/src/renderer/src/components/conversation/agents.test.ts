// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { reportExcerpt } from './agents'

describe("a subagent's line once back", () => {
  it('says the first words of its report, past its status', () => {
    expect(reportExcerpt('Status: done\nProof: **12 files** counted')).toBe('12 files counted')
  })
  it("never says what Claude Code tells the session about a background launch", () => {
    const launched = 'Async agent launched successfully.\nagentId: a1aa15d4a12ee4951 (internal ID - do not mention to user. Use SendMessage with to: \'a1aa15d4a12ee4951\' to continue this agent.)\nThe agent is working in the background. You will be notified automatically when it completes.\noutput_file: /private/tmp/x/tasks/a1aa15d4a12ee4951.output'
    expect(reportExcerpt(launched)).toBe('')
  })
  it("skips the harness's notes around a real report", () => {
    expect(reportExcerpt('agentId: a1aa15d4a12ee4951 (internal ID - do not mention to user)\nTrois remarques, aucune bloquante.')).toBe('Trois remarques, aucune bloquante.')
  })
})
