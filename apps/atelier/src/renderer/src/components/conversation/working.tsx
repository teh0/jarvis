// What I am doing right now, above the box: the picture of the work, my sentence, the action under it.
import { categoryOf, type ChatState, type ToolCall } from '../../../../shared/chat'
import { capitalize, formatDuration } from '../../../../shared/format'
import { t } from '../../../../shared/i18n'
import { useNow } from '@/lib/useNow'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { AuthorAvatar, roleOf, roleThe } from '@/components/conversation/members'
import type { Role } from '@/components/conversation/roles'
import { agentWorking } from '@/components/conversation/agentModel'
import { shownTarget } from '@/components/conversation/tools'
import '@/components/ui/shimmer.css'
import './working.css'

/** What the work is, by its picture: a call's kind, the agents at work, the words being written, a thought. */
type Kind = 'read' | 'search' | 'edit' | 'bash' | 'web' | 'tools' | 'agents' | 'writing' | 'thinking'
type Work = { kind: Kind; said: string; detail: string; role?: Role }

/** The works drawn by a face (mine, an agent's) rather than a picture: no stage around it. */
const FACES = new Set<Kind>(['thinking', 'tools', 'agents'])

const CALL_KIND: Record<ReturnType<typeof categoryOf>, Exclude<Kind, 'agents'>> = { read: 'read', search: 'search', edit: 'edit', bash: 'bash', web: 'web', jarvis: 'tools', other: 'tools' }

/**
 * What the conversation shows at work, read from its state: the agents at work first (they outlast my turn), then the
 * call running, then the words I write, else a thought. `voice`: a subagent's own thread, said in its name. Null at rest.
 */
export function workOf(s: ChatState, cwd: string, voice = ''): Work | null {
  const agents = voice ? [] : [...s.agents.values()].filter(agentWorking)
  if (agents.length > 0) {
    const roles = [...new Set(agents.map((a) => roleOf(a.call.input.subagent_type)))]
    const names = roles.map(roleThe)
    const joined = names.length > 1 ? `${names.slice(0, -1).join(', ')}${t('conversation.typing.and')}${names.at(-1)}` : names[0]
    const task = agents.at(-1)?.call.input.description
    return { kind: 'agents', role: roles.at(-1), said: `${capitalize(t(names.length > 1 ? 'conversation.typing.many' : 'conversation.typing.one', { names: joined }))}…`, detail: typeof task === 'string' ? task : '' }
  }
  if (!s.busy) return null
  const said = (kind: Exclude<Kind, 'agents'>): string => (voice ? `${capitalize(t('conversation.typing.one', { names: voice }))}…` : t(`conversation.working.${kind}`))
  const call = [...s.calls.values()].findLast((c: ToolCall) => c.status === 'running' && c.name !== 'Agent' && c.name !== 'Task')
  if (call) {
    const kind = CALL_KIND[categoryOf(call.name)]
    return { kind, said: said(kind), detail: shownTarget(call, cwd) }
  }
  if (s.streaming) return { kind: 'writing', said: said('writing'), detail: '' }
  return { kind: 'thinking', said: said('thinking'), detail: '' }
}

/**
 * What I am doing, just above the box (langage.md, 'La conversation'), in the vocabulary of a setup's line
 * (setup/setupLive.tsx): a small picture of the work itself — the sheet read line by line, the lens that passes, the line
 * being written, the terminal's lines going up, the globe that turns, the faces of the agents at work —, then my
 * sentence in the first person, shimmering, and under it the action in mono grey; how long the turn has run at the
 * right. Its strip keeps its height at rest, so the box never moves. Nothing while a question waits.
 */
export function WorkingLine({ s, cwd = '', voice = '', hidden = false }: { s: ChatState; cwd?: string; /** a subagent's thread: whose work it is ('le Chercheur') */ voice?: string; hidden?: boolean }): React.JSX.Element {
  const work = hidden ? null : workOf(s, cwd, voice)
  // The turn's start: the words that began it.
  const since = !voice && s.busy ? s.items.findLast((i) => i.kind === 'you')?.at : undefined
  const now = useNow(!!since)
  const elapsed = since ? now - Date.parse(since) : 0
  return (
    <div className="flex h-9 shrink-0 items-center px-4" role="status">
      {work && (
        <div className="working-line flex w-full min-w-0 items-center gap-2.5">
          <span key={work.kind} className="working-art" data-face={FACES.has(work.kind) || undefined} aria-hidden>
            <WorkArt work={work} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span key={work.said} className="working-swap shimmer-text truncate text-sm leading-4.5 font-medium">
              {work.said}
            </span>
            {work.detail && (
              <span key={work.detail} className="working-swap truncate font-mono text-xs leading-4 text-faint">
                {work.detail}
              </span>
            )}
          </span>
          {elapsed >= 1000 && <span className="shrink-0 font-mono text-xs text-faint tabular-nums">{formatDuration(elapsed)}</span>}
        </div>
      )}
    </div>
  )
}

/** A line of the pictures: a rounded bar of the paper's ink. */
const Bar = ({ x, y, w, k = 0, className = 'wa-line' }: { x: number; y: number; w: number; /** its turn, for what comes one line after the other */ k?: number; className?: string }): React.JSX.Element => (
  <rect className={className} x={x} y={y} width={w} height="2" rx="1" style={{ '--k': k } as React.CSSProperties} />
)

/** The picture of a work, drawn in the app's inks in a 40 × 28 box, one touch of accent at most; still on its telling moment under reduced motion. */
function WorkArt({ work }: { work: Work }): React.JSX.Element {
  if (work.kind === 'thinking' || work.kind === 'tools') return <JarvisMark size={24} working />
  if (work.kind === 'agents') return <AuthorAvatar author={{ kind: 'agent', role: work.role ?? 'agent', model: '' }} size={24} working />
  return (
    <svg viewBox="0 0 40 28" width="40" height="28">
      {work.kind === 'read' && (
        // The sheet, its lines read one after the other under the band.
        <>
          <rect className="wa-paper" x="11" y="3" width="18" height="22" rx="2" />
          <rect className="wa-band" x="12.5" y="5.5" width="15" height="4" rx="1" />
          {[13, 9, 11, 7, 12].map((w, k) => (
            <Bar key={k} x={14} y={6.5 + k * 3.6} w={w} />
          ))}
        </>
      )}
      {work.kind === 'search' && (
        // Lines of code, and the lens passing over them.
        <>
          {[22, 16, 24, 12].map((w, k) => (
            <Bar key={k} x={7} y={7 + k * 4.5} w={w} />
          ))}
          <g className="wa-lens">
            <circle className="wa-glass" cx="12" cy="13" r="5" />
            <path className="wa-handle" d="M15.6 16.6l3.6 3.6" />
          </g>
        </>
      )}
      {work.kind === 'edit' && (
        // Lines already there, and the one being written, its caret at its end.
        <>
          {[20, 14, 24].map((w, k) => (
            <Bar key={k} x={7} y={6 + k * 4.5} w={w} />
          ))}
          <g className="wa-typing">
            <Bar x={7} y={19.5} w={22} className="wa-line wa-strong" />
          </g>
          <rect className="wa-caret" x="7" y="18" width="1.6" height="5" rx="0.6" />
        </>
      )}
      {work.kind === 'bash' && (
        // The terminal: its prompt, its lines going up.
        <>
          <rect className="wa-well" x="5" y="3" width="30" height="22" rx="2" />
          <svg x="5" y="3" width="30" height="22" overflow="hidden">
            <g className="wa-scroll">
              {[16, 10, 20, 13, 18, 8, 16, 10, 20, 13].map((w, k) => (
                <Bar key={k} x={7} y={4 + k * 4} w={w} className={k % 5 === 0 ? 'wa-line wa-strong' : 'wa-line'} />
              ))}
            </g>
          </svg>
          <path className="wa-prompt" d="M8 19.5l2 1.5-2 1.5" />
        </>
      )}
      {work.kind === 'web' && (
        // The globe turning.
        <>
          <circle className="wa-glass" cx="20" cy="14" r="9" />
          <path className="wa-handle" d="M11 14h18" />
          <ellipse className="wa-meridian" cx="20" cy="14" rx="4.5" ry="9" />
        </>
      )}
      {work.kind === 'writing' && (
        // My bubble, its lines written one after the other.
        <>
          <rect className="wa-paper" x="5" y="4" width="30" height="20" rx="3" />
          {[20, 24, 12].map((w, k) => (
            <Bar key={k} x={9} y={8.5 + k * 4.5} w={w} k={k} className="wa-line wa-write" />
          ))}
        </>
      )}
    </svg>
  )
}
