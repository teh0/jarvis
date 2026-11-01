// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { AskWindow } from './window'
import type { PeekMood } from './peek'
import peekCss from './peek.css?raw'

afterEach(cleanup)

const open = (peek?: PeekMood): void =>
  void render(
    <AskWindow open onClose={() => undefined} title="Jarvis asks you" closeLabel="Later" peek={peek}>
      <p>What should we do?</p>
    </AskWindow>,
  )

/** The rules of one selector in the stylesheet, as written. */
const rule = (selector: string): string => peekCss.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? ''

describe('Jarvis peeking over the question window', () => {
  it('draws his face behind the card, his arms behind it and his hands in front of it', () => {
    open('read')
    const peek = document.querySelector('[data-peek]')
    expect(peek).not.toBeNull()
    expect(peek?.querySelector('.peek-body .agent-face')).not.toBeNull()
    expect(peek?.querySelectorAll('.peek-arm .peek-limb:not(.peek-limb-shade)')).toHaveLength(2)
    expect(peek?.querySelectorAll('.peek-hold .peek-palm')).toHaveLength(2)
    expect(peek?.getAttribute('aria-hidden')).toBe('true')
    // The card is the frame's inner surface, between his back pieces and his hands, the question inside it.
    expect(document.querySelector('.ask-peek > .z-1')?.textContent).toContain('What should we do?')
  })

  it('wears no glasses to read a question', () => {
    open('read')
    expect(document.querySelector('.peek-shades')).toBeNull()
  })

  it('is not there in a window that does not ask for him', () => {
    open()
    expect(document.querySelector('[data-peek]')).toBeNull()
    expect(document.querySelector('.ask-peek')).toBeNull()
  })

  it('plays its entrance once, only the reading going on', () => {
    for (const s of ['.peek-l .peek-limb', '.peek-r .peek-limb', '.peek-l .peek-hand', '.peek-r .peek-hand']) expect(rule(s)).not.toMatch(/infinite/)
    expect(rule('.peek-body')).toMatch(/peek-rise 2\.3s .* both, peek-read 8s ease-in-out 2\.5s infinite/)
    expect(rule('.peek-hold')).toMatch(/peek-squeeze 8s ease-in-out 3s infinite/)
  })

  it('stands still in place when motion is reduced: risen, arms drawn, hands on the card', () => {
    expect(peekCss).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.jarvis-peek \* \{ animation: none !important;/)
    // Without its moves, each piece rests on its last pose.
    expect(rule('.peek-body')).toMatch(/transform: translateY\(var\(--peek-rise\)\)/)
    expect(rule('.peek-limb')).toMatch(/stroke-dashoffset: 0/)
    expect(rule('.peek-palm')).not.toMatch(/opacity/)
  })

  it('pauses while the app window is hidden', () => {
    expect(peekCss).toMatch(/:root\[data-figures-hidden\] \.jarvis-peek \* \{ animation-play-state: paused !important; \}/)
  })
})
