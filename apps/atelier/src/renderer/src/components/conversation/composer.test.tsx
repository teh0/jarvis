// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import { Composer } from './composer'

afterEach(cleanup)

/** A capture taken on the Mac: what main sends every window. */
type Shot = { mediaType: string; data: string; copied?: boolean }
const hearers = new Set<(s: Shot) => void>()
const take = (s: Shot): void => act(() => hearers.forEach((f) => f(s)))
Object.assign(window, {
  atelier: {
    onScreenshot: (f: (s: Shot) => void) => (hearers.add(f), () => void hearers.delete(f)),
    workflows: () => Promise.resolve(null),
  },
})

const box = (key: string): React.JSX.Element => <Composer draftKey={key} busy={false} onSend={vi.fn()} onStop={vi.fn()} />

describe('the capture offered above the box', () => {
  it('leaves every conversation once one takes it, or puts it away', () => {
    const view = render(
      <>
        <div data-testid="a">{box('a')}</div>
        <div data-testid="b">{box('b')}</div>
      </>,
    )
    const a = within(view.getByTestId('a'))
    const b = within(view.getByTestId('b'))
    take({ mediaType: 'image/png', data: 'AAAA' })
    expect(a.queryByText(t('chatView.screenshotTitle'))).not.toBeNull()
    expect(b.queryByText(t('chatView.screenshotTitle'))).not.toBeNull()
    fireEvent.click(a.getByText(t('chatView.screenshotAdd')))
    expect(a.queryByText(t('chatView.screenshotTitle'))).toBeNull()
    expect(b.queryByText(t('chatView.screenshotTitle'))).toBeNull()

    take({ mediaType: 'image/png', data: 'BBBB' })
    fireEvent.click(b.getByLabelText(t('common.close')))
    expect(a.queryByText(t('chatView.screenshotTitle'))).toBeNull()
  })
})
