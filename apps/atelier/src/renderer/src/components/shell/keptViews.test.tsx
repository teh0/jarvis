// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { Place } from '@/components/shell/place'
import { KeptViews } from './keptViews'

afterEach(cleanup)

const a: Place = { kind: 'channel', project: '/p', session: 'a' }
const b: Place = { kind: 'channel', project: '/p', session: 'b' }

describe('KeptViews', () => {
  it('a conversation behind the one on screen stays as it was drawn while the shell draws again; shown, it is drawn from now', () => {
    const view = (place: Place, n: number): React.JSX.Element => (
      <KeptViews place={place} tabs={[a, b]} render={(p) => <p>{`${'session' in p ? p.session : ''} ${n}`}</p>} />
    )
    const { container, rerender } = render(view(a, 1))
    rerender(view(b, 2))
    expect(container.textContent).toBe('a 1b 2')
    // The shell reads again: the one on screen follows, the one behind waits.
    rerender(view(b, 3))
    expect(container.textContent).toBe('a 1b 3')
    rerender(view(a, 4))
    expect(container.textContent).toBe('a 4b 3')
  })

  it('behind, its animations are paused', () => {
    const view = (place: Place): React.JSX.Element => <KeptViews place={place} tabs={[a, b]} render={() => <i />} />
    const { container, rerender } = render(view(a))
    rerender(view(b))
    const [behind, shown] = [...container.children]
    expect(behind.getAttribute('inert')).not.toBeNull()
    expect(behind.className).toContain('[animation-play-state:paused]')
    expect(shown.className).not.toContain('[animation-play-state:paused]')
  })
})
