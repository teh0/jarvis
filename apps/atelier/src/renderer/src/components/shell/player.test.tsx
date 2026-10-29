// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import type { SpotifyState } from '../../../../shared/types'
import { RailPlayer } from './player'

const song = (more: Partial<NonNullable<SpotifyState>> = {}): SpotifyState => ({ track: 'Mirya', artist: 'Lóni Alma', artwork: '', playing: true, position: 30, duration: 120, ...more }) as SpotifyState

function withSpotify(states: SpotifyState[]): void {
  let k = 0
  const state = vi.fn(() => Promise.resolve(states[Math.min(k++, states.length - 1)]))
  ;(window as unknown as { atelier: unknown }).atelier = { spotify: { state, command: vi.fn(() => Promise.resolve(states.at(-1))), open: vi.fn() } }
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('RailPlayer', () => {
  it('draws nothing while Spotify plays nothing', async () => {
    withSpotify([null])
    const { container } = render(<RailPlayer rule={<i />} />)
    await act(async () => undefined)
    expect(container.innerHTML).toBe('')
  })

  it('draws the tile with its bars moving while the track plays, still on pause', async () => {
    withSpotify([song()])
    const { container, getByRole } = render(<RailPlayer rule={<i />} />)
    await act(async () => undefined)
    expect(getByRole('button', { name: 'Mirya — Lóni Alma' })).toBeTruthy()
    expect(container.querySelector('.player-eq')?.hasAttribute('data-playing')).toBe(true)
    cleanup()
    withSpotify([song({ playing: false })])
    const paused = render(<RailPlayer rule={<i />} />)
    await act(async () => undefined)
    expect(paused.container.querySelector('.player-eq')?.hasAttribute('data-playing')).toBe(false)
  })

  it('opens the mini player focused on play or pause, its line moving each second and following each reading', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    withSpotify([song({ position: 30 }), song({ position: 35 })])
    const { getByRole } = render(<RailPlayer rule={<i />} />)
    await act(async () => undefined)
    fireEvent.click(getByRole('button', { name: 'Mirya — Lóni Alma' }))
    await act(async () => undefined)
    const pause = getByRole('button', { name: 'Pause' })
    expect(document.activeElement).toBe(pause)
    expect(document.body.textContent).toContain('0:30')
    // Five seconds on, the next reading says 0:35: the line shows it, not the old reading plus the time gone by.
    await act(async () => void vi.advanceTimersByTime(5000))
    expect(document.body.textContent).toContain('0:35')
    expect(document.body.textContent).not.toMatch(/0:(3[6-9]|4\d)/)
  })

  it('shows play or pause at once on a click, before Spotify answers, and Jarvis with it', async () => {
    withSpotify([song({ playing: true })])
    let answer: (x: SpotifyState) => void = () => undefined
    const spotify = (window as unknown as { atelier: { spotify: { command: ReturnType<typeof vi.fn> } } }).atelier.spotify
    spotify.command.mockImplementation(() => new Promise<SpotifyState>((done) => (answer = done)))
    const { getByRole, container } = render(<RailPlayer rule={<i />} />)
    await act(async () => undefined)
    fireEvent.click(getByRole('button', { name: 'Mirya — Lóni Alma' }))
    await act(async () => undefined)
    fireEvent.click(getByRole('button', { name: 'Pause' }))
    // Spotify hasn't answered yet: the button and the DJ have already changed.
    expect(getByRole('button', { name: 'Lecture' })).toBeTruthy()
    expect(container.querySelector('.player-dj')?.hasAttribute('data-playing')).toBe(false)
    // Spotify still says « playing » just after the pause: the pause asked for holds.
    await act(async () => answer(song({ playing: true })))
    expect(getByRole('button', { name: 'Lecture' })).toBeTruthy()
    expect(container.querySelector('.player-dj')?.hasAttribute('data-playing')).toBe(false)
  })
})
