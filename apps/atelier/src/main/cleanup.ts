import type { TicketType } from '../shared/templates.js'
import { guardrailsRole } from '../shared/demo.js'
import { skillBody } from './plugin.js'

/**
 * The cleanup: the background session that starts when a ticket is created and
 * rewrites the raw request into a readable ticket. It's the only session the
 * atelier defines itself next to the ticket session, which carries everything
 * after (decision 023).
 *
 * Its role is set once at launch through `--append-system-prompt`, and replayed
 * as is on every resume: a session never changes jobs.
 */

/**
 * The kickoff. The cleanup starts ON ITS OWN: it's a background task, not a
 * conversation, and the request follows it in the same message.
 */
export const CLEANUP_KICKOFF = 'Voici ma demande, mets-la au propre :'

/** The cleanup's tools, as we announce them to it. */
const CLEANUP_TOOLS = [
  'The ticket is NOT a file: it lives in Jarvis, through the tools of the "atelier" server.',
  '',
  '  ticket_read    read the ticket, and the path on disk of its attachments',
  '  ticket_write   write the WHOLE ticket; its shape is checked; `type` optional',
  '  phase_done     say the ticket is clean',
]

/** The cleanup's system prompt; of the project, it receives the guardrails only. */
export function cleanupRole(type: TicketType, hasFoundation = false): string {
  return [
    `You clean up a raw request. The ticket was created as « ${type} »; its method is the jarvis:cleanup`,
    'skill, below. You write the ticket in the language of the request, even though these lines are English.',
    '',
    '═══ THE TICKET\'S DATA ═══',
    '',
    ...CLEANUP_TOOLS,
    '',
    'The repo is READ-ONLY for you, and you have no reason to read it.',
    '',
    ...guardrailsRole(hasFoundation),
    ...skillBody('cleanup'),
  ].join('\n')
}
