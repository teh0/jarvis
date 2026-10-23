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
  neutral: 'text-etat-neutre-texte',
  active: 'text-etat-actif-texte',
  attention: 'text-etat-attention-texte',
  success: 'text-etat-succes-texte',
  danger: 'text-etat-danger-texte',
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
  const tone: Tone = muted ? 'neutral' : STATES[state].tone
  const hollow = state === 'todo' || state === 'pending'
  // Messenger's status jewel (langage.md, « Le bureau »): a glossy dot in the state's tone, a white glyph inside so it
  // reads without colour — ▶ at work, ! waiting on you, ✓ to review or done, × failed, – stopped; hollow, not begun.
  const glyph: Partial<Record<StateName, React.JSX.Element>> = {
    inProgress: <path d="M5.6 4.4 9.6 7 5.6 9.6Z" fill="#fff" />,
    active: <path d="M5.6 4.4 9.6 7 5.6 9.6Z" fill="#fff" />,
    waitingOnYou: <path d="M7 3.6v4.2M7 9.6v.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />,
    toReview: <path d="M4.6 7.2 6.4 9l3.2-3.6" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    done: <path d="M4.6 7.2 6.4 9l3.2-3.6" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
    error: <path d="M5 5l4 4M9 5 5 9" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />,
    stopped: <path d="M4.6 7h4.8" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />,
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden
      className={cn('shrink-0 overflow-visible', JEWEL_TONE[tone], state === 'waitingOnYou' && !still && !muted && 'etat-rebond', className)}
    >
      {hollow ? (
        <circle cx="7" cy="7" r="5.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
      ) : (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="rgb(0 0 0 / 0.18)" strokeWidth="1" />
          <ellipse cx="7" cy="4.4" rx="4" ry="2.4" fill="#fff" opacity="0.38" />
          {glyph[state]}
          {/* At work, a white arc goes round the jewel (Theo, 2026-10-24: « des icônes qui bougent pour montrer une activité »). */}
          {(state === 'active' || state === 'inProgress') && !still && !muted && (
            <circle className="etat-tourne" cx="7" cy="7" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="10 32" opacity="0.9" />
          )}
        </>
      )}
    </svg>
  )
}

/** The jewel's tones: the bureau's state colours. */
const JEWEL_TONE: Record<Tone, string> = {
  neutral: 'text-[var(--bureau-termine,#9aa5b1)]',
  active: 'text-[var(--bureau-actif,#2c6fc4)]',
  attention: 'text-[var(--bureau-attention,#e08a00)]',
  success: 'text-[var(--bureau-disponible,#3db53d)]',
  danger: 'text-[var(--bureau-danger,#d4472d)]',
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
