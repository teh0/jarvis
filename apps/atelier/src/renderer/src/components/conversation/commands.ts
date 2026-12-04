// What a call did, read from its text alone, no AI: whether it only looked, whether it ran the tests and how they went,
// what came out of it. Pure, so it is tested without a screen (turnModel.ts and turnWork.tsx read it).
import type { ToolCall } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'

const s = (v: unknown): string => (typeof v === 'string' ? v : '')
const commandOf = (c: ToolCall): string => (c.name === 'Bash' ? s(c.input.command) : '')

/** The tools that only look. */
const LOOKING_TOOLS = ['Read', 'Grep', 'Glob', 'ToolSearch', 'LS', 'NotebookRead']

/**
 * A command that only reads, by its head word — and the words after it, for the ones that also write (`sed -i`, `git
 * branch -D`, `find -delete`). `cd`, `echo`, `pwd` say nothing and change nothing: they don't make a command an action.
 */
function readsOnly(part: string): boolean {
  const words = part.replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/, '').split(/\s+/).filter(Boolean)
  const [head = '', sub = ''] = words
  const has = (re: RegExp): boolean => words.slice(1).some((w) => re.test(w))
  switch (head) {
    case 'cd':
    case 'echo':
    case 'pwd':
    case 'cat':
    case 'head':
    case 'tail':
    case 'less':
    case 'grep':
    case 'egrep':
    case 'rg':
    case 'ag':
    case 'ls':
    case 'tree':
    case 'wc':
    case 'file':
    case 'stat':
    case 'which':
    case 'sort':
    case 'uniq':
    case 'cut':
    case 'tr':
    case 'nl':
    case 'diff':
    case 'basename':
    case 'dirname':
    case 'true':
      return true
    case 'sed':
      return !has(/^-[a-zA-Z]*i/) && !has(/^--in-place/)
    case 'find':
      return !has(/^-(delete|exec|execdir|ok|fprint)/)
    case 'git':
      if (['log', 'show', 'diff', 'status', 'blame', 'grep', 'rev-parse', 'ls-files', 'shortlog', 'describe'].includes(sub)) return true
      if (sub === 'branch') return !has(/^-(d|D|m|M|c|C|-delete|-move|-copy|-set-upstream)/) && words.length <= 3 && (words.length === 2 || /^-/.test(words[2]))
      if (sub === 'remote') return words.length === 2 || words[2] === '-v'
      return false
    case 'gh':
      return ['pr', 'run', 'issue', 'repo', 'release'].includes(sub) && ['view', 'checks', 'list', 'diff', 'status'].includes(words[2] ?? '')
  }
  return false
}

/**
 * Whether a call only looked (Theo, 2026-12-04: « J'ai exploré le code » in one line, every real step on its own): a
 * read, a search, or a command each of whose parts only reads. In doubt — a loop, a script, a subshell, a redirection
 * to a file — it's an action: a real step is never hidden. A failed call is never folded away either.
 */
export function explores(c: ToolCall): boolean {
  if (c.status === 'error') return false
  if (LOOKING_TOOLS.includes(c.name)) return true
  if (c.name !== 'Bash') return false
  // What is quoted is a pattern or a name, not a pipe nor a redirection: `grep "a\|b"` reads.
  const command = commandOf(c)
    .replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, 'Q')
    .replace(/\d?>&\d|\d?>\s*\/dev\/null/g, ' ')
  if (!command.trim() || /<<|\$\(|`|>|\bfor\b|\bwhile\b|\bif\b/.test(command)) return false
  return command.split(/\s*(?:&&|\|\||;|\||\n)\s*/).filter((p) => p.trim()).every((p) => readsOnly(p.trim()))
}

/** A command that runs the tests, by the common runners. */
const TESTS = /(?:^|[\s;&|(])(?:(?:pnpm|npm|yarn|bun)\s+(?:-\S+\s+)*(?:run\s+)?test\b|(?:npx\s+|pnpm\s+(?:exec\s+)?|bunx\s+)?(?:vitest|jest|pytest|playwright\s+test)\b|python3?\s+-m\s+pytest\b|cargo\s+test\b|go\s+test\b|flutter\s+test\b|xcodebuild\b[^|;&]*\btest\b|swift\s+test\b)/
export const runsTests = (c: ToolCall): boolean => c.name === 'Bash' && TESTS.test(commandOf(c))

/** How the tests went, as their runner printed it: how many passed and failed when it says so; null when they didn't run here (sent to the background). */
export function testResult(c: ToolCall): { ok: boolean; passed?: number; failed?: number } | null {
  if (!runsTests(c) || c.status === 'running' || /running in background/i.test(c.result)) return null
  const out = c.result
  const num = (re: RegExp, text = out): number | undefined => {
    const m = re.exec(text)
    return m ? Number(m[1]) : undefined
  }
  let passed: number | undefined
  let failed: number | undefined
  const xcode = /Executed (\d+) tests?, with (\d+) failures?/.exec(out)
  const flutter = /\+(\d+)(?: ~\d+)?(?: -(\d+))?: (?:All tests passed|Some tests failed)/.exec(out)
  // vitest and jest: their « Tests » line, not « Test Files » nor « Test Suites ».
  const tests = /^\s*Tests:?\s+(.+)$/m.exec(out)?.[1]
  if (xcode) [passed, failed] = [Number(xcode[1]) - Number(xcode[2]), Number(xcode[2])]
  else if (flutter) [passed, failed] = [Number(flutter[1]), Number(flutter[2] ?? 0)]
  else if (tests) [passed, failed] = [num(/(\d+) passed/, tests), num(/(\d+) failed/, tests)]
  else {
    // pytest « 79 passed, 2 failed », cargo « 79 passed; 0 failed »: the last summary printed.
    const last = [...out.matchAll(/(\d+) passed[,;]?(?:\s*(\d+) failed)?/g)].at(-1)
    if (last) [passed, failed] = [Number(last[1]), last[2] ? Number(last[2]) : num(/(\d+) failed/)]
  }
  return { ok: c.status !== 'error' && !failed, ...(passed !== undefined ? { passed } : {}), ...(failed ? { failed } : {}) }
}

/** Tests in a few words: « 79 tests ✓ », « 2 en échec », else ✓ or ✗. */
export function testWords(r: { ok: boolean; passed?: number; failed?: number }): string {
  if (r.failed) return t('chatView.outcome.testsFailed', { count: r.failed })
  if (!r.ok) return t('chatView.outcome.testsKo')
  return r.passed !== undefined ? t('chatView.outcome.testsPassed', { count: r.passed }) : t('chatView.outcome.testsOk')
}

const PR = /https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/(\d+)/

/**
 * What came out of a command that matters, at the end of its line: the tests' result, a build's time when it says it,
 * the branch a push sent, the PR it opened or merged. '' for the rest — what only looked stays silent. `danger`: it failed.
 */
export function outcomeOf(c: ToolCall): { text: string; danger: boolean } | null {
  if (c.name !== 'Bash' || c.status === 'running' || explores(c)) return null
  const command = commandOf(c)
  const tests = testResult(c)
  if (tests) return { text: testWords(tests), danger: !tests.ok }
  if (/\b(build|tsc|typecheck)\b/.test(command)) {
    const took = /\b(?:built|done|finished|compiled)\b[^\n]*?\bin (\d+(?:[.,]\d+)?\s?m?s)\b/i.exec(c.result)?.[1]
    if (c.status === 'error') return { text: t('chatView.outcome.buildKo'), danger: true }
    return { text: took ? t('chatView.outcome.builtIn', { duration: took }) : t('chatView.outcome.buildOk'), danger: false }
  }
  const pr = /\bgh\s+pr\s+(create|merge)\b/.exec(command)
  if (pr) {
    const n = PR.exec(c.result)?.[1] ?? /\bgh\s+pr\s+merge\s+(\d+)/.exec(command)?.[1]
    if (n) return { text: t(pr[1] === 'merge' ? 'chatView.outcome.prMerged' : 'chatView.outcome.pr', { number: n }), danger: c.status === 'error' }
  }
  if (/\bgit\s+push\b/.test(command) && c.status === 'done') {
    const branch = /->\s+(\S+)/.exec(c.result)?.[1] ?? /\bgit\s+push\b[^|;&]*?\s([\w./-]+)\s*(?:$|[|;&2])/.exec(command)?.[1]
    if (branch && branch !== 'origin') return { text: `→ ${branch}`, danger: false }
  }
  return null
}

/**
 * A failure's first lines, the ones that say what went wrong: from the first that names an error when one does (a
 * stack's frames come before it), without « Exit code 1 », three at most.
 */
export function errorLines(c: ToolCall): string[] {
  const lines = c.result
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() && !/^Exit code \d+$/.test(l.trim()))
  const said = lines.findIndex((l) => /\b\w*(?:error|exception)\b\s*:|\b(?:failed|denied|not found|unauthorized|refused|cannot|no such)\b/i.test(l))
  return lines.slice(Math.max(0, said)).slice(0, 3)
}
