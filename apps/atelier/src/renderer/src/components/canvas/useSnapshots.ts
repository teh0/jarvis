// The pictures of a canvas's pages, asked of main (main/designSnapshot.ts) as the pages change.
import { useEffect, useRef, useState } from 'react'
import type { CanvasFrame } from '../../../../shared/canvas'

/**
 * Each page's picture by its frame, drawn once per stamp and size: a page rewritten keeps its old picture until the new
 * one is ready, so a live edit never blanks the canvas. Undefined while a first picture is drawn, null when it can't be.
 */
export function useSnapshots(slug: string, frames: CanvasFrame[]): Record<string, string | null> {
  const [shots, setShots] = useState<Record<string, string | null>>({})
  const asked = useRef(new Map<string, string>())
  useEffect(() => {
    let live = true
    for (const f of frames) {
      if ((f.kind !== 'html' && f.kind !== 'tokens') || f.missing) continue
      const key = `${f.stamp}|${f.width}|${f.height}`
      if (asked.current.get(f.id) === key) continue
      asked.current.set(f.id, key)
      void window.atelier
        .designSnapshot(slug, { file: f.file, kind: f.kind, stamp: f.stamp, width: f.width, height: f.height })
        .catch(() => null)
        .then((url) => {
          if (!live || asked.current.get(f.id) !== key) return
          setShots((s) => (url === null && s[f.id] ? s : { ...s, [f.id]: url }))
        })
    }
    return () => {
      live = false
      // Asked again by the next run: an answer that comes after this one is for frames it no longer knows.
      asked.current.clear()
    }
  }, [slug, frames])
  return shots
}
