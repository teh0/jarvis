/**
 * A KEPT QUESTION (`ask` with `wait: false`): the session asks, carries on, and the person's answer comes back
 * later as a message (main/keptAnswers.ts). One format, written and read here: what the tool answers, what the
 * session is woken with, and how the chat finds the answer to show it on the question's card.
 */

/** What `ask` answers at once (mcp/server.mjs has the same words, with its card's id). */
const KEPT_RESULT = /^Asked(?: \(card ([\w-]+)\))?: the card waits for the person/

/** The tool's result is a kept question's: its card id, '' for one asked before the id was given; null otherwise. */
export function keptCardOf(result: string): string | null {
  const m = KEPT_RESULT.exec(result.trim())
  return m ? (m[1] ?? '') : null
}

const LEAD = 'The person answered your question (card '

/** The person's answers to kept questions, in one message to the session that asked them. In English: the AI reads it. */
export function keptWake(answers: { qid: string; answer: string }[]): string {
  return answers.map((a) => `${LEAD}${a.qid}):\n${a.answer.trim()}`).join('\n\n')
}

/** The answers a wake carries, by card: none in any other message. */
export function keptAnswersIn(text: string): { qid: string; answer: string }[] {
  const parts = text.split(/\n*The person answered your question \(card ([\w-]+)\):\n/)
  const out: { qid: string; answer: string }[] = []
  for (let k = 1; k + 1 < parts.length; k += 2) out.push({ qid: parts[k], answer: parts[k + 1].trim() })
  return out
}
