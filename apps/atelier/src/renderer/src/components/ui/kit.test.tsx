// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { StateDot } from './state-dot'
import { Count, Pill } from './pill'
import { JarvisMark } from './jarvis-mark'
import { AgentFace } from './agent-face'
import { AgentFigure, FIGURE_END, FIGURE_STATES } from './agent-figure'
import figureCss from './agent-figure.css?raw'
import { ROLES as MEMBERS } from '@/components/conversation/roles'
import { ModelFrame } from './model-frame'
import { Avatar } from './avatar'
import { Milestones, Progress, ProgressRing, ShareBar, Steps } from './progress'
import { Gauge, Meter } from './gauge'
import { Button } from './button'
import { Kbd, Shortcut } from './kbd'
import { Pressable } from './pressable'
import { Tabs } from './tabs'
import { Swatches } from './swatches'
import { Dialog, DialogSheet } from './dialog'
import { MediaViewer, type Media } from './media-viewer'
import { EmptyState } from './empty-state'
import { Row, rowStates } from './row'
import { Book } from './icons'
import { Tooltip } from './tooltip'
import { Card } from './card'
import { AreaChart, smoothPath } from './area-chart'
import { PageHeader, SectionHeader } from './section-header'
import { Plate } from './plate'
import { Input, InputFrame } from './input'
import { Textarea } from './textarea'
import { Mention } from './mention'
import { AttachmentCard } from './attachment'
import { ReplyLine } from './reply-line'

afterEach(cleanup)

const PALETTE = /^(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+$|^(?:black|white)$/
const COLOUR_UTILITY = /^(?:bg|text|border(?:-[trblxy])?|ring|fill|stroke|outline|divide|from|to|via|shadow|decoration|accent|caret)-(.+)$/

/** Every colour a piece paints that is not a role: Tailwind's palette, an arbitrary value, a colour written in a style. */
function nonRoles(root: Element): string[] {
  const found: string[] = []
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const token of (el.getAttribute('class') ?? '').split(/\s+/)) {
      const utility = token.split(':').at(-1)?.replace(/^!/, '').replace(/\/\d+$/, '') ?? ''
      const m = COLOUR_UTILITY.exec(utility)
      if (m && (PALETTE.test(m[1]) || /^\[(?:#|rgb|hsl|oklch|oklab|color-mix|var\()/.test(m[1]))) found.push(token)
    }
    const style = el.getAttribute('style') ?? ''
    for (const [, value] of style.matchAll(/(?:color|background|fill|stroke)[\w-]*:\s*([^;]+)/g)) if (!/^var\(--[\w-]+\)$/.test(value.trim())) found.push(value.trim())
  }
  return found
}

describe('StateDot', () => {
  it('draws a dot of its state, hidden from screen readers, in roles only', () => {
    const { container } = render(<StateDot state="attention" size="md" />)
    const dot = container.firstElementChild as HTMLElement
    expect(dot.getAttribute('aria-hidden')).toBe('true')
    expect(dot.className).toContain('bg-warning')
    expect(dot.className).toContain('size-2')
    expect(nonRoles(container)).toEqual([])
  })

  it('pulses only when asked', () => {
    const { container, rerender } = render(<StateDot state="active" />)
    expect(container.innerHTML).not.toContain('animate-pulse')
    rerender(<StateDot state="active" pulse />)
    expect(container.innerHTML).toContain('animate-pulse')
  })
})

describe('Pill', () => {
  it('says its word in a hairline, the tone carried by its dot when asked, by its ink otherwise', () => {
    const { container, getByText, rerender } = render(<Pill tone="attention" dot>T'attend</Pill>)
    expect(getByText("T'attend").className).toContain('border-subtle')
    expect(getByText("T'attend").className).not.toContain('text-warning-text')
    expect(container.querySelector('[data-state="attention"]')).not.toBeNull()
    expect(nonRoles(container)).toEqual([])
    rerender(<Pill tone="attention">T'attend</Pill>)
    expect(getByText("T'attend").className).toContain('text-warning-text')
  })

  it('has no dot unless asked, nor on a plain tag', () => {
    const { container } = render(<><Pill tone="success">Recommandé</Pill><Pill tone="plain" dot>~/jarvis</Pill></>)
    expect(container.querySelector('[data-state]')).toBeNull()
    expect(nonRoles(container)).toEqual([])
  })

  it('says a phase at work in the phase\'s colour, without a dot', () => {
    const { container, getByText } = render(<Pill tone="review" dot>Relecture</Pill>)
    expect(getByText('Relecture').className).toContain('border-subtle')
    expect(getByText('Relecture').className).toContain('text-phase-review')
    expect(container.querySelector('[data-state]')).toBeNull()
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Count', () => {
  it('shows nothing at zero, 99+ past 99 in red', () => {
    expect(render(<Count n={0} tone="alert" />).container.innerHTML).toBe('')
    const { getByText, container } = render(<Count n={120} tone="alert" />)
    expect(getByText('99+').className).toContain('bg-danger')
    expect(nonRoles(container)).toEqual([])
  })

  it('shows a quiet zero only when asked', () => {
    expect(render(<Count n={0} />).container.innerHTML).toBe('')
    expect(render(<Count n={0} zero />).container.textContent).toBe('0')
  })
})

describe('JarvisMark', () => {
  it('draws a face on a shell cut in one part per member of the team, in roles only', () => {
    const { container } = render(<JarvisMark size={40} />)
    const svg = container.querySelector('svg') as SVGElement
    expect(svg.getAttribute('width')).toBe('40')
    expect(svg.querySelectorAll('.agent-face-slice')).toHaveLength(9)
    expect(svg.querySelectorAll('.agent-face-eyes')).toHaveLength(2)
    expect(svg.hasAttribute('data-working')).toBe(false)
    expect(nonRoles(container)).toEqual([])
  })

  it('turns while working, and two marks never share their gradients', () => {
    const { container } = render(<><JarvisMark size={20} working /><JarvisMark size={20} /></>)
    const [a, b] = container.querySelectorAll('svg')
    expect(a.hasAttribute('data-working')).toBe(true)
    expect(a.querySelector('linearGradient')?.id).not.toBe(b.querySelector('linearGradient')?.id)
  })
})

describe('AgentFace', () => {
  const FACE = { eyes: 'M7 11a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', lines: 'M10 15h4' }
  it('draws its expression on the screen, haloed, its eyes apart to blink, in roles only', () => {
    const { container } = render(<AgentFace face={FACE} tint="var(--chart-5)" size={40} />)
    const svg = container.querySelector('svg') as SVGElement
    expect(svg.getAttribute('width')).toBe('40')
    expect(svg.querySelectorAll('.agent-face-eyes')).toHaveLength(2)
    expect(svg.querySelectorAll('.agent-face-lines')).toHaveLength(2)
    expect(svg.style.getPropertyValue('--face-tint')).toBe('var(--chart-5)')
    expect(nonRoles(container)).toEqual([])
  })

  it('draws the same at any size, and two faces never share their gradients', () => {
    const { container } = render(<><AgentFace face={FACE} tint="var(--chart-5)" size={16} /><AgentFace face={{ lines: 'M10 15h4' }} tint="var(--chart-7)" size={16} /></>)
    const [a, b] = container.querySelectorAll('svg')
    expect(a.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(b.querySelector('.agent-face-eyes')).toBeNull()
    expect(a.querySelector('linearGradient')?.id).not.toBe(b.querySelector('linearGradient')?.id)
  })
})

describe('AgentFigure', () => {
  /** What each role works with: the prop its work state draws. */
  const PROP = {
    researcher: '.fig-magnifier',
    planner: '.fig-marker',
    builder: '.fig-hammer',
    implementer: '.fig-screen-light',
    reviewer: '.fig-spyglass .fig-eye',
    investigator: '.fig-bang',
    demo: '.fig-board',
    'foundation-updater': '.fig-carry',
    release: '.fig-flight .fig-rocket',
  } as const

  it('is each role\'s own face with two arms, in each of its four states, in roles only', () => {
    for (const role of MEMBERS)
      for (const state of FIGURE_STATES) {
        const { container, unmount } = render(<AgentFigure role={role} state={state} size={168} />)
        const figure = container.querySelector('.agent-figure') as HTMLElement
        expect(figure.dataset.state).toBe(state)
        expect(figure.getAttribute('aria-hidden')).toBe('true')
        // Twice the box of 84 × 62 it is drawn in, zoomed whole.
        expect(figure.style.width).toBe('168px')
        expect(figure.style.height).toBe('124px')
        expect((figure.querySelector('.fig-stage') as HTMLElement).style.zoom).toBe('2')
        // The kit's face, the body's size, once.
        expect(figure.querySelectorAll('svg.agent-face')).toHaveLength(1)
        expect(figure.querySelector('svg.agent-face')?.getAttribute('width')).toBe('40')
        expect(figure.querySelectorAll('.fig-limb').length).toBeGreaterThanOrEqual(2)
        expect(nonRoles(container)).toEqual([])
        unmount()
      }
  })

  it('moves its pieces round their own points of the box', () => {
    const figure = render(<AgentFigure role="builder" state="idle" />).container
    // The box starts at -6: the left shoulder (21, 34) is 40 px down its element.
    expect((figure.querySelector('.fig-arm-l') as HTMLElement).style.transformOrigin).toBe('21px 40px')
    expect((figure.querySelector('.fig-body') as HTMLElement).style.transformOrigin).toBe('40px 56px')
  })

  it('works with its own prop, and only at work', () => {
    for (const role of MEMBERS) {
      const { container, unmount } = render(<AgentFigure role={role} state="work" />)
      expect((container.querySelector('.agent-figure') as HTMLElement).dataset.act).toBe(role)
      expect(container.querySelector(PROP[role]), role).not.toBeNull()
      unmount()
      const idle = render(<AgentFigure role={role} state="idle" />)
      expect(idle.container.querySelector('.agent-figure')?.hasAttribute('data-act')).toBe(false)
      expect(idle.container.querySelector(PROP[role])).toBeNull()
      idle.unmount()
    }
  })

  it('wears its gear in every state: the Investigator his deerstalker and pipe, the Release his helmet; the others nothing', () => {
    for (const state of FIGURE_STATES) {
      const investigator = render(<AgentFigure role="investigator" state={state} />).container
      expect(investigator.querySelector('.fig-hat')).not.toBeNull()
      expect(investigator.querySelector('.fig-pipe')).not.toBeNull()
      const release = render(<AgentFigure role="release" state={state} />).container
      expect(release.querySelector('.fig-aviator')).not.toBeNull()
      const planner = render(<AgentFigure role="planner" state={state} />).container
      expect(planner.querySelector('.fig-hat, .fig-pipe, .fig-aviator')).toBeNull()
      cleanup()
    }
  })

  it('jumps for joy with confetti and a tick when done, falls under a cross when it fails', () => {
    const done = render(<AgentFigure role="builder" state="done" />).container
    expect(done.querySelectorAll('.fig-confetti')).toHaveLength(6)
    expect(done.querySelector('.fig-ok')).not.toBeNull()
    expect(done.querySelector('.fig-cross')).toBeNull()
    const fail = render(<AgentFigure role="builder" state="fail" />).container
    expect(fail.querySelector('.fig-cross')).not.toBeNull()
    expect(fail.querySelector('.fig-ok')).toBeNull()
  })

  it('leaves its ground line out when asked, and draws nothing for an agent without a face', () => {
    expect(render(<AgentFigure role="demo" state="idle" ground={false} />).container.querySelector('.fig-ground')).toBeNull()
    expect(render(<AgentFigure role="demo" state="idle" />).container.querySelector('.fig-ground')).not.toBeNull()
    expect(render(<AgentFigure role="agent" state="work" />).container.innerHTML).toBe('')
  })

  it('stands still when motion is reduced, its done tick drawn', () => {
    expect(figureCss).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.agent-figure \* \{ animation: none !important;/)
    expect(figureCss).toMatch(/\.agent-figure \.fig-ok-stroke \{ stroke-dashoffset: 0; \}/)
  })

  it('plays its end a few times, then rests', () => {
    expect(figureCss).toMatch(/\.fig-jump \{ animation: fig-jump 1\.8s 3 forwards; \}/)
    expect(figureCss).toMatch(/\.fig-drop \{ animation: fig-drop 3\.4s 2 forwards; \}/)
    expect(FIGURE_END).toEqual({ done: 3 * 1800, fail: 2 * 3400 })
  })

  it('pauses off screen, all watched by one observer, and all while the window is hidden', async () => {
    const watched: Element[] = []
    let made = 0
    let report: (entries: { target: Element; isIntersecting: boolean }[]) => void = () => undefined
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof report) {
          made++
          report = callback
        }
        observe(el: Element): void {
          watched.push(el)
        }
        unobserve(): void {}
      },
    )
    vi.resetModules()
    const { watchFigure } = await import('./agent-figure-watch')
    const [a, b] = [document.createElement('span'), document.createElement('span')]
    const stops = [watchFigure(a), watchFigure(b)]
    expect(made).toBe(1)
    expect(watched).toEqual([a, b])
    report([{ target: a, isIntersecting: false }, { target: b, isIntersecting: true }])
    expect(a.hasAttribute('data-paused')).toBe(true)
    expect(b.hasAttribute('data-paused')).toBe(false)
    const shown = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(document.documentElement.hasAttribute('data-figures-hidden')).toBe(true)
    if (shown) Object.defineProperty(document, 'visibilityState', shown)
    else delete (document as { visibilityState?: string }).visibilityState
    document.dispatchEvent(new Event('visibilitychange'))
    expect(document.documentElement.hasAttribute('data-figures-hidden')).toBe(false)
    stops.forEach((stop) => stop())
    vi.unstubAllGlobals()
  })
})

describe('ModelFrame', () => {
  const face = <i data-face />
  it('leaves the face alone for a model it does not know', () => {
    const { container } = render(<ModelFrame model="<synthetic>" size={32}>{face}</ModelFrame>)
    expect(container.querySelector('[data-face]')).not.toBeNull()
    expect(container.querySelector('.model-frame')).toBeNull()
  })

  it('frames the face by its model\'s rank, named in words', () => {
    for (const [model, tier] of [['claude-haiku-4-5-20251001', 'haiku'], ['claude-sonnet-5-5', 'sonnet'], ['claude-opus-5-5', 'opus'], ['claude-fable-5-1', 'fable']]) {
      const { container, unmount } = render(<ModelFrame model={model} size={32}>{face}</ModelFrame>)
      const frame = container.querySelector('.model-frame') as HTMLElement
      expect(frame.dataset.tier).toBe(tier)
      expect(frame.querySelector('[data-face]')).not.toBeNull()
      expect(nonRoles(container)).toEqual([])
      unmount()
    }
    const { container } = render(<ModelFrame model="claude-opus-5-5" effort="high" size={32}>{face}</ModelFrame>)
    expect(container.querySelector('.model-frame')?.getAttribute('aria-label')).toBe('Opus 5.5 · Réflexion haute')
  })

  it('is a border on the face\'s own edge, wider the abler the model, a pixel at 20 px and under — nothing laid over it', () => {
    const at = (model: string, size = 32) => render(<ModelFrame model={model} size={size}>{face}</ModelFrame>).container.querySelector('.model-frame') as HTMLElement
    expect(at('claude-haiku-4-5-20251001').style.getPropertyValue('--ring')).toBe('1px')
    expect(at('claude-sonnet-5-5').style.getPropertyValue('--ring')).toBe('1.5px')
    expect(at('claude-opus-5-5').style.getPropertyValue('--ring')).toBe('2px')
    expect(at('claude-fable-5-1').style.getPropertyValue('--ring')).toBe('2px')
    expect(at('claude-fable-5-1', 16).style.getPropertyValue('--ring')).toBe('1px')
    expect(at('claude-fable-5-1').querySelectorAll('.model-frame-ring')).toHaveLength(1)
    expect(at('claude-fable-5-1').querySelector('svg')).toBeNull()
  })
})

describe('Avatar', () => {
  it('shows the picture, then the initial when it fails to load', () => {
    const { container } = render(<Avatar name="theo" src="https://github.com/theo.png" size={40} />)
    const img = container.querySelector('img') as HTMLImageElement
    expect(img).not.toBeNull()
    fireEvent.error(img)
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toBe('T')
    expect(nonRoles(container)).toEqual([])
  })

  it('paints an agent\'s face in its colour role, the initial sized to the face', () => {
    const { container } = render(<Avatar name="Chercheur" color="var(--series-2)" size={40} />)
    const face = container.firstElementChild as HTMLElement
    expect(face.style.width).toBe('40px')
    expect(face.style.fontSize).toBe('17px')
    expect(face.textContent).toBe('C')
    expect(nonRoles(container)).toEqual([])
  })

  it('is a rounded square with the logo plate\'s corners, never a disc', () => {
    const { container } = render(<><Avatar name="theo" src="https://github.com/theo.png" size={40} /><Avatar name="Chercheur" color="var(--chart-2)" size={16} /></>)
    const [picture, initial] = [...container.children] as HTMLElement[]
    expect(picture.className).not.toContain('rounded-full')
    expect(parseFloat(picture.style.borderRadius)).toBeCloseTo(40 * (186 / 824), 1)
    expect(parseFloat(initial.style.borderRadius)).toBeCloseTo(16 * (186 / 824), 1)
  })
})

describe('Progress', () => {
  it('fills its share in its tone, never past the end', () => {
    const { container } = render(<Progress value={140} tone="attention" />)
    const fill = container.querySelector('i') as HTMLElement
    expect(fill.style.width).toBe('100%')
    expect(fill.className).toContain('bg-warning')
    expect(nonRoles(container)).toEqual([])
  })

  it('stacks its parts and leaves out the empty ones', () => {
    const { container } = render(<Progress parts={[{ value: 50, tone: 'success' }, { value: 0, tone: 'danger' }, { value: 25, tone: 'active' }]} />)
    expect([...container.querySelectorAll('i')].map((i) => i.style.width)).toEqual(['50%', '25%'])
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Gauge', () => {
  it('reads as a meter, in the tone of the zone its value falls in, in roles only', () => {
    const { container } = render(<Gauge value={96} label="Fable">96</Gauge>)
    const meter = container.querySelector('[role=meter]') as HTMLElement
    expect(meter.getAttribute('aria-valuenow')).toBe('96')
    expect(meter.getAttribute('aria-label')).toBe('Fable')
    expect(meter.dataset.tone).toBe('danger')
    expect(meter.getAttribute('class')).toContain('text-danger')
    expect(container.textContent).toContain('96')
    expect(nonRoles(container)).toEqual([])
  })

  it('draws its track, then grows its share along the arc, at once without motion', async () => {
    const { container } = render(<Gauge value={50} size="sm" />)
    const share = container.querySelector('[data-slot=gauge-share]') as SVGPathElement
    await waitFor(() => expect(share.getAttribute('stroke-dasharray')).toBe('50 100'))
    expect(share.getAttribute('class')).toContain('motion-reduce:transition-none')
    expect(render(<Gauge value={0} />).container.querySelector('[data-slot=gauge-share]')).toBeNull()
  })
})

describe('Meter', () => {
  it('fills its share of the line in the tone, in roles only', () => {
    const { container } = render(<Meter value={89} tone="warning" />)
    const meter = container.querySelector('[data-slot=meter]') as HTMLElement
    expect(meter.getAttribute('class')).toContain('text-warning')
    expect((meter.firstElementChild as HTMLElement).style.width).toBe('89%')
    expect(nonRoles(container)).toEqual([])
  })

  it('tints its track amber once the reading expired', () => {
    const { container } = render(<Meter value={0} expired />)
    expect(container.querySelector('[data-slot=meter]')?.getAttribute('class')).toContain('bg-warning/35')
  })
})

describe('ShareBar', () => {
  it('draws a tile for each share but an empty one, as wide as its weight, in roles only', () => {
    const { container } = render(
      <ShareBar
        shares={[
          { key: 'a', value: 3, color: 'var(--chart-2)', label: 'A' },
          { key: 'b', value: 1, color: 'var(--chart-5)', label: 'B' },
          { key: 'c', value: 0, color: 'var(--chart-6)', label: 'C' },
        ]}
      />,
    )
    const tiles = [...container.querySelectorAll('[data-share]')] as HTMLElement[]
    expect(tiles.map((x) => x.dataset.share)).toEqual(['a', 'b'])
    expect(tiles.map((x) => x.style.flexGrow)).toEqual(['3', '1'])
    expect(nonRoles(container)).toEqual([])
  })
})

describe('ProgressRing', () => {
  it('draws its share of the ring in its tone, and says it', () => {
    const { container, getByRole } = render(<ProgressRing value={1} total={5} tone="active" label="1/5" />)
    const [track, fill] = [...container.querySelectorAll('circle')]
    expect(track.getAttribute('class')).toContain('stroke-accent/30')
    expect(fill.getAttribute('stroke-dasharray')).toBe('20 100')
    expect(fill.getAttribute('class')).toContain('stroke-accent')
    expect(getByRole('img').getAttribute('aria-label')).toBe('1/5')
    expect(nonRoles(container)).toEqual([])
  })

  it('keeps only its track while there is nothing to count, and never goes past full', () => {
    expect(render(<ProgressRing value={0} total={0} />).container.querySelectorAll('circle')).toHaveLength(1)
    const full = render(<ProgressRing value={9} total={3} tone="success" />).container.querySelectorAll('circle')[1]
    expect(full.getAttribute('stroke-dasharray')).toBe('100 100')
  })
})

describe('Steps', () => {
  it('draws a step held for later in a quiet grey, neither amber nor the track to come', () => {
    const { container } = render(<Steps steps={['done', 'held']} />)
    const held = container.querySelectorAll('i')[1] as HTMLElement
    expect(held.dataset.state).toBe('held')
    expect(held.className).toContain('bg-text-faint/45')
    expect(held.className).not.toContain('bg-warning')
  })

  it('cuts the line in one segment per step, in its state', () => {
    const { container } = render(<Steps steps={['done', 'active', 'todo']} />)
    expect([...container.querySelectorAll('i')].map((i) => i.dataset.state)).toEqual(['done', 'active', 'todo'])
    expect(nonRoles(container)).toEqual([])
  })

  it("colours the one at work in its phase with the skin's sweep, names each one, and opens what a click picks", async () => {
    const onPick = vi.fn()
    const { container, getAllByRole } = render(
      <Steps steps={['done', 'active', 'attention', 'todo']} phases={['plan', 'review', 'demo', undefined]} labels={['Plan · fait', 'Relecture · en cours', 'Ton test · t\'attend', 'Livraison · à venir']} marked={[false, true, true, false]} onPick={onPick} />,
    )
    const bars = [...container.querySelectorAll('i')] as HTMLElement[]
    expect(bars[1].className).toContain('bg-phase-review/70')
    expect(bars[1].className).toContain('skin-sweep')
    expect(bars[1].dataset.skin).toBe('review')
    // Only the one at work wears its phase: the one waiting on you stays amber and still.
    expect(bars[2].className).toContain('bg-warning')
    expect(bars[2].className).not.toContain('skin-sweep')
    const buttons = getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Plan · fait', 'Relecture · en cours', "Ton test · t'attend", 'Livraison · à venir'])
    expect(buttons.map((b) => b.hasAttribute('data-marked'))).toEqual([false, true, true, false])
    expect(buttons[1].className).toContain('rounded-l-full')
    expect(buttons[2].className).toContain('rounded-r-full')
    await userEvent.click(buttons[2])
    expect(onPick).toHaveBeenCalledWith(2)
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Milestones', () => {
  it('puts a dot at the middle of each stage, fills green what is done and cyan up to the one at work', () => {
    const { container } = render(<Milestones steps={['done', 'active', 'todo', 'todo']} labels={['a', 'b', 'c', 'd']} />)
    const dots = [...container.querySelectorAll('[data-slot=milestones] > i')] as HTMLElement[]
    expect(dots.map((i) => [i.dataset.state, i.style.left, i.title])).toEqual([['done', '12.5%', 'a'], ['active', '37.5%', 'b'], ['todo', '62.5%', 'c'], ['todo', '87.5%', 'd']])
    const fill = [...container.querySelectorAll('[data-slot=progress] i')] as HTMLElement[]
    expect(fill.map((i) => i.style.width)).toEqual(['25%', '12.5%'])
    expect(nonRoles(container)).toEqual([])
  })

  it('fills the whole line green once all is done', () => {
    const { container } = render(<Milestones steps={['done', 'done']} />)
    expect(([...container.querySelectorAll('[data-slot=progress] i')] as HTMLElement[]).map((i) => i.style.width)).toEqual(['100%'])
  })
})

describe('Button', () => {
  it('answers a click and the keyboard, in roles only', async () => {
    const onClick = vi.fn()
    const { getByRole, container } = render(<><Button onClick={onClick}>Envoyer</Button><Button variant="secondary">Annuler</Button><Button variant="danger">Supprimer</Button><Button variant="quiet" size="icon-sm" aria-label="Fermer" /></>)
    const send = getByRole('button', { name: 'Envoyer' })
    const user = userEvent.setup()
    await user.click(send)
    expect(onClick).toHaveBeenCalledTimes(1)
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(3)
    expect(send.className).toContain('rounded-control')
    expect(send.className).toContain('focus-visible:ring-focus')
    expect(nonRoles(container)).toEqual([])
  })

  it('has fixed heights, and does nothing disabled', () => {
    const onClick = vi.fn()
    const { getByRole } = render(<><Button size="xs">Petit</Button><Button size="sm" disabled onClick={onClick}>Moyen</Button></>)
    expect(getByRole('button', { name: 'Petit' }).className).toContain('h-6')
    const off = getByRole('button', { name: 'Moyen' })
    expect(off.className).toContain('h-7')
    fireEvent.click(off)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('takes no box of its own inside a line', () => {
    const { getByRole } = render(<p>Voir <Button variant="link" size="inline">le ticket</Button></p>)
    const link = getByRole('button', { name: 'le ticket' })
    expect(link.className).not.toMatch(/\bh-\d/)
    expect(link.className).toContain('inline')
  })
})

describe('Kbd', () => {
  it('puts each modifier on its own cap', () => {
    const { container } = render(<Shortcut keys="⌘⇧K ↩" />)
    expect([...container.querySelectorAll('kbd')].map((k) => k.textContent)).toEqual(['⌘', '⇧', 'K', '↩'])
    expect(nonRoles(container)).toEqual([])
    expect(nonRoles(render(<Kbd>1</Kbd>).container)).toEqual([])
  })
})

describe('Pressable', () => {
  it('is a plain button that does not submit, clicked by the pointer and the keyboard', async () => {
    const onClick = vi.fn()
    const { getByRole } = render(<form onSubmit={(e) => { e.preventDefault(); throw new Error('submitted') }}><Pressable className="flex" onClick={onClick}>Une ligne</Pressable></form>)
    const surface = getByRole('button', { name: 'Une ligne' })
    expect(surface.getAttribute('type')).toBe('button')
    expect(surface.className).toBe('flex')
    await userEvent.click(surface)
    surface.focus()
    await userEvent.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(2)
  })
})

describe('Tabs', () => {
  const tabs = [{ id: 'all', name: 'Tous', count: 3 }, { id: 'risky', name: 'Risqués', count: 0 }] as const
  it('shows the chosen tab on the soft fill, its count, and picks another on click', async () => {
    const onChange = vi.fn()
    const { getByRole } = render(<Tabs label="Filtre" tabs={[...tabs]} value="all" onChange={onChange} />)
    const all = getByRole('tab', { name: 'Tous 3' })
    expect(all.getAttribute('aria-selected')).toBe('true')
    expect(all.className).toContain('relief-selected')
    const risky = getByRole('tab', { name: 'Risqués' })
    expect(risky.className).toContain('hover:bg-hover')
    await userEvent.click(risky)
    expect(onChange).toHaveBeenCalledWith('risky')
    expect(nonRoles(getByRole('tablist'))).toEqual([])
  })

  it('is a radio group when it chooses a value', () => {
    const { getByRole } = render(<Tabs role="radio" label="Langue" tabs={[{ id: 'fr', name: 'Français' }, { id: 'en', name: 'English' }]} value="en" onChange={() => {}} />)
    expect(getByRole('radiogroup', { name: 'Langue' })).toBeTruthy()
    expect(getByRole('radio', { name: 'English' }).getAttribute('aria-checked')).toBe('true')
  })
})

describe('Swatches', () => {
  const themes = [
    { id: 'ash', name: 'Cendre', fill: 'theme-ash bg-base-lower' },
    { id: 'onyx', name: 'Onyx', fill: 'theme-onyx bg-base-lower' },
  ] as const
  it('a radio group: the chosen swatch ringed in the accent with its check, its fill painted by its theme', async () => {
    const onChange = vi.fn()
    const { getByRole } = render(<Swatches label="Thème" items={[...themes]} value="ash" onChange={onChange} />)
    const ash = getByRole('radio', { name: 'Cendre' })
    expect(ash.getAttribute('aria-checked')).toBe('true')
    expect(ash.querySelector('.outline-accent')).toBeTruthy()
    expect(ash.querySelector('svg')).toBeTruthy()
    expect(ash.querySelector('.theme-ash.bg-base-lower')).toBeTruthy()
    const onyx = getByRole('radio', { name: 'Onyx' })
    expect(onyx.getAttribute('aria-checked')).toBe('false')
    expect(onyx.querySelector('.outline-accent')).toBeNull()
    expect(onyx.querySelector('svg')).toBeNull()
    await userEvent.click(onyx)
    expect(onChange).toHaveBeenCalledWith('onyx')
    expect(nonRoles(getByRole('radiogroup', { name: 'Thème' }))).toEqual([])
  })
})

describe('DialogSheet', () => {
  it('opens one surface over the veil, named for screen readers, and closes on Escape', async () => {
    const onOpenChange = vi.fn()
    const { getByRole } = render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogSheet title="Réglages" className="h-96 w-96">
          <p>Contenu</p>
        </DialogSheet>
      </Dialog>,
    )
    const sheet = getByRole('dialog', { name: 'Réglages' })
    expect(sheet.className).toContain('rounded-card')
    expect(sheet.className).toContain('z-40')
    expect(nonRoles(sheet)).toEqual([])
    await userEvent.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('takes its size from the screen, or the largest of the kit: nearly the whole window, up to 1400 × 920', () => {
    const { getByRole, rerender } = render(
      <Dialog open>
        <DialogSheet title="Ticket" className="h-96 w-96" />
      </Dialog>,
    )
    expect(getByRole('dialog').className).not.toContain('94vw')
    rerender(
      <Dialog open>
        <DialogSheet title="Ticket" size="xl" />
      </Dialog>,
    )
    const sheet = getByRole('dialog')
    expect(sheet.className).toContain('w-[min(1400px,94vw)]')
    expect(sheet.className).toContain('h-[min(920px,92vh)]')
  })

  it('reads a document at a reading measure in its middle size, as tall as it is up to 800', () => {
    const { getByRole } = render(
      <Dialog open>
        <DialogSheet title="Compte rendu" size="md" />
      </Dialog>,
    )
    const sheet = getByRole('dialog', { name: 'Compte rendu' })
    expect(sheet.className).toContain('w-[min(820px,94vw)]')
    expect(sheet.className).toContain('max-h-[min(800px,88vh)]')
  })
})

describe('Mention', () => {
  it('calls a member out in their colour, lifted towards white, and the person in the accent', () => {
    const { container, getByText, rerender } = render(<Mention name="Planificateur" color="var(--chart-7)" />)
    const own = getByText('@Planificateur')
    expect(own.style.getPropertyValue('--mention')).toBe('var(--chart-7)')
    expect(own.className).toContain('mention-own')
    expect(own.className).not.toContain('bg-accent')
    rerender(<Mention name="toi" color="var(--chart-7)" you />)
    const you = getByText('@toi')
    expect(you.className).toContain('bg-accent/18')
    expect(you.className).toContain('text-accent-text')
    expect(you.getAttribute('style')).toBeNull()
    expect(nonRoles(container)).toEqual([])
  })
})

describe('AttachmentCard', () => {
  it('names its file in the link ink, says what it holds under it, and opens as one button', async () => {
    const onOpen = vi.fn()
    const { container, getByRole } = render(<AttachmentCard name="Compte rendu · Relecteur" meta="2 300 mots" onOpen={onOpen} />)
    const card = getByRole('button', { name: /Compte rendu · Relecteur/ })
    expect(card.textContent).toContain('2 300 mots')
    expect(card.className).toContain('bg-input')
    expect(card.className).toContain('max-w-md')
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    await userEvent.click(card)
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(nonRoles(container)).toEqual([])
  })
})

describe('ReplyLine', () => {
  it('draws its spine back into the gutter, the author in their colour and the first words, and jumps back on a click', async () => {
    const onJump = vi.fn()
    const { container, getByRole } = render(<ReplyLine avatar={<i data-face />} name="Jarvis" color="var(--accent)" excerpt="peux-tu relire la jauge ?" label="Aller au message" onJump={onJump} />)
    const spine = container.querySelector('[aria-hidden]') as HTMLElement
    expect(spine.className).toContain('border-l-2')
    expect(spine.className).toContain('border-t-2')
    expect(spine.className).toContain('-left-9')
    const jump = getByRole('button', { name: 'Aller au message' })
    expect(jump.textContent).toBe('@Jarvispeux-tu relire la jauge ?')
    expect(jump.querySelector('[data-face]')).not.toBeNull()
    expect(nonRoles(container)).toEqual([])
    await userEvent.click(jump)
    expect(onJump).toHaveBeenCalledTimes(1)
  })
})

describe('MediaViewer', () => {
  // A window's stage: 1000 × 800 (the DOM here lays nothing out).
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(800)
  })
  afterEach(() => vi.restoreAllMocks())
  const items: Media[] = [
    { kind: 'image', src: 'a.png', alt: 'Capture 1', title: 'Étape 1 · App', caption: 'Ouvrir la liste' },
    { kind: 'image', src: 'b.png', alt: 'Capture 2' },
  ]
  /** The viewer as a screen opens it, the index kept as the screen would. */
  function Open({ onIndex }: { onIndex: (k: number | null) => void }): React.JSX.Element {
    const [index, setIndex] = useState<number | null>(0)
    return <MediaViewer items={items} index={index} onIndex={(k) => (onIndex(k), setIndex(k))} />
  }
  /** The picture loaded at 2000 × 1000 on a stage of 1000 × 800: fitted at 50 %. */
  function loaded(img: HTMLImageElement): void {
    Object.defineProperty(img, 'naturalWidth', { value: 2000 })
    Object.defineProperty(img, 'naturalHeight', { value: 1000 })
    fireEvent.load(img)
  }

  it('shows the media fitted, its line and caption under it, its place among the others', () => {
    const { getByRole, getByText, getByAltText } = render(<Open onIndex={vi.fn()} />)
    const dialog = getByRole('dialog', { name: 'Capture 1' })
    loaded(getByAltText('Capture 1') as HTMLImageElement)
    expect(getByText('1 / 2')).toBeTruthy()
    expect(getByText('Étape 1 · App')).toBeTruthy()
    expect(getByText('Ouvrir la liste').className).toContain('line-clamp-2')
    expect(dialog.textContent).toContain('50 %')
  })

  it('goes to real size on a click and back to fitted, fits again on a double click, goes to the next with →, closes on Escape', async () => {
    const onIndex = vi.fn()
    const { getByRole, getByText, getByAltText, queryByRole } = render(<Open onIndex={onIndex} />)
    const img = getByAltText('Capture 1') as HTMLImageElement
    loaded(img)
    const media = img.closest('[data-media]') as HTMLElement
    const click = (): void => {
      fireEvent.pointerDown(media, { button: 0, clientX: 100, clientY: 100, pointerId: 1 })
      fireEvent.click(media, { clientX: 100, clientY: 100 })
    }
    click()
    expect(getByText('100 %')).toBeTruthy()
    click()
    expect(getByText('50 %')).toBeTruthy()
    click()
    fireEvent.doubleClick(media)
    expect(getByText('50 %')).toBeTruthy()
    await userEvent.keyboard('{ArrowRight}')
    expect(onIndex).toHaveBeenLastCalledWith(1)
    expect(getByRole('dialog', { name: 'Capture 2' })).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(onIndex).toHaveBeenLastCalledWith(null)
    expect(queryByRole('dialog')).toBeNull()
  })
})

describe('EmptyState', () => {
  it('centres its sentence and its gesture, or says it on one grey line', () => {
    const { container, getByText, rerender } = render(<EmptyState action={<button>Créer</button>}>Aucun ticket</EmptyState>)
    expect(getByText('Aucun ticket').tagName).toBe('P')
    expect(container.firstElementChild?.className).toContain('justify-center')
    expect(nonRoles(container)).toEqual([])
    rerender(<EmptyState inline>Rien ici</EmptyState>)
    expect(container.firstElementChild?.className).toContain('min-h-10')
    expect(container.firstElementChild?.className).toContain('text-muted')
  })
})

describe('Row', () => {
  it('lies on the hover, press and selection layers, with its mark, its second line and its trailing count', async () => {
    const onClick = vi.fn()
    const { getByRole, rerender } = render(<Row mark={<svg />} trailing={<span>3</span>} onClick={onClick}>Général</Row>)
    const row = getByRole('button', { name: 'Général 3' })
    expect(row.className).toContain('hover:bg-hover')
    expect(row.className).toContain('active:bg-active')
    expect(row.className).toContain('h-row-md')
    await userEvent.click(row)
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<Row selected sub="Discussion · jarvis" onClick={onClick}>Général</Row>)
    const chosen = getByRole('button')
    expect(chosen.getAttribute('aria-current')).toBe('page')
    expect(chosen.className).toContain('relief-selected')
    expect(chosen.className).toContain('h-row-sub')
    expect(nonRoles(chosen)).toEqual([])
  })

  it('names an icon button in a small bubble under it, on the lifted surface with its hairline, no arrow (Linear\'s)', async () => {
    const { getByRole, findAllByText } = render(<Tooltip label="Tickets · 5"><Button variant="glyph" size="glyph" aria-label="Tickets · 5"><svg /></Button></Tooltip>)
    const button = getByRole('button', { name: 'Tickets · 5' })
    expect(button.getAttribute('title')).toBeNull()
    fireEvent.focus(button)
    const bubble = (await findAllByText('Tickets · 5')).map((el) => el.closest('[data-slot="tooltip"]')).find(Boolean) as HTMLElement
    expect(bubble.dataset.side).toBe('bottom')
    expect(bubble.className).toContain('bg-surface-higher')
    expect(bubble.className).toContain('border-subtle')
    expect(bubble.querySelector('svg')).toBeNull()
    expect(nonRoles(bubble)).toEqual([])
  })

  it('takes a skin: a phase at work tinted and swept in its colour, its second line too; what waits on you amber and still', () => {
    const { getByRole, getByText, rerender } = render(<Row skin="implement" sub="Code · construit la jauge">Jauge</Row>)
    const working = getByRole('button')
    expect(working.dataset.skin).toBe('implement')
    expect(working.className).toContain('skin-sweep')
    expect(working.className).toContain('bg-phase-implement/8')
    expect(getByText('Code · construit la jauge').className).toContain('text-phase-implement')
    expect(nonRoles(working)).toEqual([])
    rerender(<Row skin="attention" sub="À toi de tester">Carte</Row>)
    const waiting = getByRole('button')
    expect(waiting.className).not.toContain('skin-sweep')
    expect(waiting.className).toContain('bg-warning/8')
    expect(waiting.className).toContain('text-strong')
    expect(getByText('À toi de tester').className).toContain('text-warning-text')
    rerender(<Row sub="BAS-4">Rien</Row>)
    expect(getByRole('button').dataset.skin).toBeUndefined()
  })

  it('draws the rich variant: its title over its grey detail, at least the rich height, lit under the pointer', async () => {
    const onClick = vi.fn()
    const { getByRole, getByText, rerender } = render(<Row variant="rich" mark={<svg />} detail="jarvis · 3 tickets" trailing={<span>2</span>} onClick={onClick}>Export PDF</Row>)
    const row = getByRole('button', { name: 'Export PDF jarvis · 3 tickets 2' })
    expect(row.className).toContain('min-h-row-rich')
    expect(row.className).toContain('hover:bg-hover')
    expect(row.className).not.toContain('active:bg-active')
    expect(getByText('Export PDF').className).toContain('font-medium')
    expect(getByText('jarvis · 3 tickets').className).toContain('text-muted')
    await userEvent.click(row)
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<Row variant="rich" selected onClick={onClick}>Export PDF</Row>)
    const chosen = getByRole('button')
    expect(chosen.getAttribute('aria-current')).toBe('page')
    expect(chosen.className).toContain('relief-selected')
    expect(chosen.querySelectorAll('span span')).toHaveLength(1)
    expect(nonRoles(chosen)).toEqual([])
  })

  it('draws the pane variant: its icon in the soft ink, 40 px at least, 44 with a detail, chosen on the selection plate', async () => {
    const onClick = vi.fn()
    const { getByRole, getByText, container, rerender } = render(<Row variant="pane" icon={Book} onClick={onClick} trailing={<span>3</span>}>Décisions</Row>)
    const row = getByRole('button', { name: 'Décisions 3' })
    expect(row.className).toContain('min-h-row-xl')
    expect(row.className).toContain('hover:bg-hover')
    expect(row.querySelector('svg')?.getAttribute('class')).toContain('text-muted')
    await userEvent.click(row)
    expect(onClick).toHaveBeenCalledTimes(1)
    rerender(<Row variant="pane" icon={Book} selected detail="001 · acceptée" onClick={onClick}>Décisions</Row>)
    const chosen = getByRole('button')
    expect(chosen.className).toContain('min-h-row-sub')
    expect(chosen.className).toContain('relief-selected')
    expect(chosen.querySelector('svg')?.getAttribute('class')).not.toContain('text-muted')
    expect(getByText('001 · acceptée').className).toContain('text-muted')
    expect(nonRoles(chosen)).toEqual([])
    rerender(<Row variant="pane" as="div" icon={Book}><button type="button">Retirer</button></Row>)
    expect(container.querySelector('[data-slot="row"]')?.tagName).toBe('DIV')
  })

  it('lends its states to a row it does not draw: lit under the pointer, the chosen one on the selection plate', () => {
    expect(rowStates()).toContain('hover:bg-hover')
    expect(rowStates(true)).toContain('relief-selected')
    expect(rowStates(true)).not.toContain('hover:bg-hover')
  })
})

describe('SectionHeader and PageHeader', () => {
  it('titles a group with its count, nothing at zero, and a page with its band', () => {
    const { getByRole, rerender, container } = render(<SectionHeader count={4}>Missions</SectionHeader>)
    expect(getByRole('heading').textContent).toBe('Missions4')
    rerender(<SectionHeader count={0}>Missions</SectionHeader>)
    expect(getByRole('heading').textContent).toBe('Missions')
    expect(getByRole('heading').className).not.toContain('uppercase')
    rerender(<PageHeader title="Fondation" lead="Ce que Jarvis sait du projet" />)
    expect(container.querySelector('header')?.getAttribute('title')).toBe('Ce que Jarvis sait du projet')
    expect(nonRoles(container)).toEqual([])
  })
  it('heads the main area at 48 px: its mark, its title, a hairline and its grey words', () => {
    const { getByRole, container, rerender } = render(<PageHeader size="shell" mark={<svg />} title="Accueil" sub="Bonsoir Theo" />)
    const head = container.querySelector('header')
    expect(head?.className).toContain('h-12')
    expect(getByRole('heading', { level: 1 }).textContent).toBe('Accueil')
    expect(head?.querySelector('i[aria-hidden]')).not.toBeNull()
    expect(head?.textContent).toBe('AccueilBonsoir Theo')
    rerender(<PageHeader size="shell" title="Corbeille" />)
    expect(container.querySelector('i')).toBeNull()
    expect(nonRoles(container)).toEqual([])
  })
})

describe('Card', () => {
  it('says its height by its ground, lifts under the pointer when clickable, and becomes a link with an address', async () => {
    const onClick = vi.fn()
    const { container, getByRole, rerender } = render(<Card tone="sunken">Note</Card>)
    const still = container.firstElementChild as HTMLElement
    expect(still.className).toContain('bg-input')
    expect(still.className).not.toContain('shadow')
    expect(still.className).not.toContain('hover:')
    rerender(<Card tone="sunken" onClick={onClick}>Ouvrir</Card>)
    await userEvent.click(getByRole('button', { name: 'Ouvrir' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(getByRole('button').className).toContain('hover:bg-surface-higher')
    rerender(<Card tone="raised" href="https://example.com">Lien</Card>)
    expect(getByRole('link', { name: 'Lien' }).className).toContain('bg-surface-high')
    expect(nonRoles(container)).toEqual([])
  })

  it('opens through a cover under its content when it holds a button of its own, never a button inside a button', async () => {
    const onOpen = vi.fn()
    const onTest = vi.fn()
    const { container, getByRole } = render(
      <Card onClick={onOpen} label="La jauge">
        <h4>La jauge</h4>
        <Button size="xs" onClick={onTest}>Tester</Button>
      </Card>,
    )
    expect(container.querySelector('button button')).toBeNull()
    const card = container.firstElementChild as HTMLElement
    expect(card.tagName).toBe('DIV')
    expect(card.className).toContain('has-[>[data-slot=card-cover]:hover]:bg-surface-higher')
    await userEvent.click(getByRole('button', { name: 'La jauge' }))
    expect(onOpen).toHaveBeenCalledTimes(1)
    await userEvent.click(getByRole('button', { name: 'Tester' }))
    expect(onTest).toHaveBeenCalledTimes(1)
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(nonRoles(container)).toEqual([])
  })

  it('takes a skin: what waits on you washed amber and still, a phase at work washed and swept in its colour', () => {
    const { container, rerender } = render(<Card skin="attention">À tester</Card>)
    const waiting = container.firstElementChild as HTMLElement
    expect(waiting.dataset.skin).toBe('attention')
    expect(waiting.className).toContain('skin-tint')
    expect(waiting.className).not.toContain('skin-sweep')
    rerender(<Card skin="implement">Code</Card>)
    const working = container.firstElementChild as HTMLElement
    expect(working.dataset.skin).toBe('implement')
    expect(working.className).toContain('skin-sweep')
    expect(working.className).not.toContain('relief')
    rerender(<Card>Rien</Card>)
    expect((container.firstElementChild as HTMLElement).dataset.skin).toBeUndefined()
  })
})

describe('AreaChart', () => {
  it('draws a smooth line over its area, a dot a day, the shipped count above its day, the initials under it, no numbers up the side', () => {
    globalThis.ResizeObserver ??= class { observe(): void {} disconnect(): void {} unobserve(): void {} } as unknown as typeof ResizeObserver
    const points = [
      { value: 0, tick: 'S', tip: 'sam. 24 · 0 tokens' },
      { value: 520_000, tick: 'D', tip: 'dim. 25 · 520 k tokens · un ticket livré', mark: 1 },
      { value: 40_000, tick: 'L', tip: 'lun. 26 · 40 k tokens' },
    ]
    const { container, getByRole, getByText } = render(<AreaChart points={points} label="Les 14 derniers jours" />)
    const svg = getByRole('img', { name: 'Les 14 derniers jours' })
    const [area, line] = [...svg.querySelectorAll('path')]
    expect(line.getAttribute('d')).toMatch(/^M[\d.]+,[\d.]+C/)
    expect(line.getAttribute('class')).toContain('stroke-accent')
    expect(area.getAttribute('fill')).toMatch(/^url\(#/)
    expect(svg.querySelectorAll('circle')).toHaveLength(3)
    expect(svg.querySelector('[data-mark="1"]')?.textContent).toBe('1')
    expect(svg.querySelectorAll('text')).toHaveLength(1)
    expect(getByText('L').className).toContain('text-default')
    expect(getByText('S').className).toContain('text-faint')
    fireEvent.mouseEnter(svg.querySelector('[data-day="0"]') as Element)
    expect(getByText('S').className).toContain('text-default')
    expect(nonRoles(container)).toEqual([])
  })

  it('never swings above a peak nor under the floor between two days', () => {
    const ys = [100, 100, 20, 100, 90]
    const controls = smoothPath([0, 10, 20, 30, 40], ys).match(/-?[\d.]+(?=[ C]|$)/g)!.map(Number)
    expect(Math.min(...controls)).toBeGreaterThanOrEqual(20)
    expect(Math.max(...controls)).toBeLessThanOrEqual(100)
  })
})

describe('the relief (the logo\'s material, tokens.css)', () => {
  it('leaves every button flat, as Linear\'s (2026-11-03): no key, no rim, no shadow', () => {
    const { getByRole, rerender } = render(<Button>Valider</Button>)
    for (const variant of ['primary', 'secondary', 'danger', 'ghost', 'quiet', 'link', 'glyph'] as const) {
      rerender(<Button variant={variant}>Valider</Button>)
      expect(getByRole('button').className).not.toContain('relief')
    }
  })

  it('leaves every card flat, as Discord\'s: no rim, no veil, no shadow', () => {
    for (const tone of ['raised', 'top', 'sunken'] as const) {
      const { getByText, unmount } = render(<Card tone={tone}>Carte</Card>)
      expect(getByText('Carte').className).not.toMatch(/relief|shadow/)
      unmount()
    }
  })

  it('leaves the pills and the counts flat', () => {
    const { container } = render(
      <>
        <Pill tone="active" dot>En cours</Pill>
        <Count n={3} tone="alert" />
        <Count n={12} />
      </>,
    )
    for (const el of container.children) expect(el.className).not.toMatch(/relief|shadow/)
  })

  it('draws the fields and the composer flat, a subtle rule round them', () => {
    const { getByRole, rerender } = render(<Input aria-label="champ" />)
    expect(getByRole('textbox').className).not.toContain('relief')
    expect(getByRole('textbox').className).toContain('border-subtle')
    rerender(<Textarea aria-label="champ" />)
    expect(getByRole('textbox').className).not.toContain('relief')
    expect(getByRole('textbox').className).toContain('border-subtle')
    const frame = render(<InputFrame>barre</InputFrame>).getByText('barre')
    expect(frame.className).not.toContain('relief')
    expect(frame.className).toContain('border-subtle')
    expect(frame.className).toContain('bg-surface-high')
  })

  it('draws a plate over what fills it, lifted higher when chosen', () => {
    const { getByText, rerender } = render(<Plate className="size-12">L</Plate>)
    expect(getByText('L').className).toContain('relief-over')
    expect(getByText('L').hasAttribute('data-selected')).toBe(false)
    rerender(<Plate selected>L</Plate>)
    expect(getByText('L').hasAttribute('data-selected')).toBe(true)
  })

  it('keeps a face flat', () => {
    const { container } = render(<Avatar name="Theo" />)
    expect((container.firstElementChild as HTMLElement).className).not.toContain('relief')
  })
})
