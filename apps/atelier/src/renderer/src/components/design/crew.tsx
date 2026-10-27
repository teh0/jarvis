import { cn } from 'cn'
import { t, type MessageKey } from '../../../../shared/i18n'
import { Art, LINE, type Illustration } from './illustrations'

/**
 * Jarvis's crew (Theo, 2026-10-27: « on ne voit pas le sous-agent travailler », « la notion de cerveau principal et de
 * sous-agent peut tellement être exploitée », « l'agent de recherche du web en Spider-Man »): every subagent is a
 * member with a face, a name that says its trade and a colour, drawn in the trash's hand. A nod, never the hero: a
 * spider, a shield, a hammer belong to nobody — no costume, no logo, no name of a character.
 *
 * Its colour (`--crew`, a `--viz-*` step) tints its tile and its thread's rail, never its words (text keeps the inks);
 * its drawing has one part that moves (`.crew-move`), played once on a moment: it arrives, it acts, it's done.
 */

export type CrewId =
  | 'jarvis'
  | 'researcher'
  | 'reviewer'
  | 'implementer'
  | 'builder'
  | 'investigator'
  | 'planner'
  | 'demo'
  | 'release'
  | 'archivist'
  | 'scout'
  | 'helper'

/** One member: its drawing and its colour; its name is `crew.<id>.name`, its trade `crew.<id>.trade`. */
export type Member = { id: CrewId; art: Illustration; hue: string }

/** The member a subagent type is, as the Agent tool names it; anything else is a helper. */
export function crewOf(type: string | undefined): Member {
  const key = (type ?? '').toLowerCase().replace(/^jarvis:/, '')
  const id: CrewId =
    key === 'brain' ? 'jarvis'
    : key === 'foundation-updater' ? 'archivist'
    : key === 'explore' ? 'scout'
    : key in CREW ? (key as CrewId)
    : 'helper'
  return CREW[id]
}

export const crewName = (m: Member): string => t(`crew.${m.id}.name` as MessageKey)

// ── The drawings ──────────────────────────────────────────────────────────────

const HUE = { fill: 'var(--crew)' }

/** Jarvis: the logo's squares on a dark body, the one lit with the reactor's blue glow. */
const JarvisArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <rect x="6" y="6" width="36" height="36" rx="2" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="6.4" y="6.4" width="35.2" height="9" fill={`url(#${id}-shine)`} />
        <rect x="12" y="12" width="10" height="10" fill={`url(#${id}-paper)`} {...LINE} />
        <rect x="26" y="12" width="10" height="10" fill="#6e6e77" {...LINE} />
        <rect x="12" y="26" width="10" height="10" fill="#6e6e77" {...LINE} />
        <g className="crew-move">
          <rect x="24.5" y="24.5" width="13" height="13" fill="#5ec8ff" opacity="0.28" />
          <rect x="26" y="26" width="10" height="10" fill="#9fe0ff" {...LINE} />
          <rect x="28.5" y="28.5" width="5" height="5" fill="#fff" />
        </g>
      </>
    )}
  </Art>
)

/** The researcher: a spider down its thread, a web in the corner. */
const SpiderArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <g stroke="#a1a1a8" strokeWidth="0.7" fill="none" opacity="0.8">
          <path d="M4 4 L18 4 M4 4 L4 18 M4 4 L15 15" />
          <path d="M10 4 Q9 9 4 10 M15 4 Q13.5 13.5 4 15" />
        </g>
        <g className="crew-move">
          <path d="M28 0 V20" stroke="#c9c9ce" strokeWidth="1" />
          <g stroke="#55555d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M23 27 L16 22 L13 26" />
            <path d="M23 29 L14 29 L11 34" />
            <path d="M23 31 L16 35 L15 41" />
            <path d="M24 33 L20 39 L21 44" />
            <path d="M33 27 L40 22 L43 26" />
            <path d="M33 29 L42 29 L45 34" />
            <path d="M33 31 L40 35 L41 41" />
            <path d="M32 33 L36 39 L35 44" />
          </g>
          <ellipse cx="28" cy="33" rx="7" ry="8" fill={`url(#${id}-body)`} {...LINE} />
          <path d="M25.5 30 L30.5 30 L28 33.5 L30.5 37 L25.5 37 L28 33.5 Z" style={HUE} />
          <circle cx="28" cy="23.5" r="5" fill="#3a3a40" {...LINE} />
          <circle cx="26.2" cy="22.8" r="1.3" fill="#f4f4f5" />
          <circle cx="29.8" cy="22.8" r="1.3" fill="#f4f4f5" />
          <ellipse cx="26" cy="31" rx="3" ry="4" fill={`url(#${id}-shine)`} />
        </g>
      </>
    )}
  </Art>
)

/** The reviewer: a round shield, its rings, a tick at its heart. */
const ShieldArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <circle cx="24" cy="24" r="19" fill={`url(#${id}-metal)`} {...LINE} />
        <circle cx="24" cy="24" r="15" style={HUE} {...LINE} />
        <circle cx="24" cy="24" r="11" fill={`url(#${id}-paper)`} {...LINE} />
        <circle cx="24" cy="24" r="7" fill={`url(#${id}-body)`} {...LINE} />
        <path d="M20.6 24.2 L23 26.6 L27.6 21.6" fill="none" stroke="#f4f4f5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9 18 A16 16 0 0 1 30 7.5" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
      </g>
    )}
  </Art>
)

/** The implementer: a short-handled hammer, its strap in its colour. */
const HammerArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <rect x="21" y="18" width="6" height="26" rx="1" fill={`url(#${id}-body)`} {...LINE} />
        <path d="M21 36 H27 M21 39 H27" stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />
        <path d="M24 44 C 24 47 20 47 19 45" fill="none" style={{ stroke: 'var(--crew)' }} strokeWidth="1.6" strokeLinecap="round" />
        <rect x="8" y="5" width="32" height="15" rx="1.5" fill={`url(#${id}-metal)`} {...LINE} />
        <rect x="8.4" y="5.4" width="31.2" height="4.5" fill="#fff" opacity="0.35" />
        <rect x="8" y="5" width="4" height="15" fill="#000" opacity="0.12" />
        <rect x="36" y="5" width="4" height="15" fill="#000" opacity="0.12" />
        <rect x="21" y="20" width="6" height="3" style={HUE} />
      </g>
    )}
  </Art>
)

/** The builder: a wall, the brick it lays in its colour. */
const BricksArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <g {...LINE}>
          <rect x="5" y="34" width="18" height="8" fill={`url(#${id}-paper)`} />
          <rect x="25" y="34" width="18" height="8" fill={`url(#${id}-paper)`} />
          <rect x="5" y="24" width="8" height="8" fill="#85858d" />
          <rect x="15" y="24" width="18" height="8" fill={`url(#${id}-paper)`} />
          <rect x="35" y="24" width="8" height="8" fill="#85858d" />
          <rect x="5" y="14" width="18" height="8" fill={`url(#${id}-paper)`} />
        </g>
        <g className="crew-move">
          <rect x="25" y="14" width="18" height="8" style={HUE} {...LINE} />
          <rect x="25.4" y="14.4" width="17.2" height="2.6" fill="#fff" opacity="0.3" />
        </g>
      </>
    )}
  </Art>
)

/** The investigator: an ant, small enough to walk into the code. */
const AntArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <g stroke="#6e6e77" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M20 29 L14 35 L10 35.5" />
          <path d="M23 30 L22 37 L18 41" />
          <path d="M26 29 L31 36 L30 41" />
          <path d="M11 22 Q8 14 3 12" />
          <path d="M13 21 Q13 13 9 8" />
        </g>
        <ellipse cx="34" cy="27" rx="10" ry="8" fill={`url(#${id}-body)`} {...LINE} />
        <path d="M28.5 22 Q34 20.5 39.5 22.5" fill="none" style={{ stroke: 'var(--crew)' }} strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="22.5" cy="27" rx="5" ry="4.2" fill={`url(#${id}-body)`} {...LINE} />
        <circle cx="13" cy="24" r="6" fill={`url(#${id}-body)`} {...LINE} />
        <circle cx="11" cy="23" r="1.8" fill="#f4f4f5" />
        <ellipse cx="32" cy="24" rx="5" ry="2.4" fill={`url(#${id}-shine)`} />
      </g>
    )}
  </Art>
)

/** The planner: an eye in a ring of marks, that sees the ways ahead. */
const EyeArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <circle cx="24" cy="24" r="19" fill={`url(#${id}-body)`} {...LINE} />
        <circle cx="24" cy="24" r="15.5" fill="none" stroke={`url(#${id}-metal)`} strokeWidth="1.4" />
        <g stroke="#d4d4d9" strokeWidth="1.4" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, k) => {
            const a = (k * Math.PI) / 6
            return <path key={k} d={`M${24 + Math.cos(a) * 16.8} ${24 + Math.sin(a) * 16.8} L${24 + Math.cos(a) * 18.4} ${24 + Math.sin(a) * 18.4}`} />
          })}
        </g>
        <g className="crew-move">
          <path d="M10 24 Q24 12 38 24 Q24 36 10 24 Z" fill={`url(#${id}-paper)`} {...LINE} />
          <circle cx="24" cy="24" r="5.6" style={HUE} {...LINE} />
          <circle cx="24" cy="24" r="2.4" fill="#2a2a2f" />
          <circle cx="22.4" cy="22.4" r="1.1" fill="#fff" />
        </g>
      </>
    )}
  </Art>
)

/** The demo: a drone, four rotors and its eye, that goes and watches the app run. */
const DroneArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <path d="M12 14 L36 34 M36 14 L12 34" stroke="#3a3a40" strokeWidth="3" strokeLinecap="round" />
        {[
          [11, 13],
          [37, 13],
          [11, 35],
          [37, 35],
        ].map(([x, y]) => (
          <g key={`${x}${y}`}>
            <ellipse cx={x} cy={y} rx="8" ry="2.4" fill={`url(#${id}-metal)`} opacity="0.85" {...LINE} />
            <circle cx={x} cy={y} r="1.6" fill="#2a2a2f" />
          </g>
        ))}
        <rect x="16" y="17" width="16" height="14" rx="3" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="16.4" y="17.4" width="15.2" height="4.5" rx="2.5" fill={`url(#${id}-shine)`} />
        <circle cx="24" cy="26" r="3.6" style={HUE} {...LINE} />
        <circle cx="24" cy="26" r="1.5" fill="#2a2a2f" />
      </g>
    )}
  </Art>
)

/** The release: a rocket, its nose in its colour, a flame under. */
const RocketArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <path className="crew-flame" d="M20 38 Q24 48 28 38 Z" fill={`url(#${id}-amber)`} />
        <path d="M17 30 L11 38 L17 37 Z" fill={`url(#${id}-body)`} {...LINE} />
        <path d="M31 30 L37 38 L31 37 Z" fill={`url(#${id}-body)`} {...LINE} />
        <path d="M18 16 Q24 1 30 16 V38 H18 Z" fill={`url(#${id}-paper)`} {...LINE} />
        <path d="M18 16 Q24 1 30 16 Z" style={HUE} {...LINE} />
        <circle cx="24" cy="23" r="3.6" fill={`url(#${id}-body)`} stroke={`url(#${id}-metal)`} strokeWidth="1.4" />
        <rect x="18" y="33" width="12" height="5" fill="#85858d" {...LINE} />
        <path d="M19.5 17 V31" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    )}
  </Art>
)

/** The archivist: the foundation's book, a pen in its colour writing in it. */
const QuillArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <rect x="6" y="12" width="30" height="30" rx="1.5" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="10" y="15" width="24" height="24" fill={`url(#${id}-paper)`} {...LINE} />
        <path d="M13 21 H30 M13 25.5 H28 M13 30 H24" stroke="#a1a1a8" strokeWidth="1.2" strokeLinecap="round" />
        <g className="crew-move">
          <path d="M42 6 L27 31 L25 35 L28.5 32.5 L44 8 Z" style={HUE} {...LINE} />
          <path d="M27 31 L25 35 L28.5 32.5 Z" fill="#2a2a2f" />
        </g>
      </>
    )}
  </Art>
)

/** The scout: binoculars, for a quick look through the code. */
const BinocularsArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <rect x="20" y="14" width="8" height="8" fill="#6e6e77" {...LINE} />
        <rect x="7" y="10" width="14" height="22" rx="3" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="27" y="10" width="14" height="22" rx="3" fill={`url(#${id}-body)`} {...LINE} />
        <circle cx="14" cy="34" r="8" fill={`url(#${id}-metal)`} {...LINE} />
        <circle cx="34" cy="34" r="8" fill={`url(#${id}-metal)`} {...LINE} />
        <circle cx="14" cy="34" r="5" style={HUE} {...LINE} />
        <circle cx="34" cy="34" r="5" style={HUE} {...LINE} />
        <circle cx="12.5" cy="32.5" r="1.5" fill="#fff" opacity="0.8" />
        <circle cx="32.5" cy="32.5" r="1.5" fill="#fff" opacity="0.8" />
      </g>
    )}
  </Art>
)

/** A helper of no trade: a small robot head, its eyes in its colour. */
const RobotArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <g className="crew-move">
        <path d="M24 6 V12" stroke={`url(#${id}-metal)`} strokeWidth="2" />
        <circle cx="24" cy="6" r="2.4" style={HUE} {...LINE} />
        <rect x="9" y="12" width="30" height="26" rx="3" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="9.4" y="12.4" width="29.2" height="7" rx="2.5" fill={`url(#${id}-shine)`} />
        <rect x="13" y="20" width="22" height="11" rx="2" fill="#2a2a2f" />
        <rect x="16.5" y="23" width="5" height="5" style={HUE} />
        <rect x="26.5" y="23" width="5" height="5" style={HUE} />
        <rect x="5" y="20" width="4" height="10" rx="1" fill={`url(#${id}-metal)`} {...LINE} />
        <rect x="39" y="20" width="4" height="10" rx="1" fill={`url(#${id}-metal)`} {...LINE} />
      </g>
    )}
  </Art>
)

const CREW: Record<CrewId, Member> = {
  jarvis: { id: 'jarvis', art: JarvisArt, hue: 'var(--viz-1)' },
  researcher: { id: 'researcher', art: SpiderArt, hue: 'var(--viz-8)' },
  reviewer: { id: 'reviewer', art: ShieldArt, hue: 'var(--viz-1)' },
  implementer: { id: 'implementer', art: HammerArt, hue: 'var(--viz-7)' },
  builder: { id: 'builder', art: BricksArt, hue: 'var(--viz-2)' },
  investigator: { id: 'investigator', art: AntArt, hue: 'var(--viz-3)' },
  planner: { id: 'planner', art: EyeArt, hue: 'var(--viz-6)' },
  demo: { id: 'demo', art: DroneArt, hue: 'var(--viz-5)' },
  release: { id: 'release', art: RocketArt, hue: 'var(--viz-8)' },
  archivist: { id: 'archivist', art: QuillArt, hue: 'var(--viz-4)' },
  scout: { id: 'scout', art: BinocularsArt, hue: 'var(--viz-3)' },
  helper: { id: 'helper', art: RobotArt, hue: 'var(--viz-7)' },
}

export const CREW_LIST: Member[] = Object.values(CREW)

/** What a member's face plays, once: it arrives, it acts (a file changed, a page read), it's done, it failed. */
export type Moment = 'arrive' | 'act' | 'done' | 'fail' | null

/**
 * A member's face: its drawing on a square tile tinted with its colour. `moment` plays once (a new `key` plays it
 * again); `working` keeps a small blue dot at its corner, `done` a tick drawn there, `failed` a red one.
 */
export function CrewAvatar({
  member,
  size = 28,
  moment = null,
  state = 'idle',
  className,
}: {
  member: Member
  size?: number
  moment?: Moment
  state?: 'idle' | 'working' | 'done' | 'failed'
  className?: string
}): React.JSX.Element {
  const Drawing = member.art
  return (
    <span
      className={cn('crew relative inline-grid shrink-0 place-items-center', className)}
      data-who={member.id}
      data-moment={moment ?? undefined}
      style={{ width: size, height: size, ['--crew' as string]: member.hue }}
      title={crewName(member)}
    >
      <span className="crew-tile absolute inset-0" />
      <span className="absolute inset-0 grid place-items-center overflow-hidden">
        <Drawing className="crew-art size-[84%]" />
      </span>
      {state === 'working' && <span className="crew-badge crew-badge-working" />}
      {state === 'done' && (
        <svg viewBox="0 0 12 12" className="crew-badge crew-badge-done" aria-hidden>
          <path d="M3 6.2 L5.2 8.4 L9 4" pathLength={1} />
        </svg>
      )}
      {state === 'failed' && <span className="crew-badge crew-badge-failed" />}
    </span>
  )
}

/** The three dots of someone at work, as a chat shows someone typing. */
export function Typing({ className }: { className?: string }): React.JSX.Element {
  return (
    <span aria-hidden className={cn('crew-typing inline-flex items-center gap-[3px]', className)}>
      <span />
      <span />
      <span />
    </span>
  )
}
