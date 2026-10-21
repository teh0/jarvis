/**
 * A round of questions answered, as the session receives it: « header — question », then « Réponse : … », each
 * question blank-line apart. One format, written here and read here — the screens (a discussion, a ticket, a setup)
 * and main (the factory) all go through it, never a regex of their own.
 */
export type AskedQuestion = { header?: string; question: string }

const MARK = 'Réponse : '

/** The text the session gets for a round: one block per question, its answer after its mark. */
export function formatReply(questions: AskedQuestion[], answers: Record<number, string> | string[]): string {
  return questions.map((q, k) => `${q.header || `Q${k + 1}`} — ${q.question}\n${MARK}${answers[k] ?? ''}`).join('\n\n')
}

/**
 * Each answer of a round, in its questions' order. An answer runs to the next question's own line — over blank
 * lines and paragraphs (named links, a long answer). A reply not in this format (the person's own words) gives none.
 */
export function readReply(reply: string): string[] {
  const marks = [...reply.matchAll(/(^|\n)R[ée]ponse\s*:\s*/g)].map((m) => ({ at: m.index + m[1].length, body: m.index + m[0].length }))
  return marks.map((m, k) => {
    const next = marks[k + 1]
    // The next answer's question is the line just before its mark.
    const end = next ? reply.lastIndexOf('\n', next.at - 2) : reply.length
    return reply.slice(m.body, Math.max(m.body, end)).trim()
  })
}

/** The answers in one line, or the reply itself when it isn't a round's. */
export function replyInOneLine(reply: string): string {
  const said = readReply(reply)
  return said.length ? said.map((x) => x.replace(/\s*\n\s*/g, ' ')).join(' · ') : reply.trim()
}
