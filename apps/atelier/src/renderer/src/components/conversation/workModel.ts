// What the line above the box says, read from the conversation's state: pure, so it is tested without a screen (working.tsx draws it).
import { categoryOf, type ChatItem, type ChatState, type ToolCall } from '../../../../shared/chat'
import { capitalize } from '../../../../shared/format'
import { t, type MessageKey } from '../../../../shared/i18n'
import { roleOf, type Role } from './roles'
import { agentWorking } from './agentModel'
import { roleThe } from './members'
import { shownTarget } from './tools'

/** What the work is, by its picture: a call's kind, the agents at work, the words being written, a thought. */
export type Kind = 'read' | 'search' | 'edit' | 'bash' | 'web' | 'tools' | 'agents' | 'writing' | 'thinking' | 'background'
/**
 * `said`: the sentence; `detail`: the call's target, when its row is not on screen; `ids`: the rows of the thread
 * that show this work (`data-live`), the way back to them; `roles`: the faces of the agents said; `agents`: theirs.
 */
export type Work = { kind: Kind; said: string; detail: string; ids: string[]; roles: Role[]; agents: AgentItem[] }
type AgentItem = Extract<ChatItem, { kind: 'agent' }>

const CALL_KIND: Record<ReturnType<typeof categoryOf>, Exclude<Kind, 'agents'>> = { read: 'read', search: 'search', edit: 'edit', bash: 'bash', web: 'web', jarvis: 'tools', other: 'tools' }
const isAgentCall = (c: ToolCall): boolean => c.name === 'Agent' || c.name === 'Task'

/**
 * What the line says, from the conversation's state — only what the thread does not already show on screen (Theo,
 * 2026-11-19: the agent's row and the line under it, « ça fait doublon »). `seen`: whether a row of the thread is in
 * view. The agents at work and out of view first (they outlast my turn); every one of them in view and me waiting on
 * them, nothing; then the call running (its target only when its row is out of view), the words I write, else a
 * thought. `voice`: a subagent's own thread, said in its name. Null: nothing to say.
 */
export function workOf(s: ChatState, cwd: string, voice = '', seen: (id: string) => boolean = () => false): Work | null {
  const working = voice ? [] : [...s.agents.values()].filter(agentWorking)
  const away = working.filter((a) => !seen(a.call.id))
  if (away.length > 0) {
    const tasks = away.map((a) => ({ role: roleOf(a.call.input.subagent_type), task: typeof a.call.input.description === 'string' ? a.call.input.description : '' }))
    return { kind: 'agents', said: agentsSaid(tasks), detail: '', ids: away.map((a) => a.call.id), roles: tasks.map((x) => x.role), agents: away }
  }
  // Its turn over, what it left running and will come back to (a command, the CI it watches): said, or it looks done.
  if (!s.busy && !voice && s.background.length > 0) {
    const n = s.background.length
    return { kind: 'background', said: n === 1 ? t('conversation.working.background') : t('conversation.working.backgroundMany', { count: n }), detail: n === 1 ? s.background[0].description : '', ids: [], roles: [], agents: [] }
  }
  if (!s.busy) return null
  const said = (kind: Exclude<Kind, 'agents'>): string => (voice ? `${capitalize(t('conversation.typing.one', { names: voice }))}…` : t(`conversation.working.${kind}`))
  const running = [...s.calls.values()].filter((c) => c.status === 'running')
  const call = running.findLast((c) => !isAgentCall(c))
  if (call) {
    const kind = CALL_KIND[categoryOf(call.name)]
    return { kind, said: said(kind), detail: seen(call.id) ? '' : shownTarget(call, cwd), ids: [call.id], roles: [], agents: [] }
  }
  // I wait on agents whose rows are all in view: they say it.
  if (working.length > 0 && running.some(isAgentCall)) return null
  if (s.streaming) return { kind: 'writing', said: said('writing'), detail: '', ids: [], roles: [], agents: [] }
  return { kind: 'thinking', said: said('thinking'), detail: '', ids: [], roles: [], agents: [] }
}

/**
 * The agents at work in one French sentence: « L'Enquêteur cartographie la vraie app Scannoo » — its task, an
 * infinitive, conjugated when it reads as French —, « Un agent code les écrans » for an agent of no role, « Le
 * Relecteur : review the payments » when the task does not conjugate, « 3 agents travaillent : coder les écrans,
 * écrire les tests, générer les icônes » for several.
 */
export function agentsSaid(agents: { role: Role; task: string }[]): string {
  if (agents.length > 1) {
    const tasks = agents.map((a) => lowerFirst(a.task.trim())).filter(Boolean)
    const head = t('conversation.working.agents', { count: agents.length })
    return tasks.length > 0 ? `${head} : ${tasks.join(', ')}` : head
  }
  const { role, task } = agents[0] ?? { role: 'agent', task: '' }
  const who = role === 'agent' ? t('conversation.working.someAgent') : capitalize(roleThe(role))
  const doing = conjugated(task.trim())
  if (doing) return `${who} ${doing}`
  return task.trim() ? `${who} : ${lowerFirst(task.trim())}` : capitalize(t('conversation.typing.one', { names: who }))
}

/** A word's first letter in lower case, unless the word is a name in capitals ('API', 'iOS' stays). */
const lowerFirst = (s: string): string => (/^\p{Lu}\p{Ll}/u.test(s) || /^\p{Lu}(\s|$)/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s)

/** The words that follow a French infinitive in a task, elided ones by their head (« l' »): what tells a French task from an English one. */
const NEXT = new Set(t('conversation.working.grammar.next').split(' '))
const follows = (word: string): boolean => NEXT.has(word.toLowerCase().replace(/^(\p{L}+)['’].*$/u, "$1'"))
/** A verb that does not follow the first group's rule, in the third person; '' when it is not one. */
function irregular(verb: string): string {
  const key = `conversation.working.grammar.verbs.${verb}`
  const said = t(key as MessageKey)
  return said === key ? '' : said
}

/**
 * A French task begun by an infinitive ('Cartographier la vraie app'), in the third person ('cartographie la vraie
 * app'): the irregular verbs by name, the first group by its rule (é or e before the last consonant becomes è, -oyer
 * and -uyer become -oie, -uie); '' when the task does not read as French or its verb is not known.
 */
export function conjugated(task: string): string {
  const [first = '', next = '', ...rest] = task.split(/\s+/)
  if (!/^\p{L}+$/u.test(first) || (next && !follows(next))) return ''
  const verb = first.toLowerCase()
  if (first !== verb && first !== capitalize(verb)) return ''
  const done = irregular(verb) || firstGroup(verb)
  return done ? [done, next, ...rest].filter(Boolean).join(' ') : ''
}

function firstGroup(verb: string): string {
  if (!verb.endsWith('er') || verb.length < 4) return ''
  if (/[ou]yer$/.test(verb)) return `${verb.slice(0, -3)}ie`
  const stem = verb.slice(0, -2)
  // The last é, or e, before one consonant (or one and its r, l) at the end of the stem: lever → lève, générer → génère, intégrer → intègre.
  const opened = /^(.*)[eé](ch|gn|[bcdfgjklmnpqrstvz][rl]?)$/u.exec(stem)
  if (opened && !(stem.at(-(opened[2].length + 1)) === 'e' && opened[2].length > 1)) return `${opened[1]}è${opened[2]}e`
  return `${stem}e`
}
