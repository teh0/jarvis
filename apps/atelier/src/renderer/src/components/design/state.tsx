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
/** Each state's shape, named after the cells it was drawn in until 2026-10-27; now round (`ROUND`). */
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
 * A state's icon: a round mark whose shape says the state — read without color (color blindness, black-and-white
 * screenshot). Only « active » lives: it breathes — Geist only animates what is working; still for whoever turned
 * motion off.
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
  // Round, as the shell's forms; « active » alone breathes, still where motion is held.
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden className={cn('shrink-0', ICON_TONE[tone], shape === 'glider' && !still && 'animate-pulse motion-reduce:animate-none', className)}>
      {ROUND[shape]}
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

/**
 * Each shape drawn round (Theo, 2026-10-27: the cells read « cubiques » beside Discord's forms): a ring, a half, a
 * ring round a dot, a disc; told apart without colour all the same.
 */
const ROUND: Record<Shape, React.ReactNode> = {
  seed: <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  row: (
    <>
      <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M7 4.25a2.75 2.75 0 0 1 0 5.5z" fill="currentColor" />
    </>
  ),
  ring: (
    <>
      <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="7" cy="7" r="1.6" fill="currentColor" />
    </>
  ),
  glider: <circle cx="7" cy="7" r="4.5" fill="currentColor" />,
  signal: (
    <>
      <circle cx="7" cy="7" r="5.75" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.45" />
      <circle cx="7" cy="7" r="3.5" fill="currentColor" />
    </>
  ),
  block: <circle cx="7" cy="7" r="5" fill="currentColor" />,
  cross: (
    <>
      <circle cx="7" cy="7" r="5" fill="currentColor" />
      <path d="M5.2 5.2l3.6 3.6M8.8 5.2l-3.6 3.6" stroke="var(--background)" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  slash: (
    <>
      <circle cx="7" cy="7" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M4.2 9.8l5.6-5.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
}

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
