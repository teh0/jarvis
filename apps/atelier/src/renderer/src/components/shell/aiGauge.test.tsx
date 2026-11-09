// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { AiGauge } from './aiGauge'

const opened = vi.hoisted(() => ({ section: '' }))
vi.mock('@/components/settings/window', () => ({ openSettings: (s: string) => void (opened.section = s) }))

afterEach(cleanup)

describe('AiGauge', () => {
  it('opens the Claude accounts on a click', () => {
    const { getByRole } = render(<AiGauge reading={null} />)
    fireEvent.click(getByRole('button'))
    expect(opened.section).toBe('claude')
  })
})
