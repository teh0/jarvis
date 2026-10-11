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
type Shape = 'dotted' | 'half' | 'threeQuarters' | 'spinning' | 'alert' | 'check' | 'cross' | 'slash'

export const STATES: Record<StateName, { word: string; tone: Tone; shape: Shape }> = {
  todo: { word: t('design.state.todo'), tone: 'neutral', shape: 'dotted' },
  inProgress: { word: t('design.state.inProgress'), tone: 'active', shape: 'half' },
  waitingOnYou: { word: t('design.state.waitingOnYou'), tone: 'attention', shape: 'alert' },
  toReview: { word: t('design.state.toReview'), tone: 'success', shape: 'threeQuarters' },
  pending: { word: t('design.state.pending'), tone: 'neutral', shape: 'dotted' },
  active: { word: t('design.state.active'), tone: 'active', shape: 'spinning' },
  error: { word: t('design.state.error'), tone: 'danger', shape: 'cross' },
  done: { word: t('design.state.done'), tone: 'success', shape: 'check' },
  stopped: { word: t('design.state.stopped'), tone: 'neutral', shape: 'slash' },
}

const ICON_TONE: Record<Tone, string> = {
  neutral: 'text-etat-neutre',
  active: 'text-etat-actif',
  attention: 'text-etat-attention',
  success: 'text-etat-succes',
  danger: 'text-etat-danger',
}

const TEXT_TONE: Record<Tone, string> = {
  neutral: 'text-etat-neutre-texte',
  active: 'text-etat-actif-texte',
  attention: 'text-etat-attention-texte',
  success: 'text-etat-succes-texte',
  danger: 'text-etat-danger-texte',
}

/**
 * A state's icon, drawn here rather than taken from Lucide: all nine share the
 * same 14 px circle, and only the inner shape changes. So states stay
 * distinguishable without color (color blindness, black-and-white screenshot).
 * Only "active" animates — Geist only animates what is working.
 */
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
  const { shape } = STATES[state]
  const tone: Tone = muted ? 'neutral' : STATES[state].tone
  const ring = <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
  const disc = <circle cx="7" cy="7" r="6.25" fill="currentColor" />
  let inner: React.ReactNode
  switch (shape) {
    case 'dotted':
      inner = (
        <circle
          cx="7"
          cy="7"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="2.2 1.95"
        />
      )
      break
    case 'half':
      inner = (
        <>
          {ring}
          <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill="currentColor" />
        </>
      )
      break
    case 'threeQuarters':
      inner = (
        <>
          {ring}
          <path d="M7 3.5 A3.5 3.5 0 1 1 3.5 7 L7 7 Z" fill="currentColor" />
        </>
      )
      break
    case 'spinning':
      inner = (
        <>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
          <path d="M7 1.5 A5.5 5.5 0 0 1 12.5 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
      break
    case 'alert':
      inner = (
        <>
          {disc}
          <path d="M7 3.9 V7.6" stroke="var(--background)" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="7" cy="9.9" r="0.9" fill="var(--background)" />
        </>
      )
      break
    case 'check':
      inner = (
        <>
          {disc}
          <path
            d="M4.4 7.2 L6.2 9 L9.7 5.2"
            fill="none"
            stroke="var(--background)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )
      break
    case 'cross':
      inner = (
        <>
          {disc}
          <path d="M5 5 L9 9 M9 5 L5 9" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
      break
    case 'slash':
      inner = (
        <>
          {ring}
          <path d="M4.6 9.4 L9.4 4.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
      break
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden
      className={cn('shrink-0', ICON_TONE[tone], shape === 'spinning' && 'animate-spin', className)}
    >
      {inner}
    </svg>
  )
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
  // No class merging here: "text-ui" and "text-etat-…" look alike enough for a
  // merge tool to drop one in favor of the other.
  const classes = [
    'inline-flex shrink-0 items-center gap-1.5 font-medium',
    large ? 'text-ui' : 'text-note',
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
