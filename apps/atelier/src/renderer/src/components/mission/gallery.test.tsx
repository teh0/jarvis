// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import type { GalleryItem } from '../../../../shared/gallery.mjs'
import { mediaKey } from '../../../../shared/gallery.mjs'
import { toast } from 'sonner'
import { MissionGallery, useGallery } from './gallery'
import { GalleryContext, ThreadImage, type GalleryReach } from '@/components/content/keep'

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { custom: vi.fn(), dismiss: vi.fn() }) }))

afterEach(cleanup)

const item = (over: Partial<GalleryItem>): GalleryItem => ({
  id: 'g1', mission: 'm1', kind: 'image', title: 'Capture acceptée', source: '', anchor: mediaKey('atelier://demo/4'), kept_by: 'person', kept_at: '2026-10-23T10:00:00Z', ...over,
})
const reach = (over: Partial<GalleryReach> = {}): GalleryReach => ({ kept: new Map(), keep: vi.fn(), unkeep: vi.fn(), ...over })

describe('MissionGallery', () => {
  it('says how to fill it while nothing is kept', () => {
    const { getByText } = render(<MissionGallery items={[]} reach={reach()} />)
    expect(getByText(/Rien de gardé/)).toBeTruthy()
  })

  it('shows each item with its title and who kept it, opens one in large, removes one', () => {
    const r = reach()
    const items = [
      item({}),
      item({ id: 'g2', kind: 'chart', title: 'Temps de réponse', source: '{"x":["a","b"],"series":[{"name":"ms","data":[1,2]}]}', anchor: 'k2', kept_by: 'jarvis' }),
    ]
    const { getByText, getAllByRole, getByRole, queryByRole } = render(<MissionGallery items={items} reach={r} />)
    expect(getByText('Capture acceptée')).toBeTruthy()
    expect(getByText(/^Gardé par toi · /)).toBeTruthy()
    expect(getByText(/^Gardé par Jarvis · /)).toBeTruthy()
    expect((document.querySelector('img') as HTMLImageElement).src).toBe('atelier://gallery/g1')
    expect(queryByRole('dialog')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Voir « Capture acceptée » en grand' }))
    expect(getByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(getByRole('dialog'), { key: 'Escape' })
    fireEvent.click(getAllByRole('button', { name: 'Retirer de la galerie' })[1])
    expect(r.unkeep).toHaveBeenCalledWith('g2')
  })

  it('offers its place in the conversation while the conversation still shows it', () => {
    const shown = document.body.appendChild(document.createElement('figure'))
    shown.dataset.media = 'k2'
    shown.scrollIntoView = vi.fn()
    const { getAllByRole } = render(<MissionGallery items={[item({}), item({ id: 'g2', kind: 'chart', title: 'Temps', source: '{"x":[1],"series":[{"name":"a","data":[1]}]}', anchor: 'k2' })]} reach={reach()} />)
    const links = getAllByRole('button', { name: 'Voir dans la conversation' })
    expect(links).toHaveLength(1)
    fireEvent.click(links[0])
    expect(shown.scrollIntoView).toHaveBeenCalled()
    shown.remove()
  })
})

describe('a picture of the conversation', () => {
  it('is kept from its corner, by its address, and shows it is kept', () => {
    const r = reach()
    const { getByRole, rerender } = render(
      <GalleryContext.Provider value={r}>
        <ThreadImage src="atelier://demo/4" alt="" title="Image" onOpen={() => {}} />
      </GalleryContext.Provider>,
    )
    fireEvent.click(getByRole('button', { name: 'Garder dans la galerie' }))
    expect(r.keep).toHaveBeenCalledWith({ kind: 'image', title: 'Image', src: 'atelier://demo/4' })
    const kept = reach({ kept: new Map([[mediaKey('atelier://demo/4'), 'g1']]) })
    rerender(
      <GalleryContext.Provider value={kept}>
        <ThreadImage src="atelier://demo/4" alt="" title="Image" onOpen={() => {}} />
      </GalleryContext.Provider>,
    )
    const button = getByRole('button', { name: 'Gardé dans la galerie · retirer' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(button)
    expect(kept.unkeep).toHaveBeenCalledWith('g1')
  })

  it('has no keep action outside a mission', () => {
    const { queryByRole } = render(<ThreadImage src="a.png" alt="" title="Image" onOpen={() => {}} />)
    expect(queryByRole('button', { name: 'Garder dans la galerie' })).toBeNull()
  })
})

describe('useGallery', () => {
  const calls: string[] = []
  beforeEach(() => {
    calls.length = 0
    let kept: GalleryItem[] = []
    ;(window as unknown as { atelier: unknown }).atelier = {
      mission: {
        gallery: vi.fn(async () => kept),
        keep: vi.fn(async (k: { title: string }) => {
          calls.push(`keep ${k.title}`)
          kept = [item({ title: k.title })]
          return { item: kept[0] }
        }),
        unkeep: vi.fn(async (id: string) => {
          calls.push(`unkeep ${id}`)
          kept = []
        }),
      },
    }
  })

  it('keeps for the mission and reads the gallery again', async () => {
    let got: ReturnType<typeof useGallery> | null = null
    const Probe = (): null => {
      got = useGallery('m1')
      return null
    }
    render(<Probe />)
    await act(async () => got!.reach.keep({ kind: 'image', title: 'Capture', src: 'atelier://demo/4' }))
    await waitFor(() => expect(got!.items.map((x) => x.title)).toEqual(['Capture']))
    expect(got!.reach.kept.get(mediaKey('atelier://demo/4'))).toBe('g1')
    expect(window.atelier.mission.keep).toHaveBeenCalledWith({ mission: 'm1', kind: 'image', title: 'Capture', src: 'atelier://demo/4' })
    await act(async () => got!.reach.unkeep('g1'))
    await waitFor(() => expect(got!.items).toEqual([]))
    expect(calls).toEqual(['keep Capture', 'unkeep g1'])
  })

  it('says when keeping failed, refused or broken, without an unhandled rejection', async () => {
    let got: ReturnType<typeof useGallery> | null = null
    const Probe = (): null => {
      got = useGallery('m1')
      return null
    }
    render(<Probe />)
    vi.mocked(toast.custom).mockClear()
    vi.mocked(window.atelier.mission.keep).mockResolvedValueOnce({ error: 'Refused: the picture is over 15 MB.' })
    await act(async () => got!.reach.keep({ kind: 'image', title: 'Grande', src: 'data:image/png;base64,AAAA' }))
    await waitFor(() => expect(toast.custom).toHaveBeenCalledTimes(1))
    vi.mocked(window.atelier.mission.keep).mockRejectedValueOnce(new Error('ipc closed'))
    await act(async () => got!.reach.keep({ kind: 'image', title: 'Grande', src: 'data:image/png;base64,AAAA' }))
    await waitFor(() => expect(toast.custom).toHaveBeenCalledTimes(2))
  })

  it('leaves the state alone while nothing changes, and does not read in a hidden window', async () => {
    let got: ReturnType<typeof useGallery> | null = null
    let renders = 0
    const Probe = (): null => {
      got = useGallery('m1')
      renders++
      return null
    }
    vi.useFakeTimers()
    try {
      render(<Probe />)
      await act(async () => got!.reach.keep({ kind: 'image', title: 'Capture', src: 'atelier://demo/4' }))
      await act(async () => void (await vi.advanceTimersByTimeAsync(0)))
      expect(got!.items).toHaveLength(1)
      const before = renders
      const reads = vi.mocked(window.atelier.mission.gallery).mock.calls.length
      await act(async () => void (await vi.advanceTimersByTimeAsync(9000)))
      expect(vi.mocked(window.atelier.mission.gallery).mock.calls.length).toBe(reads + 3)
      expect(renders).toBe(before)
      const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
      await act(async () => void (await vi.advanceTimersByTimeAsync(9000)))
      expect(vi.mocked(window.atelier.mission.gallery).mock.calls.length).toBe(reads + 3)
      hidden.mockRestore()
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
      expect(vi.mocked(window.atelier.mission.gallery).mock.calls.length).toBe(reads + 4)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("the gallery's place in the conversation", () => {
  it('appears once the conversation draws the media, after the gallery was read', async () => {
    vi.useFakeTimers()
    try {
      const { queryByRole } = render(<MissionGallery items={[item({ anchor: 'k9' })]} reach={reach()} />)
      expect(queryByRole('button', { name: 'Voir dans la conversation' })).toBeNull()
      const drawn = document.createElement('figure')
      drawn.dataset.media = 'k9'
      await act(async () => {
        document.body.appendChild(drawn)
        await vi.advanceTimersByTimeAsync(600)
      })
      expect(queryByRole('button', { name: 'Voir dans la conversation' })).toBeTruthy()
      drawn.remove()
    } finally {
      vi.useRealTimers()
    }
  })
})
