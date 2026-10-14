import type { HomeTicket } from './home.js'

/** The forest's unit of play (Theo, 2026-10-14): a tree for every 100,000 tokens a ticket went through. */
export const TOKENS_PER_TREE = 100_000

export type TreeKind = 'alive' | 'cut' | 'cutting'
export type TreeInfo = { kind: TreeKind; ticket?: HomeTicket }

/** Which tree is what: each ticket's trees cut, oldest ticket nearest the clearing's heart; a working ticket's next tree being cut. */
export function assignTrees(tickets: readonly HomeTicket[], count: number): TreeInfo[] {
  const out: TreeInfo[] = Array.from({ length: count }, (): TreeInfo => ({ kind: 'alive' }))
  let i = 0
  for (const tk of [...tickets].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const n = tk.tokens > 0 ? Math.max(1, Math.round(tk.tokens / TOKENS_PER_TREE)) : 0
    for (let k = 0; k < n && i < count; k++, i++) out[i] = { kind: 'cut', ticket: tk }
    if (tk.alive && !tk.shipped && i < count) out[i++] = { kind: 'cutting', ticket: tk }
  }
  return out
}

