/**
 * A shipment's proof in a few words, when it can be read for sure (Theo, 2026-10-27: no raw machine text on a row):
 * the tests a runner reported passing — node's « # pass 8 » with « # fail 0 », vitest's or jest's « 8 passed » with
 * no failure —, else nothing and the row says no more.
 */
export function proofTests(proof: string): number | null {
  const tap = /#\s*pass\s+(\d+)/i.exec(proof)
  if (tap) {
    const fail = /#\s*fail\s+(\d+)/i.exec(proof)
    return fail && Number(fail[1]) > 0 ? null : Number(tap[1])
  }
  const runner = /\bTests?:?\s+(\d+)\s+passed\b/i.exec(proof) ?? /\b(\d+)\s+(?:tests?\s+)?passed\b/i.exec(proof)
  if (runner && !/\b[1-9]\d*\s+failed\b/i.test(proof)) return Number(runner[1])
  return null
}
