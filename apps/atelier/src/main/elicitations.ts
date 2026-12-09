import type { ElicitationRequest, ElicitationResult } from '@anthropic-ai/claude-agent-sdk'
import { contentOf, fieldsOf, labelOf, type ElicitAction, type ElicitCall, type ElicitValues, type Elicitation } from '../shared/elicitation.js'

/**
 * The MCP servers' requests the chats' sessions wait on (shared/elicitation.ts): kept until the person answers on their
 * card, or until the request is withdrawn — its signal aborted, its conversation stopped —; then the card leaves and
 * the server gets the answer. Nothing is kept on disk: a request lives as long as the tool call that made it.
 */

/** Where a request comes from: its chat, its session, its server's site. */
export type ElicitWhere = { key: string; session: string; site: string }

/** `done`: a URL request's id, by which its server says it is complete. */
type Pending = { card: Elicitation; done: string; settle: (r: ElicitationResult) => void }

/** `changed`: the list changed — the windows read it again. */
export function elicitations(changed: () => void = () => undefined) {
  let seq = 0
  const pending = new Map<number, Pending>()
  /** The request ends: its card leaves, the server gets `result`. */
  const end = (id: number, result: ElicitationResult): boolean => {
    const p = pending.get(id)
    if (!p) return false
    pending.delete(id)
    p.settle(result)
    changed()
    return true
  }

  return {
    /** A request from a server (`call`: the tool call that asks, its statement): a card until it is answered or withdrawn. Never null — a null leaves the server hanging. */
    ask(where: ElicitWhere, req: ElicitationRequest, signal: AbortSignal, call: ElicitCall | null = null): Promise<ElicitationResult> {
      if (signal.aborted) return Promise.resolve({ action: 'cancel' })
      const id = ++seq
      const url = req.mode === 'url'
      const card: Elicitation = {
        id,
        ...where,
        server: req.serverName,
        label: labelOf(req.serverName, req.displayName),
        mode: url ? 'url' : 'form',
        title: req.title ?? '',
        description: req.description ?? '',
        message: req.message ?? '',
        url: url ? (req.url ?? '') : '',
        fields: url ? [] : fieldsOf(req.requestedSchema),
        call,
        created_at: new Date().toISOString(),
      }
      return new Promise((resolve) => {
        // Withdrawn (the tool call stopped, the server gave up): the card leaves, the answer goes nowhere.
        const withdrawn = (): void => void end(id, { action: 'cancel' })
        signal.addEventListener('abort', withdrawn, { once: true })
        const settle = (r: ElicitationResult): void => {
          signal.removeEventListener('abort', withdrawn)
          resolve(r)
        }
        pending.set(id, { card, done: url && req.elicitationId ? `${req.serverName}\u0000${req.elicitationId}` : '', settle })
        changed()
      })
    },
    list: (): Elicitation[] => [...pending.values()].map((p) => p.card),
    /**
     * The person's answer on a card. An accept sends the form's values in their types; one with a field missing or
     * wrong, or on a form the card couldn't draw, sends nothing and the card stays.
     */
    answer(id: number, action: ElicitAction, values: ElicitValues = {}): boolean {
      const p = pending.get(id)
      if (!p) return false
      if (action !== 'accept') return end(id, { action })
      const fields = p.card.fields
      if (fields === null) return false
      if (fields.length === 0) return end(id, { action: 'accept' })
      const out = contentOf(fields, values)
      return 'content' in out ? end(id, { action: 'accept', content: out.content }) : false
    },
    /** The server says a URL request is done (`elicitation_complete`): accepted, its card leaves. */
    completed(server: string, elicitationId: string): void {
      for (const p of [...pending.values()]) if (p.done && p.done === `${server}\u0000${elicitationId}`) end(p.card.id, { action: 'accept' })
    },
    /** A conversation stopped or closed: its requests end with it. */
    dropOf(key: string): void {
      for (const p of [...pending.values()]) if (p.card.key === key) end(p.card.id, { action: 'cancel' })
    },
  }
}
