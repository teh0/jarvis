/**
 * A round of questions answered, as the session receives it: `header — question`, then `Réponse : …`, each
 * question blank-line apart. One format, written here and read here — the screens (a discussion, a ticket, a setup)
 * all go through it, never a regex of their own.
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

/**
 * What the person answered, out of the tool's result: without the lead the hook puts before it for the session
 * (main/draft.ts), and for words written instead of picking (`wroteInstead`), those words alone.
 */
export function answerOf(result: string): { reply: string; wrote: boolean } {
  // The hook's lead, in English since 2026-10-27; older transcripts carry it in French.
  const reply = result.replace(/^[\s\S]*?(?:answer, collected by [^:\n]+ in its interface: |recueillie par [^:\n]+ dans son interface : )/, '').trim()
  const wrote = /They wrote instead: « ([\s\S]*) »/.exec(reply)
  return wrote ? { reply: wrote[1].trim(), wrote: true } : { reply, wrote: false }
}

/**
 * Words written while a round of questions waits, instead of picking answers (Theo, 2026-10-17: interrupt the
 * questions to add details): what the session gets — an answer to some, a precision, or a question of
 * theirs, never taken for every answer. The chat and the phone send the same.
 */
export function wroteInstead(questions: AskedQuestion[], text: string): string {
  const asked = questions.map((x) => `${x.header ? `${x.header} — ` : ''}${x.question}`).join('\n')
  return `The person didn't pick answers to:\n${asked}\n\nThey wrote instead: « ${text} »\n\nIf it answers some questions, take it for those only. If it's a question or a precision, answer it first. Then ask again what is still open; never settle a question they didn't answer.`
}
