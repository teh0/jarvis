// Comparing two screenshots: how many pixels changed, where, and a picture of it.

/**
 * A pixel changed when one of its four channels moved by more than `tolerance` (0: any difference) and a neighbour
 * changed too: the GPU rasterises a few lone edge pixels differently from one shot to the next, while a change to the
 * interface, even a 1 px border, always touches neighbouring pixels. What is left out is counted apart as `ignored`.
 * Two frames of different sizes are entirely changed, and said so.
 */
export function diffImages(before, after, { tolerance = 0 } = {}) {
  const { width, height } = after
  const sizeChanged = before.width !== width || before.height !== height
  // 0 the same, 1 moved within the tolerance, 2 moved beyond it
  const moved = new Uint8Array(width * height)
  for (let p = 0; p < width * height; p++) {
    if (sizeChanged) {
      moved[p] = 2
      continue
    }
    let most = 0
    for (let c = 0; c < 4; c++) most = Math.max(most, Math.abs(before.data[p * 4 + c] - after.data[p * 4 + c]))
    moved[p] = most === 0 ? 0 : most <= tolerance ? 1 : 2
  }
  const lone = (x, y) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy
        if ((dx || dy) && nx >= 0 && ny >= 0 && nx < width && ny < height && moved[ny * width + nx] === 2) return false
      }
    return true
  }
  const image = { width, height, data: new Uint8Array(width * height * 4) }
  let changed = 0
  let ignored = 0
  let x0 = width, y0 = height, x1 = -1, y1 = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = y * width + x
      const i = p * 4
      const counts = moved[p] === 2 && (width * height === 1 || !lone(x, y))
      if (moved[p] && !counts) ignored++
      if (!counts) {
        // the new shot, grey and dimmed, so the red reads at once
        const grey = (after.data[i] * 0.3 + after.data[i + 1] * 0.59 + after.data[i + 2] * 0.11) * 0.25
        image.data.set([grey, grey, grey, 255], i)
        continue
      }
      changed++
      image.data.set([255, 0, 64, 255], i)
      if (x < x0) x0 = x
      if (y < y0) y0 = y
      if (x > x1) x1 = x
      if (y > y1) y1 = y
    }
  const box = changed ? { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } : null
  return { changed, ignored, sizeChanged, box, image }
}

/**
 * One line per changed or missing screen, then the verdict.
 * @param {{ name: string, changed?: number, ignored?: number, missing?: boolean, sizeChanged?: boolean, box?: { x: number, y: number, width: number, height: number } | null, diff?: string }[]} results
 */
export function formatReport(results) {
  const bad = results.filter((r) => r.missing || r.changed > 0)
  const ignored = results.reduce((n, r) => n + (r.ignored ?? 0), 0)
  if (bad.length === 0) return `${results.length} screens, 0 changed pixel${ignored ? ` (${ignored} px of noise left out)` : ''}.`
  const lines = bad.map((r) => {
    if (r.missing) return `  ${r.name}  no reference`
    const where = r.sizeChanged ? 'size changed' : `in ${r.box.width}×${r.box.height} at ${r.box.x},${r.box.y}`
    return `  ${r.name}  ${r.changed} px changed ${where}  ${r.diff ?? ''}`.trimEnd()
  })
  return [`${bad.length} of ${results.length} screens changed:`, ...lines].join('\n')
}
