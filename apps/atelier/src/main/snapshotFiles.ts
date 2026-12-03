import { createHash } from 'node:crypto'

/**
 * How the design canvas's pictures are named and pruned (designSnapshot.ts): `<frame>-<version>.jpg`, the frame by its
 * address, the version by its size and stamp. A frame keeps its latest picture only; a picture nobody asked for in a
 * month goes, and so does one named before this scheme.
 */

const hash = (s: string): string => createHash('sha1').update(s).digest('hex').slice(0, 16)
/** Raised when the drawing itself changes, so every picture drawn the old way is drawn again (2: no zoom, 2026-12-03). */
const DRAWING = 2

/** A picture's name: its frame (the address without its stamp), then what it shows of it. */
export const pictureName = (url: string, width: number, height: number, stamp: string): string => `${hash(url.replace(/\?.*$/, ''))}-${hash(`${width}|${height}|${stamp}|${DRAWING}`)}.jpg`

export const PICTURE = /^[0-9a-f]{16}-[0-9a-f]{16}\.jpg$/

/** The pictures a new one of the same frame replaces. */
export const replaced = (names: string[], made: string): string[] => names.filter((n) => n !== made && PICTURE.test(n) && n.slice(0, 16) === made.slice(0, 16))

const MONTH = 30 * 86_400_000

/** At start, what goes: a picture of an older naming, one not asked for in a month. */
export const stale = (files: { name: string; mtime: number }[], now: number): string[] =>
  files.filter((f) => f.name.endsWith('.jpg') && (!PICTURE.test(f.name) || now - f.mtime > MONTH)).map((f) => f.name)
