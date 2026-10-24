export type DiffLine = {
  oldLine: number | null
  newLine: number | null
  kind: ' ' | '+' | '-' | '@'
  text: string
  /** on a hunk header: the line in the new file where the change starts */
  target?: number
}

/** The unified diff as numbered lines; each hunk header knows where its first change is. */
export function parseDiff(text: string): DiffLine[] {
  const lines: DiffLine[] = []
  if (!text.startsWith('@@')) return lines
  let a = 0
  let n = 0
  let hunk: DiffLine | null = null
  for (const l of text.split('\n')) {
    if (l.startsWith('@@')) {
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l)
      a = m ? Number(m[1]) : a
      n = m ? Number(m[2]) : n
      hunk = { oldLine: null, newLine: null, kind: '@', text: l, target: n }
      lines.push(hunk)
      continue
    }
    if (l.startsWith('\\')) continue
    // The hunk's first + or −: that's where we want to land, not on the
    // context before it.
    if (hunk && (l.startsWith('+') || l.startsWith('-'))) {
      hunk.target = Math.max(1, n)
      hunk = null
    }
    if (l.startsWith('+')) lines.push({ oldLine: null, newLine: n++, kind: '+', text: l.slice(1) })
    else if (l.startsWith('-')) lines.push({ oldLine: a++, newLine: null, kind: '-', text: l.slice(1) })
    else lines.push({ oldLine: a++, newLine: n++, kind: ' ', text: l.slice(1) })
  }
  return lines
}
