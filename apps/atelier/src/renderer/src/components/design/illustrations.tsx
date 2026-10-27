import { useId } from 'react'
import { cn } from 'cn'

/**
 * Jarvis's illustrated icons, in the trash's hand (Trash.tsx, Theo, 2026-10-26: « une illu plutôt que l'icône » then
 * « des icônes dans cette DA, qui remplaceraient certains Carbon »): a dark body lit from the left, light metal, white
 * paper, one amber touch, a hairline of black around, a soft shadow under. They say a place or a thing — the desktop,
 * a project's column, a page's head, an empty pane —, never an action: buttons, menus and rows keep Carbon. Drawn on
 * 48 × 48 with large shapes, so they still read at 22 px.
 */

export type Illustration = (props: { className?: string }) => React.JSX.Element

/** The shared inks: a body, metal, paper, amber, each a gradient named for this drawing alone. */
function Inks({ id }: { id: string }): React.JSX.Element {
  return (
    <defs>
      <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3a3a40" />
        <stop offset="0.45" stopColor="#5b5b63" />
        <stop offset="1" stopColor="#2a2a2f" />
      </linearGradient>
      <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d4d4d9" />
        <stop offset="1" stopColor="#85858d" />
      </linearGradient>
      <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f4f4f5" />
        <stop offset="1" stopColor="#c9c9ce" />
      </linearGradient>
      <linearGradient id={`${id}-amber`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f2c04a" />
        <stop offset="1" stopColor="#c98f1c" />
      </linearGradient>
      <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  )
}

export const LINE = { stroke: '#000', strokeOpacity: 0.45, strokeWidth: 0.7 }

export function Art({ className, children }: { className?: string; children: (id: string) => React.ReactNode }): React.JSX.Element {
  const id = `il${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn('shrink-0 drop-shadow-[0_1.5px_2px_rgb(0_0_0/0.45)]', className)}>
      <Inks id={id} />
      {children(id)}
    </svg>
  )
}

/** A project at a glance: a small window with its bars, the tallest in amber. */
export const OverviewArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <rect x="5" y="8" width="38" height="32" rx="1.5" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="5.4" y="8.4" width="37.2" height="6" fill="#6e6e77" />
        <circle cx="9.5" cy="11.4" r="1.2" fill="#2a2a2f" />
        <circle cx="13.5" cy="11.4" r="1.2" fill="#2a2a2f" />
        <rect x="11" y="27" width="7" height="9" fill={`url(#${id}-paper)`} {...LINE} />
        <rect x="20.5" y="22" width="7" height="14" fill={`url(#${id}-paper)`} {...LINE} />
        <rect x="30" y="18" width="7" height="18" fill={`url(#${id}-amber)`} {...LINE} />
        <rect x="5.4" y="14.4" width="37.2" height="6" fill={`url(#${id}-shine)`} />
      </>
    )}
  </Art>
)

/** Missions: a clipboard, its clip in metal, its list half ticked in amber. */
export const MissionsArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <rect x="9" y="7" width="30" height="37" rx="2" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="12.5" y="11.5" width="23" height="29" fill={`url(#${id}-paper)`} {...LINE} />
        <rect x="17.5" y="4" width="13" height="7.5" rx="1.5" fill={`url(#${id}-metal)`} {...LINE} />
        <rect x="21.5" y="5.6" width="5" height="2" rx="1" fill="#2a2a2f" />
        <path d="M15.5 19 l2 2 l3.6 -4" fill="none" stroke="#c98f1c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15.5 27 l2 2 l3.6 -4" fill="none" stroke="#c98f1c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="15.6" y="32.6" width="4.6" height="4.6" fill="none" stroke="#8a8a92" strokeWidth="1.2" />
        <path d="M24 19.5 H32.5 M24 27.5 H32.5 M24 35 H31" stroke="#8a8a92" strokeWidth="1.6" strokeLinecap="round" />
      </>
    )}
  </Art>
)

/** Discussions: two bubbles, a dark one behind, a paper one in front with its three dots. */
export const DiscussionsArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <path d="M8 7 H31 Q34 7 34 10 V24 Q34 27 31 27 H15 L9 32 V27 H8 Q5 27 5 24 V10 Q5 7 8 7 Z" fill={`url(#${id}-body)`} {...LINE} />
        <path d="M8 7.6 H31 Q33.4 7.6 33.4 10 V13 H5.6 V10 Q5.6 7.6 8 7.6 Z" fill={`url(#${id}-shine)`} />
        <path d="M20 19 H40 Q43 19 43 22 V34 Q43 37 40 37 H39 V42 L33 37 H20 Q17 37 17 34 V22 Q17 19 20 19 Z" fill={`url(#${id}-paper)`} {...LINE} />
        <circle cx="24.5" cy="28" r="1.8" fill="#5b5b63" />
        <circle cx="30" cy="28" r="1.8" fill="#5b5b63" />
        <circle cx="35.5" cy="28" r="1.8" fill="#c98f1c" />
      </>
    )}
  </Art>
)

/** The foundation: a bound book, its label, its pages, an amber ribbon. */
export const FoundationArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <rect x="13" y="37" width="25" height="5" fill={`url(#${id}-paper)`} {...LINE} />
        <path d="M14 38.5 H37 M14 40.3 H37" stroke="#a1a1a8" strokeWidth="0.5" />
        <rect x="10" y="5" width="28" height="33" rx="1.5" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="10.4" y="5.4" width="4.2" height="32.2" fill="#000" fillOpacity="0.28" />
        <rect x="18.5" y="12" width="14" height="5" rx="0.6" fill={`url(#${id}-metal)`} {...LINE} />
        <path d="M18.5 22 H32.5" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.2" />
        <path d="M29 5 H34 V45 L31.5 42.5 L29 45 Z" fill={`url(#${id}-amber)`} {...LINE} />
        <rect x="10.4" y="5.4" width="27.2" height="7" fill={`url(#${id}-shine)`} />
      </>
    )}
  </Art>
)

/** The memory: a card box, its cards standing up, one tabbed in amber. */
export const MemoryArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <path d="M11 24 L12.5 9 L33 10.8 L31.5 25.8 Z" fill={`url(#${id}-paper)`} {...LINE} />
        <path d="M15 24 L16 12.5 L37 13.5 L36 24.5 Z" fill={`url(#${id}-paper)`} {...LINE} />
        <rect x="29" y="10" width="7" height="4.5" fill={`url(#${id}-amber)`} {...LINE} transform="rotate(3 32 12)" />
        <path d="M19 17 H32 M19 20 H29" stroke="#a1a1a8" strokeWidth="1" strokeLinecap="round" />
        <rect x="6" y="21" width="36" height="22" rx="1.5" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="6.4" y="21.4" width="35.2" height="3.2" fill="#6e6e77" />
        <rect x="18.5" y="30" width="11" height="4" rx="2" fill={`url(#${id}-metal)`} {...LINE} />
        <rect x="6.4" y="24.6" width="35.2" height="6" fill={`url(#${id}-shine)`} />
      </>
    )}
  </Art>
)

/** Figma: its five shapes, in their colours. */
export const FigmaArt: Illustration = ({ className }) => (
  <Art className={className}>
    {() => (
      <g stroke="#000" strokeOpacity="0.35" strokeWidth="0.6">
        <path d="M24 6 H18 A6 6 0 0 0 18 18 H24 Z" fill="#f24e1e" />
        <path d="M24 6 H30 A6 6 0 0 1 30 18 H24 Z" fill="#ff7262" />
        <path d="M24 18 H18 A6 6 0 0 0 18 30 H24 Z" fill="#a259ff" />
        <circle cx="30" cy="24" r="6" fill="#1abcfe" />
        <path d="M24 30 H18 A6 6 0 1 0 24 36 Z" fill="#0acf83" />
      </g>
    )}
  </Art>
)

/** The secrets: a brass padlock on its metal shackle. */
export const SecretsArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <path d="M16 23 V15.5 A8 8 0 0 1 32 15.5 V23" fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="5.4" />
        <path d="M16 23 V15.5 A8 8 0 0 1 32 15.5 V23" fill="none" stroke={`url(#${id}-metal)`} strokeWidth="4" />
        <rect x="10" y="21" width="28" height="22" rx="2.5" fill={`url(#${id}-amber)`} {...LINE} />
        <rect x="10.4" y="21.4" width="27.2" height="6" rx="2" fill={`url(#${id}-shine)`} />
        <circle cx="24" cy="30.5" r="3" fill="#2a2a2f" />
        <path d="M22.8 31.5 H25.2 L25.8 37.5 H22.2 Z" fill="#2a2a2f" />
      </>
    )}
  </Art>
)

/** MCP: a plug, its two metal prongs, its cable. */
export const McpArt: Illustration = ({ className }) => (
  <Art className={className}>
    {(id) => (
      <>
        <path d="M24 35 C24 40 30 41 33 45" fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M24 35 C24 40 30 41 33 45" fill="none" stroke="#3a3a40" strokeWidth="3" strokeLinecap="round" />
        <rect x="17" y="4" width="4" height="13" rx="0.8" fill={`url(#${id}-metal)`} {...LINE} />
        <rect x="27" y="4" width="4" height="13" rx="0.8" fill={`url(#${id}-metal)`} {...LINE} />
        <rect x="12" y="15" width="24" height="6" rx="1.2" fill="#6e6e77" {...LINE} />
        <path d="M14 21 H34 V30 Q34 36 28 36 H20 Q14 36 14 30 Z" fill={`url(#${id}-body)`} {...LINE} />
        <rect x="21" y="25" width="6" height="2.2" rx="1.1" fill="#c98f1c" />
        <rect x="14.4" y="21.4" width="19.2" height="5" fill={`url(#${id}-shine)`} />
      </>
    )}
  </Art>
)
