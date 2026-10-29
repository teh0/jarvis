// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import * as gallery from '../../../../shared/gallery.mjs'
import { GalleryContext, ThreadImage, keyOf, type GalleryReach } from '@/components/content/keep'

vi.mock('../../../../shared/gallery.mjs', async (actual) => {
  const real = await actual<typeof import('../../../../shared/gallery.mjs')>()
  return { ...real, anchorOf: vi.fn(real.anchorOf) }
})

afterEach(cleanup)

/** A pasted picture as the conversation holds it: a data URL of a few megabytes. */
const pasted = `data:image/png;base64,${'A'.repeat(3_000_000)}`
const reach: GalleryReach = { kept: new Map(), keep: vi.fn(), unkeep: vi.fn() }

describe("a media's key in the conversation", () => {
  it('is worked out once for a picture, however often the thread draws it again', () => {
    vi.mocked(gallery.anchorOf).mockClear()
    const shown = (): React.JSX.Element => (
      <GalleryContext.Provider value={reach}>
        <ThreadImage src={pasted} alt="" title="Image" onOpen={() => {}} />
      </GalleryContext.Provider>
    )
    const { rerender, container } = render(shown())
    for (let k = 0; k < 20; k++) rerender(shown())
    // Another place showing the same picture finds the key already worked out.
    render(shown())
    expect(gallery.anchorOf).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-media]')?.getAttribute('data-media')).toBe(gallery.mediaKey(pasted))
  })

  it("is the gallery's, whichever way Jarvis's own address is written", () => {
    expect(keyOf({ kind: 'image', src: 'atelier://demo/12?v=2026-10-29T10%3A00%3A00Z' })).toBe(gallery.mediaKey('atelier://demo/12'))
    expect(keyOf({ kind: 'image', src: 'file:///tmp/capture%201.png' })).toBe(gallery.mediaKey('/tmp/capture 1.png'))
    expect(keyOf({ kind: 'diagram', source: 'flowchart LR\n A --> B\n' })).toBe(gallery.mediaKey('flowchart LR\n A --> B'))
  })
})
