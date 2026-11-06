// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import type { SpotifyState } from '../../../../shared/types'
import { SidebarPlayer } from './player'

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

describe('SidebarPlayer', () => {
  it('draws nothing while Spotify plays nothing', async () => {
    withSpotify([null])
    const { container } = render(<SidebarPlayer />)
    await act(async () => undefined)
    expect(container.innerHTML).toBe('')
  })

  it('names the track and its artist, its bars moving while it plays, still on pause', async () => {
    withSpotify([song()])
    const { container, getByText } = render(<SidebarPlayer />)
    await act(async () => undefined)
    expect(getByText('Mirya')).toBeTruthy()
    expect(getByText('· Lóni Alma')).toBeTruthy()
    expect(container.querySelector('.player-eq')?.hasAttribute('data-playing')).toBe(true)
    cleanup()
    withSpotify([song({ playing: false })])
    const paused = render(<SidebarPlayer />)
    await act(async () => undefined)
    expect(paused.container.querySelector('.player-eq')?.hasAttribute('data-playing')).toBe(false)
  })

  it('moves its line each second and follows each reading', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false })
    withSpotify([song({ position: 30 }), song({ position: 35 })])
    const { container } = render(<SidebarPlayer />)
    await act(async () => undefined)
    const width = (): string => (container.querySelector('[aria-hidden] > span') as HTMLElement).style.width
    expect(width()).toBe('25%')
    // Five seconds on, the next reading says 0:35: the line shows it, not the old reading plus the time gone by.
    await act(async () => void vi.advanceTimersByTime(5000))
    expect(parseFloat(width())).toBeCloseTo((35 / 120) * 100)
  })

  it('shows play or pause at once on a click, before Spotify answers', async () => {
    withSpotify([song({ playing: true })])
    let answer: (x: SpotifyState) => void = () => undefined
    const spotify = (window as unknown as { atelier: { spotify: { command: ReturnType<typeof vi.fn> } } }).atelier.spotify
    spotify.command.mockImplementation(() => new Promise<SpotifyState>((done) => (answer = done)))
    const { getByRole } = render(<SidebarPlayer />)
    await act(async () => undefined)
    fireEvent.click(getByRole('button', { name: 'Pause' }))
    // Spotify hasn't answered yet: the button has already changed.
    expect(getByRole('button', { name: 'Lecture' })).toBeTruthy()
    // Spotify still says « playing » just after the pause: the pause asked for holds.
    await act(async () => answer(song({ playing: true })))
    expect(getByRole('button', { name: 'Lecture' })).toBeTruthy()
  })
})
