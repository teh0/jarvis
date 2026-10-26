import { createContext, useContext } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'

/**
 * The atelier's CLOSED vocabulary of states. A state = an icon + a word + a
 * tone, never color alone (Primer StateLabel, Geist StatusDot). See
 * docs/design/langage.md, « États ».
 *
 * Two families that share the same drawing:
 * - a ticket's BOARD state (decision 010): todo, in progress, waiting on you,
 *   to review;
 * - the state of a SESSION, a stage or an agent, modeled on Linear's six
 *   session states: pending, active, waiting on you, error, done, stopped.
 *
 * Adding a state here is a language decision, not a screen detail.
 */
export type StateName =
  | 'todo'
  | 'inProgress'
  | 'waitingOnYou'
  | 'toReview'
  | 'pending'
  | 'active'
  | 'error'
  | 'done'
  | 'stopped'

type Tone = 'neutral' | 'active' | 'attention' | 'success' | 'danger'
/** Each state's cells on a 3 × 3 grid (Theo, 2026-10-16: icons « organiques, minimalistes,
 *  futuristes », in Jarvis's world of cells): a colony filling up — a seed, a row, a ring, a block. */
type Shape = 'seed' | 'row' | 'ring' | 'glider' | 'signal' | 'block' | 'cross' | 'slash'
export const STATES: Record<StateName, { word: string; tone: Tone; shape: Shape }> = {
  todo: { word: t('design.state.todo'), tone: 'neutral', shape: 'seed' },
  inProgress: { word: t('design.state.inProgress'), tone: 'active', shape: 'row' },
  waitingOnYou: { word: t('design.state.waitingOnYou'), tone: 'attention', shape: 'signal' },
  toReview: { word: t('design.state.toReview'), tone: 'success', shape: 'ring' },
  pending: { word: t('design.state.pending'), tone: 'neutral', shape: 'seed' },
  active: { word: t('design.state.active'), tone: 'active', shape: 'glider' },
  error: { word: t('design.state.error'), tone: 'danger', shape: 'cross' },
  done: { word: t('design.state.done'), tone: 'success', shape: 'block' },
  stopped: { word: t('design.state.stopped'), tone: 'neutral', shape: 'slash' },
}

const TEXT_TONE: Record<Tone, string> = {
  neutral: 'text-state-neutral-text',
  active: 'text-state-active-text',
  attention: 'text-state-attention-text',
  success: 'text-state-success-text',
  danger: 'text-state-danger-text',
}

/**
 * A state's icon: a 3 × 3 grid of cells, the state in which ones are lit — read without color (color
 * blindness, black-and-white screenshot). Only « active » lives: a glider churning on the spot — Geist
 * only animates what is working; still for whoever turned motion off.
 */
/**
 * Motion held still: « active » keeps its colour and its shape, without churning — one place moves on a
 * screen, where the work is done; everywhere else the state is only told (Theo, 2026-10-19: « on abuse
 * de ce loading, je ne sais pas où regarder »).
 */
export const StillMotion = createContext(false)

export function StateIcon({
  state,
  size = 14,
  muted = false,
  className,
}: {
  state: StateName
  size?: number
  /** in gray: a reminder, not where the state is read nor where you act on it */
  muted?: boolean
  className?: string
}): React.JSX.Element {
  const still = useContext(StillMotion)
  const { shape } = STATES[state]
  const tone: Tone = muted ? 'neutral' : STATES[state].tone
  // The cells of 2026-10-22, back from the bureau's glossy jewel (Theo, 2026-10-26: « il faut vraiment qu'on ait le
  // même design »).
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden className={cn('shrink-0', ICON_TONE[tone], className)}>
      {shape === 'glider' && still
        ? grid(GLIDER[0], 'still')
        : shape === 'glider'
          ? GLIDER.map((phase, k) => (
              <g key={k} className="state-glider" style={{ animationDelay: `${k * 0.18}s` }}>
                {grid(phase, `g${k}`)}
              </g>
            ))
          : grid(CELLS[shape])}
    </svg>
  )
}

const ICON_TONE: Record<Tone, string> = {
  neutral: 'text-state-neutral',
  active: 'text-state-active',
  attention: 'text-state-attention',
  success: 'text-state-success',
  danger: 'text-state-danger',
}

/** The lit cells of each shape, as [row, column]; the glider's four phases, living on the spot. */
const CELLS: Record<Exclude<Shape, 'glider'>, [number, number][]> = {
  seed: [[1, 1]],
  row: [[1, 0], [1, 1], [1, 2]],
  ring: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]],
  signal: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]],
  block: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  cross: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  slash: [[0, 2], [1, 1], [2, 0]],
}
const GLIDER: [number, number][][] = [
  [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 2], [1, 1], [1, 2], [2, 1]],
  [[0, 2], [1, 0], [1, 2], [2, 1], [2, 2]],
  [[0, 0], [1, 1], [1, 2], [2, 0], [2, 1]],
]

/** 3 cells of 4 with 1 between: the 14-unit square; the unlit ones barely there. */
const cell = (r: number, c: number, lit: boolean, key: string): React.JSX.Element => (
  <rect key={key} x={c * 5} y={r * 5} width="4" height="4" rx="0.8" fill="currentColor" opacity={lit ? 1 : 0.16} />
)
const grid = (lit: [number, number][], key = ''): React.JSX.Element[] =>
  [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => cell(r, c, lit.some(([a, b]) => a === r && b === c), `${key}${r}${c}`)))

/**
 * A state: icon + word. `showWord={false}` keeps only the icon, with the word
 * as a tooltip and for screen readers — for dense rows where the word is
 * already read elsewhere (a group's or a column's header).
 *
 * `muted` keeps the icon and the word but grays them. A state color shouts in
 * at most two places per screen: where the state is read (the ticket header, a
 * list's column) and where you act (the banner). Everywhere else — tabs,
 * properties, attempts, dock — the state is a reminder: same shape, same word,
 * in neutral (docs/design/langage.md, « Couleur »).
 */
export function StateLabel({
  state,
  showWord = true,
  label,
  large = false,
  ink = false,
  muted = false,
  className,
}: {
  state: StateName
  showWord?: boolean
  /** replaces the vocabulary word, to be more specific (« Actif · 2 agents ») */
  label?: string
  /** at interface size (13 px) rather than metadata size (12 px) */
  large?: boolean
  /** the word in ink rather than in the tone: a group header, which the icon alone is enough to tint */
  ink?: boolean
  /** in gray: a reminder of the state, asking for nothing (see above) */
  muted?: boolean
  className?: string
}): React.JSX.Element {
  const e = STATES[state]
  const text = label ?? e.word
  // No class merging here: "text-body" and "text-etat-…" look alike enough for a
  // merge tool to drop one in favor of the other.
  const classes = [
    'inline-flex shrink-0 items-center gap-1.5 font-medium',
    large ? 'text-body' : 'text-small',
    ink ? 'text-foreground' : TEXT_TONE[muted ? 'neutral' : e.tone],
    className ?? '',
  ].join(' ')
  return (
    <span
      className={classes}
      title={showWord ? undefined : text}
      role={showWord ? undefined : 'img'}
      aria-label={showWord ? undefined : text}
    >
      <StateIcon state={state} muted={muted} />
      {showWord && <span>{text}</span>}
    </span>
  )
}

/**
 * A PR's state on GitHub, told with the existing vocabulary rather than one
 * more state: open is work in progress with the reviewers; merged is done;
 * closed without merging is stopped.
 */
export function prStateOf(e: 'OPEN' | 'MERGED' | 'CLOSED' | ''): { state: StateName; word: string } {
  switch (e) {
    case 'MERGED':
      return { state: 'done', word: t('design.state.prMerged') }
    case 'CLOSED':
      return { state: 'stopped', word: t('design.state.prClosed') }
    default:
      return { state: 'inProgress', word: t('design.state.prOpen') }
  }
}
