/**
 * Who opens a ticket named anywhere (a « LAR-4 » link, its preview, the terminal): a screen that holds it claims
 * it — a mission's page opens its own tickets in its window (Theo, 2026-10-22) —, else the app opens its page.
 */
const claims = new Set<(id: string) => boolean>()

/** A screen claims the tickets it can show; the returned function lets go. */
export function claimTickets(claim: (id: string) => boolean): () => void {
  claims.add(claim)
  return () => void claims.delete(claim)
}

/** Whether a screen took the ticket. */
export const claimed = (id: string): boolean => [...claims].some((c) => c(id))
